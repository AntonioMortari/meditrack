# MediTrack Dashboard

Front-end (painel administrativo) do MediTrack, sistema de controle de medicação para
instituições de longa permanência para idosos (ILPI). Interface para administradores e equipe
gerenciarem residentes, prescrições, profissionais e acompanharem a adesão ao tratamento
medicamentoso.

## Stack

- **React 19** + **TanStack Start** (SSR) + **TanStack Router** (file-based, `src/routes/`)
- **TanStack Query** — data fetching/cache
- **Tailwind CSS 4** + **shadcn/ui** (Radix UI primitives em `src/components/ui/`)
- **react-hook-form** + **zod/@hookform/resolvers** — formulários e validação
- **recharts** — gráficos de adesão
- **jsPDF** + **jspdf-autotable** — exportação de relatórios/tabelas em PDF
- **Servidor de produção** (`src/server.ts`, fetch handler com proxy `/api`): roda em Node via Docker/Coolify (`server-node.mjs`, build com `DEPLOY_TARGET=node`) ou em **Cloudflare Workers** (`wrangler.jsonc`)
- Gerenciador de pacotes: `bun.lock` presente (Bun), mas também há `package-lock.json` (npm) —
  confira qual está em uso antes de instalar dependências.

## Como rodar

```bash
cp .env.example .env   # VITE_API_URL=/api
npm install
npm run dev             # dashboard em http://localhost:8080 (proxy /api -> localhost:3000)
```

A API (`meditrack-api`) precisa estar rodando à parte (ver `meditrack-api/CLAUDE.md`).

Outros scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm test` (Vitest), `npm run format`.

## Comunicação com a API

Todas as chamadas passam por `/api` (same-origin), evitando CORS:
- **Dev:** `vite.config.ts` faz proxy `/api → http://localhost:3000` (removendo o prefixo).
- **Produção:** o Cloudflare Worker (`src/server.ts`) faz o mesmo proxy `/api → API_URL`
  (definido em `wrangler.jsonc`).
- O Worker repassa o IP real do cliente (`cf-connecting-ip` → `X-Forwarded-For`) para o rate limit da
  API (ver `TRUST_PROXY` em `meditrack-api/CLAUDE.md`).
- Alternativa: apontar `VITE_API_URL` direto para o domínio da API (requer `CORS_ORIGIN`
  configurado no backend).

Toda a integração HTTP fica centralizada em `src/lib/api.ts` (login, admins, residentes,
prescrições, profissionais, relatórios) — funções simples de `fetch` com header `Authorization:
Bearer <token>` injetado via `getAuthHeader()`.

## Autenticação (`src/lib/auth.ts`)

- Token JWT salvo em `localStorage` (`meditrack_token`).
- `isAuthenticated()` / `getToken()` / `setToken()` / `logout()`.
- `requireAuth()` — guarda client-side usada em `beforeLoad` das rotas protegidas; como
  `localStorage` não existe no SSR, o check é no-op no servidor e reexecuta na hidratação do
  cliente, redirecionando para `/` se não autenticado.
- Rota `/` (login) redireciona automaticamente para `/dashboard` se já autenticado.

## Rotas / páginas (`src/routes/`)

Roteamento baseado em arquivos (TanStack Router), árvore gerada em `src/routeTree.gen.ts`
(**não editar manualmente** — é gerado pelo plugin do Vite a partir dos arquivos em `routes/`).

- `index.tsx` — **Login** (email/senha, validação client-side, chama `login()` da API).
- `dashboard.tsx` — **Painel** com KPIs do dia (doses confirmadas/pendentes, residentes
  com ocorrências, adesão do mês), lista de eventos recentes e alertas — consome
  `GET /reports/dashboard`.
  Doses administradas com atraso, não administradas e pendentes atrasadas têm rótulos distintos;
  cada alerta abre o filtro correspondente na agenda.
- `residentes.tsx` (layout) / `residentes.index.tsx` (listagem) / `residentes.new.tsx` (criar) /
  `residentes.$id.edit.tsx` (editar) — **CRUD de residentes**.
- `medicamentos.tsx` — **CRUD de prescrições de medicamentos**, vinculando medicamento a
  residente, dose, frequência, horários e status (Ativa/Pausada/Encerrada); inclui exportação em
  PDF (`exportTablePdf`).
- `equipe.tsx` (layout) / `equipe.index.tsx` (listagem) / `equipe.new.tsx` (criar) /
  `equipe.$id.edit.tsx` (editar) — **CRUD de profissionais** (enfermeiros, cuidadores, médicos).
- As edições de profissionais e residentes aguardam o carregamento dos dados antes de exibir o
  formulário e oferecem nova tentativa quando a busca falha, preservando campos já editados em refetches.
- `admins.tsx` (layout) / `admins.index.tsx` (listagem) / `admins.new.tsx` (criar) /
  `admins.$id.edit.tsx` (editar) — **CRUD de administradores**, restrito a `SUPER_ADMIN` na API.
  A edição aguarda o carregamento e recusa apresentar o formulário para contas `USER`.
- `relatorios.tsx` — **Relatórios de adesão**: filtros por período (7/30 dias, mês),
  residente e medicamento; KPIs, gráfico diário de adesão (recharts), tabela por residente;
  exportação em PDF e CSV com filtros e proteção contra fórmulas. Consome `GET /reports/summary`.
  A taxa apresentada é de adesão no horário: doses confirmadas no prazo divididas pelas finalizadas,
  sem incluir pendentes; essa definição aparece no painel e no PDF. Sem doses finalizadas no período,
  o relatório mostra ausência de dados em vez de uma taxa de 0%.
  A comparação também fica indisponível quando não há doses finalizadas no período anterior.
  Dias sem doses finalizadas aparecem como “—” no gráfico; uma API anterior sem totais diários
  deixa o detalhamento indisponível, sem representar ausência de dados como 0%.
- `configuracoes.tsx` — Configurações da conta, edição do próprio nome e senha e dados da instituição; edição da instituição restrita a administradores.
- `__root.tsx` — layout raiz: `QueryClientProvider`, `Toaster` (sonner), meta tags, páginas de
  404 e erro genérico.

## Componentes principais (`src/components/`)

- `AdminShell.tsx` — shell/layout comum das páginas internas (sidebar, header, navegação). O avatar do header abre um menu de conta com acesso a Configurações e saída; o fechamento de sessão sempre limpa a sessão local, mesmo se a API estiver indisponível.
- `QuickNavigation.tsx` — busca de áreas acessíveis no cabeçalho, também aberta por Ctrl/⌘+K; respeita permissões e troca obrigatória de senha.
- `ResidentForm.tsx`, `ProfessionalForm.tsx`, `AdminForm.tsx` — formulários reutilizados entre
  as telas de criação e edição de cada entidade.
- `Logo.tsx` — logotipo do MediTrack.
- `ui/` — primitivos shadcn/ui (botões, dialogs, inputs, tabelas, etc.) gerados via
  `components.json`.

## Utilitários (`src/lib/`)

- `api.ts` — todas as chamadas HTTP à API (ver acima).
- `auth.ts` — autenticação/guardas de rota.
- `pdf.ts` — `exportTablePdf()`: gera PDFs paisagem com cabeçalho "MediTrack", título, subtítulo,
  metadados e tabela (usado em Medicamentos e Relatórios).
- `resident-mapper.ts` — mapeia dados de residente entre formato da API e formato da UI.
- `error-capture.ts` / `error-page.ts` — captura e exibição de erros.
- `utils.ts` — helpers genéricos (ex.: `cn()` para classes Tailwind).

## Deploy

- **Coolify/Docker (principal):** o `Dockerfile` faz `DEPLOY_TARGET=node npm run build` e sobe `server-node.mjs`
  (arquivos estáticos + o mesmo handler do Worker) na porta 8080. Variável de runtime `API_URL` = URL da API.
- **Cloudflare:** `npm run build` + `wrangler deploy`, com `API_URL` em `wrangler.jsonc`.

## Convenções ao mexer no código

- Novas páginas/rotas: criar arquivo em `src/routes/` seguindo a convenção de nomes do TanStack
  Router (`.` para nesting, `$param` para rota dinâmica); não editar `routeTree.gen.ts` à mão.
- Rotas autenticadas usam `beforeLoad: requireAuth`.
- Novas chamadas de API: adicionar funções em `src/lib/api.ts` seguindo o padrão existente
  (fetch + `getAuthHeader()` + tratamento de erro com mensagem em português).
- Formulários: `react-hook-form` + `zod`, reaproveitando os componentes de `components/ui`.

## IMPORTANTE — manter este arquivo atualizado

Sempre que uma funcionalidade for **adicionada, alterada ou removida** neste dashboard (nova
rota/página, novo componente relevante, mudança na integração com a API, novo fluxo de usuário,
etc.), **atualize este CLAUDE.md na mesma tarefa/commit** para refletir o estado real do
projeto. Este arquivo deve sempre representar o que o código realmente faz — não deixe ficar
desatualizado.

## Camada de dados (`src/lib/`)

- `http.ts` — único ponto de `fetch`: injeta o token, lê a mensagem do servidor, lança `ApiError` (com `status`
  e `retryAfter` no 429). **401** (exceto login) limpa a sessão e chama o handler registrado no `__root.tsx`,
  que volta para `/`; uma resposta atrasada de sessão anterior não encerra uma sessão mais recente.
- Ao sair, o token original é revogado quando possível; se outra sessão entrar enquanto a resposta
  estiver pendente, o token novo é preservado e a tela é recarregada sem o cache da sessão anterior.
- `types.ts` — contrato com a API (DTOs). Atualize junto com `meditrack-api/src/modules/*/dto`.
- `api.ts` — funções tipadas por endpoint; `fetchAllPages` percorre listas paginadas (exportações PDF).
- `queries.ts` — chaves e hooks do TanStack Query (`useResidents`, `useResidentMutations`, `useMe`...).
  Mutations invalidam as listas afetadas. O painel faz polling a cada 30 s.
- `permissions.ts` — `can(role, action)` espelha os `@Roles()` da API; a UI esconde o que daria 403
  (`useMe().can(...)`, `<RequireAction>`). A API continua sendo a fonte da verdade.
- `resident-mapper.ts` / `professional-mapper.ts` — formulário ⇄ API. Campos opcionais em branco vão como `null`.
- Profissionais antigos sem e-mail podem ser editados sem preenchê-lo; novos cadastros e registros
  que já possuem e-mail continuam exigindo esse campo.
- Residentes antigos sem data de nascimento podem ser editados sem preenchê-la; novos cadastros e
  residentes que já possuem data continuam exigindo esse campo.
- Gênero de residente não informado permanece vazio ao editar, em vez de assumir feminino; o formulário
  permite selecionar ou limpar essa informação.
- Listas (`/residentes`, `/medicamentos`, `/equipe`) paginam e buscam **no servidor** (`?page=&pageSize=&q=`);
  os cartões de totais vêm de `stats` na resposta. Selects usam `/residents/options` e `/prescriptions/drugs`.
- Deploy: Docker (Coolify) ou Cloudflare Workers. O `Dockerfile` é de produção e também alimenta o `docker compose` local.

## Agenda e doses

- `/plantao` (Agenda do dia): doses do dia agrupadas por horário, com navegação de data, filtro por residente
  e abas (todas/atrasadas/pendentes/concluídas/não administradas, filtradas no cliente). Atualiza a cada 30 s.
  Filtros ficam na URL (`?date=&filter=&residentId=`), então o painel e o perfil do residente linkam direto.
- A agenda exporta em PDF as doses visíveis e seus filtros; a exportação é bloqueada enquanto atualiza ou quando a resposta foi truncada.
- `DoseRow` mostra a alergia do residente junto ao medicamento; `SkipDoseDialog` exige motivo.
  "Desfazer" aparece só para `can("dose:reopen")` (admins).
- `/residentes/$id` (perfil): alergias em destaque, dados, prescrições ativas e histórico de 7 dias.
- `lib/time.ts` e a API usam o mesmo fuso (`America/Sao_Paulo`); `lib/doses.ts` tem rótulos/tons de status.

## Auditoria
- `/auditoria` (somente `ADMIN`/`SUPER_ADMIN`, `RequireAction action="audit:read"`, item do menu filtrado por papel): tabela paginada
  (20/página) de quem fez o quê, com filtros na URL (`entity`, `result=failed`, `from`, `to`, `q`, `page`).
- `lib/audit.ts` traduz `action` em rótulo/ícone/tom (`auditMeta`) e `details` em frase (`auditDetail`), sem exibir valores.
  Ação nova na API precisa de entrada em `ACTIONS` (senão aparece a chave crua).
- Botão "Exportar CSV": baixa via `fetch` com token (`exportAudit` + `downloadText`), respeitando os filtros ativos e avisa quando o limite de 10.000 registros truncar a exportação.
- Nome do residente no registro vira link para o perfil (exceto exclusão).

## Senhas

- Novo administrador: o formulário pede a senha temporária (campo + "Gerar senha" aleatória + "Copiar"); ao editar,
  deixar em branco mantém a atual. `lib/password.ts` gera (crypto, sem caracteres ambíguos) e valida (8 a 72).
- Quem entra com senha temporária (`mustChangePassword`) é levado a `/configuracoes` (o `AdminShell` redireciona
  qualquer outra rota) e só usa o sistema depois de trocá-la em `ChangePasswordForm`.

- Doses `autoClosed` aparecem como "Sem registro" (tom de alerta) com explicação; só admins veem "Desfazer" para
  registrá-las depois.
