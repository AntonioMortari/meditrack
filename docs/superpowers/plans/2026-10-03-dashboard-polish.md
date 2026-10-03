# Dashboard Polish (12 pontos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir bugs e lacunas de UX do `meditrack-dash` (e o mínimo necessário no `meditrack-api`) listados em 12 pontos, mantendo o design system já implementado.

**Architecture:** Primeiro fundações compartilhadas (tokens/cursor, Select, Modal animado), depois correções por página, por fim features que exigem backend (filtros de aniversário/alta, configurações). Tudo reaproveita os primitivos shadcn/Radix em `src/components/ui/` e os tokens de `src/styles.css`.

**Tech Stack:** React 19, TanStack Start/Router/Query, Tailwind 4 + shadcn/Radix, react-hook-form + zod, NestJS + Prisma (API).

**Spec:** os 12 pontos da mensagem do usuário (2026-10-03); convenções em `meditrack-dash/CLAUDE.md`.

## Global Constraints

- Seguir o design system existente: tokens (`bg-card`, `border-input`, `text-primary`, `rounded-xl/2xl`, `primary-soft`…) de `src/styles.css`; ícones `material-symbols-outlined`; fonte Public Sans. Nada de cores hardcoded.
- Textos de UI em português; mensagens de erro de API em português (padrão de `src/lib/api.ts`).
- Não editar `src/routeTree.gen.ts` à mão.
- Rotas autenticadas usam `beforeLoad: requireAuth`.
- Atualizar `meditrack-dash/CLAUDE.md` (e `meditrack-api/CLAUDE.md` se a API mudar) no mesmo commit de cada mudança relevante.
- Não há suíte de testes no dashboard: verificação = `npm run lint`, `npm run build` e checagem manual no navegador (`npm run dev`, http://localhost:8080). Na API, testes Jest existentes (`npm test`) e novos para código novo.
- Um commit por tarefa; mensagens `feat:`/`fix:`.

## Review Focus

- Select customizado com lista longa / valor vazio / `disabled`: deve navegar por teclado e não quebrar forms RHF (valor vazio `""` não é permitido pelo Radix Select → usar sentinela).
- Modal animado ao fechar: precisa animar saída antes de desmontar e fechar com Esc/clique fora sem vazar scroll lock.
- Busca/paginação: busca que zera resultados deve voltar para página 1 e mostrar estado vazio; página fora do intervalo após excluir último item da página.
- Residente sem data de alta (registros antigos): filtro "alta próxima" não pode crashar nem listá-los.
- Configurações com API fora do ar/401: mostrar erro via toast e manter valores digitados.

---

## Diagnóstico (causas já identificadas no código)

| # | Causa raiz |
|---|---|
| 1 | `src/routes/index.tsx:171-176` link "Cadastre-se grátis" (`href="#"`). |
| 2 | `<select>` nativo em: `ResidentForm.tsx` (2), `ProfessionalForm.tsx`, `AdminForm.tsx`, `medicamentos.tsx` (3), `relatorios.tsx` (3), `configuracoes.tsx` (1). `ui/select.tsx` (Radix) já existe e não é usado. |
| 3, 4 | `residentes.index.tsx`: botão Filtros sem `onClick`; `filteredResidents` só trata `all`/`late`. `Resident` na API **não tem** `dischargeDate`, nem usa `createdAt` no front (só `age`). |
| 5 | Botão "Ver" (`visibility`) sem `onClick`/rota. |
| 6 | `medicamentos.tsx` usa `div fixed inset-0` próprio (`PrescriptionModal`, `ConfirmDeleteDialog`) sem animação; os `AlertDialog`/`Dialog` shadcn já animam (`data-[state=...]:animate-in`). |
| 7 | Input de busca em `medicamentos.tsx:~177` sem estado; `getPrescriptions()` traz tudo; sem paginação. |
| 8 | `equipe.index.tsx` declara `createFileRoute("/equipe/")` **sem `component: EquipePage`** → página em branco. |
| 9 | Não existe `public/` nem `<link rel="icon">` em `__root.tsx`. |
| 10 | `AdminShell.tsx` header: input de busca, sino, ajuda e avatar sem handlers. |
| 11 | Tailwind 4 preflight remove `cursor:pointer` de `<button>`. Botões custom em todo o app usam `<button className=…>` cru. |
| 12 | `configuracoes.tsx`: inputs com `defaultValue` fixo, botões sem handler, outras seções são placeholders; API sem modelo de instituição. |

---

### Task 1: Fundações de estilo — cursor global + favicon (pontos 11 e 9)

**Files:**
- Modify: `meditrack-dash/src/styles.css` (bloco `@layer base`)
- Modify: `meditrack-dash/src/components/ui/button.tsx` (string base do cva)
- Create: `meditrack-dash/public/favicon.svg`
- Modify: `meditrack-dash/src/routes/__root.tsx` (array `links` do `head`)
- Modify: `meditrack-dash/src/components/Logo.tsx` (somente para copiar o ícone/identidade)

**Interfaces:**
- Produces: regra global de cursor (nenhuma outra tarefa precisa de classes extras de cursor); `/favicon.svg`.

- [ ] **Step 1: Cursor global.** Em `src/styles.css`, dentro de `@layer base`, adicionar:

```css
  button:not(:disabled),
  [role="button"]:not([aria-disabled="true"]),
  summary,
  label[for],
  select:not(:disabled) {
    cursor: pointer;
  }
  button:disabled,
  [aria-disabled="true"] {
    cursor: not-allowed;
  }
```

- [ ] **Step 2: Botão shadcn.** Em `ui/button.tsx`, adicionar `cursor-pointer` à string base do `cva` (consistência para quem copiar a classe).
- [ ] **Step 3: Favicon.** Ler `Logo.tsx` para reutilizar a marca; criar `public/favicon.svg` (SVG 64×64: quadrado arredondado cor `#2f6f6b` ≈ `--primary` oklch(0.43 0.06 180), com cruz/pílula branca). Gerar também `public/favicon.ico` (32×32) a partir do SVG se houver `rsvg-convert`/ImageMagick; senão só o SVG.
- [ ] **Step 4: Registrar.** Em `__root.tsx` `links`, adicionar `{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" }` (+ `.ico` se gerado, `sizes: "32x32"`).
- [ ] **Step 5: Verificar.** `npm run dev`; aba mostra o ícone; passar mouse sobre botões da sidebar, header, tabelas, modais → cursor mão; botão `disabled` → `not-allowed`. `npm run lint && npm run build`.
- [ ] **Step 6: Commit** `feat(dash): favicon e cursor pointer global nos botões`.

---

### Task 2: Remover "Cadastre-se" do login (ponto 1)

**Files:**
- Modify: `meditrack-dash/src/routes/index.tsx:171-176`

- [ ] **Step 1:** Remover o `<p>` "Ainda não tem conta? Cadastre-se grátis". Manter o texto "Acesso restrito à equipe autorizada." Se sobrar espaçamento estranho (`space-y`), ajustar.
- [ ] **Step 2:** Verificar login visualmente; `grep -rn -i cadastr src/routes/index.tsx` não deve achar o link.
- [ ] **Step 3: Commit** `fix(dash): remove link de cadastro da tela de login`.

---

### Task 3: Select customizado com a identidade visual (ponto 2)

Abordagem: um wrapper `FormSelect` sobre `ui/select.tsx` com API parecida com `<select>` (menos refatoração por fluxo) e migrar **um fluxo por vez**, um commit por fluxo.

**Files:**
- Modify: `meditrack-dash/src/components/ui/select.tsx` (estilo: `rounded-xl`, `border-input`, `bg-card`, altura igual ao `inputClass` dos forms; popover `bg-popover rounded-xl shadow-lg`; item destacado `bg-accent`/check `text-primary`; `cursor-pointer`)
- Create: `meditrack-dash/src/components/FormSelect.tsx`
- Modify (um commit cada): `ResidentForm.tsx`, `ProfessionalForm.tsx`, `AdminForm.tsx`, `medicamentos.tsx`, `relatorios.tsx`, `configuracoes.tsx`

**Interfaces:**
- Produces:

```tsx
export type SelectOption = { value: string; label: string };
export function FormSelect(props: {
  value: string;                  // "" = nada selecionado (mostra placeholder)
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;             // aplica no trigger
  id?: string;
  "aria-invalid"?: boolean;
}): JSX.Element;
```

- [ ] **Step 1:** Ler o `inputClass` usado em `ResidentForm.tsx` e copiar altura/borda/raio/foco para o `SelectTrigger` (via `className` default de `FormSelect`), de modo que select e input fiquem idênticos lado a lado.
- [ ] **Step 2: Criar `FormSelect`** (Radix não aceita `value=""`; tratar):

```tsx
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function FormSelect({ value, onChange, options, placeholder = "Selecione…", disabled, className, id, ...rest }: FormSelectProps) {
  return (
    <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className={cn("h-11 rounded-xl border-input bg-card px-3.5 text-sm", className)} {...rest}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="rounded-xl">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="cursor-pointer">{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

  Opções com valor "todos" (ex.: filtros de relatórios) usam `value: "all"` explícito em vez de `""`.
- [ ] **Step 3: Fluxo Residentes.** Em `ResidentForm.tsx` trocar os 2 `<select>` por `FormSelect` usando `Controller` do RHF (ver como o form registra hoje; manter validação zod). Verificar: criar e editar residente, valor pré-carregado aparece no trigger. Commit `feat(dash): select customizado no formulário de residentes`.
- [ ] **Step 4: Fluxo Equipe** (`ProfessionalForm.tsx`) idem. Commit.
- [ ] **Step 5: Fluxo Admins** (`AdminForm.tsx`) idem. Commit.
- [ ] **Step 6: Fluxo Medicamentos** (3 selects no modal: residente, frequência, status). Atenção: o modal custom é substituído na Task 4; o `SelectContent` usa portal (z-50) — garantir que fique acima do modal (`z-[60]` no `SelectContent` se necessário). Commit.
- [ ] **Step 7: Fluxo Relatórios** (período, residente, medicamento — usar `"all"` como sentinela e adaptar `period/residentId/drug` states). Commit.
- [ ] **Step 8: Fluxo Configurações** (UF). Commit.
- [ ] **Step 9:** `grep -rn "<select" src` deve retornar vazio. Testar teclado (setas/Enter/Esc) e tema escuro.

---

### Task 4: Componente de modal padronizado + animações (ponto 6)

Padrão do sistema = shadcn `Dialog`/`AlertDialog` (já animam: fade + zoom + slide). Substituir os modais artesanais por eles.

**Files:**
- Modify: `meditrack-dash/src/components/ui/dialog.tsx` (overlay `bg-foreground/40 backdrop-blur-sm` para casar com o visual atual; `rounded-2xl`)
- Modify: `meditrack-dash/src/routes/medicamentos.tsx` (`PrescriptionModal` ~l.370, `ConfirmDeleteDialog` ~l.535)
- Audit: `grep -rn "fixed inset-0" src` — hoje também `equipe.index.tsx:232` (z-10, é overlay de menu; ver Step 4)

**Interfaces:**
- Consumes: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle` de `ui/dialog.tsx`; `AlertDialog*` de `ui/alert-dialog.tsx`.

- [ ] **Step 1:** Ajustar overlay/raio no `dialog.tsx` e `alert-dialog.tsx` para o visual atual (mesmo overlay e `rounded-2xl` nos dois).
- [ ] **Step 2: PrescriptionModal → `Dialog`.** Manter o estado `showModal`/`editing` da página e passar `open={showModal} onOpenChange={(o) => !o && onClose()}`. Mover o conteúdo do formulário para dentro de `<DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">`; manter header sticky. Remover os `onClick` com `stopPropagation` e listeners de Esc manuais (Radix cuida).
- [ ] **Step 3: ConfirmDeleteDialog → `AlertDialog`** com o mesmo layout de `equipe.index.tsx:282-` (ícone `warning` em círculo `bg-destructive-soft`, Cancelar/Remover). Isso o deixa idêntico aos de residentes/equipe.
- [ ] **Step 4: Auditoria global.** Para cada resultado do grep: se for modal → migrar; se for overlay de dropdown de menu (equipe) → trocar por `DropdownMenu` (`ui/dropdown-menu.tsx`) para ter animação e fechar com Esc (também resolve cursor/foco). Conferir `admins.index.tsx` e `residentes.index.tsx` (já usam `AlertDialog`).
- [ ] **Step 5: Verificar** manualmente em Medicamentos (nova, editar, excluir), Residentes (excluir), Equipe (excluir, menu), Admins (excluir): todos animam entrada e saída; Esc fecha; scroll da página não trava depois de fechar.
- [ ] **Step 6: Commit** `feat(dash): padroniza modais com animação (Dialog/AlertDialog)`.

---

### Task 5: Equipe em branco (ponto 8)

**Files:**
- Modify: `meditrack-dash/src/routes/equipe.index.tsx:19-25`

- [ ] **Step 1: Reproduzir:** abrir `/equipe` → branco, sem erro (a rota não tem componente).
- [ ] **Step 2: Corrigir** adicionando o componente (comparar com `admins.index.tsx:23`):

```tsx
export const Route = createFileRoute("/equipe/")({
  head: () => ({ /* inalterado */ }),
  component: EquipePage,
});
```

- [ ] **Step 3:** Abrir `/equipe` com a API ligada: stats, abas, menu de ações e exclusão funcionam; checar console sem erros. Se aparecerem erros de runtime na renderização (ex.: `p.role` indefinido), tratá-los aqui com `(p.role ?? "")`.
- [ ] **Step 4: Commit** `fix(dash): equipe.index não renderizava (faltava component na rota)`.

---

### Task 6: Medicamentos — busca e paginação (ponto 7)

Decisão: filtrar/paginar **no cliente** (a API devolve lista completa e o volume de uma ILPI é pequeno). Reaproveitar nas Tasks 7/8 via hook.

**Files:**
- Create: `meditrack-dash/src/hooks/use-paginated-search.ts`
- Create: `meditrack-dash/src/components/TablePagination.tsx`
- Modify: `meditrack-dash/src/routes/medicamentos.tsx` (input ~l.177, `rows`, rodapé ~l.268)

**Interfaces:**
- Produces:

```ts
export function usePaginatedSearch<T>(
  items: T[],
  opts: { pageSize?: number; match: (item: T, query: string) => boolean },
): {
  query: string; setQuery: (q: string) => void;
  page: number; setPage: (p: number) => void;   // 1-based
  pageCount: number; total: number;             // total = itens após filtro
  pageItems: T[];
};
// TablePagination props: { page, pageCount, total, pageSize, onPageChange, label: (n:number)=>string }
```

- [ ] **Step 1: Hook** — normaliza query com `toLowerCase()` + remoção de acentos (`normalize("NFD").replace(/\p{Diacritic}/gu, "")`); `useEffect` zera `page` para 1 quando `query` muda; `page` é clampado a `[1, pageCount]` (cobre exclusão do último item da página). `pageSize` default 10.
- [ ] **Step 2: `TablePagination`** — usa `ui/button.tsx` (`variant="outline" size="sm"`), mostra "Mostrando X–Y de N", botões Anterior/Próxima + números com elipse (usar `ui/pagination.tsx` se encaixar no visual; senão botões simples). Esconde controles se `pageCount <= 1`.
- [ ] **Step 3: Aplicar em `medicamentos.tsx`:** `match` = drug, resident, dose, frequency, status. Ligar o `<input value onChange>`; tabela itera `pageItems`; mensagem vazia distingue "Nenhuma prescrição cadastrada" de "Nenhum resultado para “{query}”"; stats continuam sobre o total (não filtrado); exportar PDF exporta o conjunto **filtrado** (`handleExport` usa a lista filtrada completa, não só a página).
- [ ] **Step 4: Verificar:** digitar com/sem acento, limpar busca, mudar de página, excluir o único item da última página. `npm run lint && npm run build`.
- [ ] **Step 5: Commit** `feat(dash): busca e paginação em medicamentos`.

---

### Task 7: Residentes — ver, filtros e filtros rápidos (pontos 3, 4, 5)

Pré-requisito de dados: alta próxima precisa de `dischargeDate`, que não existe. Recém-cadastrados usa `createdAt`. **A aba "Aniversariantes" foi removida do escopo** (não gravamos data de nascimento).

**Files:**
- Modify: `meditrack-api/prisma/schema.prisma` (model `Resident`: `dischargeDate DateTime?`)
- Create: nova migration via `npx prisma migrate dev --name add_resident_discharge_date`
- Modify: `meditrack-api/src/modules/resident/dto/create-resident.dto.ts`, `update-resident.dto.ts`, `resident.service.ts`/repository se mapeiam campos explicitamente; `resident.service.spec.ts`
- Modify: `meditrack-dash/src/components/ResidentForm.tsx` (campo "Previsão de alta"), `src/lib/resident-mapper.ts` (enviar/ler `dischargeDate`)
- Modify: `meditrack-dash/src/routes/residentes.index.tsx`
- Create: `meditrack-dash/src/routes/residentes.$id.tsx` **não** — ver Step 8 (usar modal de detalhes, evita conflito com `residentes.$id.edit.tsx`)
- Create: `meditrack-dash/src/components/ResidentDetailsDialog.tsx`

**Interfaces:**
- Produces (API): `Resident` ganha `dischargeDate: string | null` (ISO), `createdAt` já retornado.
- Produces (front): `Resident` do `residentes.index.tsx` ganha `dischargeDate?: string|null`, `createdAt: string`.

- [ ] **Step 1 (API, TDD):** em `resident.service.spec.ts` adicionar teste: criar residente com `dischargeDate` persiste e retorna o campo; sem ele retorna `null`. Rodar `npm test -- resident` → FAIL.
- [ ] **Step 2 (API):** alterar schema + DTOs (`@IsOptional() @IsDateString()`), rodar migration, ajustar service/repository. `npm test` → PASS. Commit `feat(api): dischargeDate em residentes`. Atualizar `meditrack-api/CLAUDE.md`. (Registros antigos ficam com `null`.)
- [ ] **Step 3 (front):** mapper + `ResidentForm` (campo de data "Previsão de alta", opcional).
- [ ] **Step 4: Filtros rápidos** — extrair função pura testável em `src/lib/resident-filters.ts`:

```ts
export type QuickFilter = "all" | "late" | "new" | "discharge";
export function matchesQuickFilter(r: ResidentLike, f: QuickFilter, now = new Date()): boolean
```

  Regras: `late` = `status === "Atrasado"`; `new` = `createdAt` nos últimos **30 dias**; `discharge` = `dischargeDate` entre hoje e **+30 dias**. Residente sem a data → `false` (nunca crashar). Contagens das abas calculadas com a mesma função (substituir `count` fixos/ausentes em `tabs`).
- [ ] **Step 5: Botão Filtros** — abrir `Popover` (`ui/popover.tsx`) com: Status (`FormSelect`: Todos/Em dia/Atrasado/Programado/Pausado), Quarto (input texto), Faixa de adesão (Todas / <70 / 70–89 / ≥90), botões "Limpar" e "Aplicar". Badge numérico no botão com a quantidade de filtros ativos. Combinam (AND) com a aba rápida ativa e com a busca (Step 6).
- [ ] **Step 6: Busca + paginação na lista** — usar `usePaginatedSearch` da Task 6 (busca por nome/condição/quarto) e `TablePagination`, no mesmo padrão de Medicamentos. (Consistência; não pedido explicitamente, mas a lista já sofre do mesmo problema. Se preferir escopo mínimo, pular este passo.)
- [ ] **Step 7: Estado vazio** por filtro ("Nenhum residente com alta próxima" etc.).
- [ ] **Step 8: Botão "Ver" (olhinho)** — abrir `ResidentDetailsDialog` (usa `Dialog` da Task 4): avatar/iniciais, nome, idade, quarto, condição, status, adesão, próxima dose, previsão de alta, lista de prescrições ativas (filtrar `getPrescriptions()` por `residentId`, ou nova query), botões "Editar" (link para `/residentes/$id/edit`) e "Fechar". Estado `viewing: Resident | null` na página.
- [ ] **Step 9: Testes do front:** como não há test runner no dash, adicionar `vitest` só se o usuário aprovar; caso contrário validar `matchesQuickFilter` com um script `bun`/`tsx` descartável cobrindo: criado há 29 vs 31 dias, alta hoje/+30/+31, datas nulas. Registrar resultado no commit.
- [ ] **Step 10: Verificar no navegador** cada aba, o popover, o olhinho, e residente antigo sem datas. Commit `feat(dash): filtros, filtros rápidos e detalhes de residentes`.

---

### Task 8: Header do dashboard funcional (ponto 10)

**Files:**
- Modify: `meditrack-dash/src/components/AdminShell.tsx` (header, ~l.134-165)
- Create: `meditrack-dash/src/components/GlobalSearch.tsx` (usa `ui/command.tsx` + `Dialog`)
- Create: `meditrack-dash/src/components/NotificationsPopover.tsx`
- Create: `meditrack-dash/src/components/UserMenu.tsx` (usa `ui/dropdown-menu.tsx`)

**Interfaces:**
- Consumes: `getResidents`, `getPrescriptions`, `getProfessionals`, `getDashboardSummary` de `src/lib/api.ts`; `useQuery` (TanStack Query, já provido no root) com `staleTime` de 60s para não rebuscar a cada abertura.
- Produces: `<GlobalSearch />`, `<NotificationsPopover />`, `<UserMenu user onLogout />`.

- [ ] **Step 1: Busca global** — input do header vira botão que abre `CommandDialog` (`ui/command.tsx`); atalho `⌘K`/`Ctrl+K` (listener em `useEffect`, com cleanup). Grupos: Páginas (navItems), Residentes, Medicamentos, Equipe; ao selecionar → `navigate`. Residente → `/residentes/$id/edit`; página → rota; carregar dados só quando abrir.
- [ ] **Step 2: Notificações** — `Popover` com alertas derivados de `getDashboardSummary()` (doses atrasadas/residentes atrasados já existem no payload do painel; ler `dashboard.tsx` para reaproveitar os campos exatos). Bolinha vermelha só quando houver itens; estado vazio "Tudo em dia". Sem backend novo.
- [ ] **Step 3: Ajuda** — botão "?" abre `Popover`/`Dialog` curto com atalhos (⌘K) e contato/suporte (texto estático). Se não houver conteúdo desejado, remover o botão em vez de deixá-lo morto.
- [ ] **Step 4: Perfil** — avatar vira `DropdownMenu`: nome/e-mail/papel, "Configurações" (→ `/configuracoes`), "Sair" (`logout()` + navigate). Mostrar também no mobile (hoje `hidden sm:flex`).
- [ ] **Step 5: Verificar** com mouse e teclado (Esc fecha tudo, foco volta ao gatilho), mobile (menu lateral não conflita). Commit `feat(dash): header funcional (busca, notificações, ajuda, perfil)`.

---

### Task 9: Configurações funcionais (ponto 12)

Hoje a tela é 100% estática (`defaultValue` fixo) e não há persistência. Escopo proposto: **Dados da instituição + Endereço + Minha conta (perfil e senha)**; seções restantes (notificações, segurança avançada etc.) ficam fora e **deixam de aparecer** como placeholder morto.

**Files:**
- Modify: `meditrack-api/prisma/schema.prisma` (novo model `Institution` singleton: `name, tradeName, cnpj, stateRegistration, zipCode, street, number, complement, district, city, state, phone`)
- Create: `meditrack-api/src/modules/institution/` (`controller`, `service`, `repository`, `dto`, `spec`) — `GET /institution`, `PUT /institution` (roles `ADMIN`/`SUPER_ADMIN`); migration
- Modify: `meditrack-api/src/modules/users/users.controller.ts` + service — `PATCH /users/me` (nome) e `PATCH /users/me/password` (senha atual + nova) **se ainda não existirem** (verificar antes)
- Modify: `meditrack-dash/src/lib/api.ts` (`getInstitution`, `updateInstitution`, `updateMe`, `changePassword`)
- Modify: `meditrack-dash/src/routes/configuracoes.tsx`

**Interfaces:**
- Produces (API): `Institution` JSON com os campos acima (strings, opcionais `complement`).
- Produces (front): `InstitutionData` type + funções acima.

- [ ] **Step 1 (API, TDD):** escrever `institution.service.spec.ts` (get retorna `null`/vazio quando não existe; `upsert` cria e depois atualiza o mesmo registro; CNPJ inválido é rejeitado no DTO com `@Matches`). Ver falhar.
- [ ] **Step 2 (API):** implementar model, migration, módulo (registrar em `app.module.ts`), `PUT` com `upsert` por id fixo. Rodar `npm test` → PASS. Seed (`prisma/seed.ts`) cria a instituição inicial. Commit `feat(api): módulo de instituição` + atualizar `meditrack-api/CLAUDE.md`.
- [ ] **Step 3 (API):** conferir/implementar `PATCH /users/me` e troca de senha (bcrypt compare da senha atual, validação mínima igual ao DTO de login/admin) com testes em `users.service.spec.ts`. Commit.
- [ ] **Step 4 (front):** reescrever `configuracoes.tsx` com `react-hook-form` + `zod` (padrão dos forms existentes): carregar com `useQuery(getInstitution)`, `reset(data)` ao chegar; máscara simples para CNPJ/CEP/telefone; UF via `FormSelect`; botão **Salvar** (loading + `toast.success/error`), **Cancelar** (`reset()`); `isDirty` desabilita Salvar. Opcional: preencher endereço pelo CEP (ViaCEP) — **fora de escopo** salvo pedido.
- [ ] **Step 5:** Seção "Minha conta": nome e troca de senha (campos senha atual/nova/confirmar). Após salvar nome, invalidar `getMe` para refletir no header/sidebar (o `AdminShell` hoje busca em `useEffect`; migrar para `useQuery(["me"])` para permitir `invalidateQueries`).
- [ ] **Step 6:** Remover do menu lateral de seções os itens sem implementação (ou marcar "Em breve" desabilitado com `cursor-not-allowed`; preferência: remover).
- [ ] **Step 7: Verificar** salvar, recarregar (persistiu), erro de API (toast e valores mantidos), troca de senha e novo login. Commit `feat(dash): configurações funcionais` + atualizar `meditrack-dash/CLAUDE.md`.

---

### Task 10: Fechamento

- [ ] **Step 1:** `cd meditrack-dash && npm run lint && npm run build`; `cd ../meditrack-api && npm test && npm run build`.
- [ ] **Step 2:** Passada manual por todos os 12 pontos usando a tabela do Diagnóstico como checklist (inclusive tema escuro e mobile).
- [ ] **Step 3:** Revisar `meditrack-dash/CLAUDE.md`: novas rotas/componentes (`FormSelect`, `TablePagination`, `usePaginatedSearch`, `GlobalSearch`, etc.), fluxos novos e novas chamadas de API.
- [ ] **Step 4:** Rodar `superpowers:verification-before-completion`, depois `superpowers:finishing-a-development-branch`.

---

## Ordem e dependências

`1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10`. 1, 2 e 5 são independentes e rápidas (podem sair primeiro). 3 antes de 6/7/9 (usam `FormSelect`); 4 antes de 7 (detalhes usa `Dialog`); 6 antes de 7 (hook/paginação). 7 e 9 são as únicas que tocam a API (migrations).

## Self-Review (cobertura)

1→T2 · 2→T3 · 3,4,5→T7 · 6→T4 · 7→T6 (+busca/paginação extra em T7) · 8→T5 · 9→T1 · 10→T8 · 11→T1 · 12→T9. Sem lacunas.

## Decisões assumidas (me avise se discordar)

1. **Recém-cadastrados** = últimos 30 dias; **alta próxima** = próximos 30 dias (novo campo `dischargeDate` na API). **Aniversariantes removido** (sem data de nascimento gravada).
2. **Busca e paginação no cliente** (sem mudar endpoints), 10 itens por página.
3. **Olhinho** abre um modal de detalhes (não uma nova página).
4. **Notificações** derivam do resumo do painel já existente (sem tabela de notificações).
5. **Configurações**: instituição + endereço + minha conta; demais seções placeholder são removidas.
