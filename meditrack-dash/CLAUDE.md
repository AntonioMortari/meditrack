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
- **Cloudflare Workers** (`wrangler.jsonc`, `src/server.ts`) — hosting/proxy de produção
- Gerenciador de pacotes: `bun.lock` presente (Bun), mas também há `package-lock.json` (npm) —
  confira qual está em uso antes de instalar dependências.

## Como rodar

```bash
cp .env.example .env   # VITE_API_URL=/api
npm install
npm run dev             # dashboard em http://localhost:8080 (proxy /api -> localhost:3000)
```

A API (`meditrack-api`) precisa estar rodando à parte (ver `meditrack-api/CLAUDE.md`).

Outros scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm run format`.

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
  atrasados, adesão do mês), lista de eventos recentes e alertas — consome
  `GET /reports/dashboard`.
- `residentes.tsx` (layout) / `residentes.index.tsx` (listagem) / `residentes.new.tsx` (criar) /
  `residentes.$id.edit.tsx` (editar) — **CRUD de residentes**.
- `medicamentos.tsx` — **CRUD de prescrições de medicamentos**, vinculando medicamento a
  residente, dose, frequência, horários e status (Ativa/Pausada/Encerrada); inclui exportação em
  PDF (`exportTablePdf`).
- `equipe.tsx` (layout) / `equipe.index.tsx` (listagem) / `equipe.new.tsx` (criar) /
  `equipe.$id.edit.tsx` (editar) — **CRUD de profissionais** (enfermeiros, cuidadores, médicos).
- `admins.tsx` (layout) / `admins.index.tsx` (listagem) / `admins.new.tsx` (criar) /
  `admins.$id.edit.tsx` (editar) — **CRUD de administradores**, restrito a `SUPER_ADMIN` na API.
- `relatorios.tsx` — **Relatórios de adesão**: filtros por período (7/30 dias, mês),
  residente e medicamento; KPIs, gráfico diário de adesão (recharts), tabela por residente;
  exportação em PDF. Consome `GET /reports/summary`.
- `configuracoes.tsx` — Configurações da conta/aplicação.
- `__root.tsx` — layout raiz: `QueryClientProvider`, `Toaster` (sonner), meta tags, páginas de
  404 e erro genérico.

## Componentes principais (`src/components/`)

- `AdminShell.tsx` — shell/layout comum das páginas internas (sidebar, header, navegação).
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

`npm run build` + deploy via Cloudflare (`wrangler`). Definir a variável de ambiente do Worker
`API_URL` com a URL pública da API em produção.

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
