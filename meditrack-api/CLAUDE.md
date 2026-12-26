# MediTrack API

Backend REST do MediTrack, um sistema de controle de medicação para instituições de longa
permanência para idosos (ILPI). Gerencia residentes, prescrições, eventos de dose (administração
de medicamentos), profissionais de saúde, administradores e relatórios de adesão ao tratamento.

## Stack

- **NestJS 11** (Express) — framework HTTP, DI, decorators
- **Prisma 7** + `@prisma/adapter-pg` — ORM sobre **PostgreSQL**
- **JWT** (`@nestjs/jwt` + `passport-jwt`) — autenticação stateless
- **bcrypt** — hash de senhas
- **class-validator` / `class-transformer** — validação de DTOs (`ValidationPipe` global com
  `whitelist: true, transform: true`)
- **Jest** — testes unitários (`*.spec.ts`) e e2e (`test/app.e2e-spec.ts`)
- **Docker** — `Dockerfile` (imagem da API) e `docker-compose.yml` (API + Postgres)

## Como rodar

```bash
cp .env.example .env
docker compose up -d db       # Postgres (5433)
npm install
npx prisma migrate deploy     # aplica migrations
npm run seed                  # popula dados de exemplo (residentes, prescrições, doses, etc.)
npm run start:dev             # API em http://localhost:3000
```

Ou tudo via Docker: `docker compose up --build` (o container roda `prisma migrate deploy`,
carrega o seed **só se o banco estiver vazio** — `SEED_ON_START=true` + `SEED_ONLY_IF_EMPTY` — e
sobe a API; o compose define healthcheck em `/health`). Para inspecionar o banco: `docker compose exec db psql -U meditrack -d meditrack_db`.

Variáveis de ambiente (`.env.example`): `DATABASE_URL`, `JWT_SECRET`, `PORT` (default 3000),
`CORS_ORIGIN` (allow-list separada por vírgula; vazio em dev reflete a origin da requisição).

Scripts úteis: `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run format`.

## Arquitetura

Módulos NestJS registrados em `src/app.module.ts`, cada um em `src/modules/<nome>/` seguindo o
padrão Controller → Service → Repository (quando há acesso a dados mais elaborado) + `dto/`.

### Autenticação (`modules/auth`)
- `POST /auth/login` (rota `@Public()`, sem guard) — valida email/senha com bcrypt e devolve um
  `access_token` JWT (`sub`, `email`, `role` no payload, mais `jti` único). Limite de **5 falhas
  em 15 min por IP+email** (responde 429; contador em memória do processo (`LoginAttemptsService`), zera no sucesso).
- `POST /auth/logout` (autenticado) — revoga o token: o `jti` entra numa tabela `RevokedToken` (Postgres);
  linhas expiradas são removidas a cada hora (`TokenRevocationService`).
- `JwtAuthGuard` (`shared/guards/jwt-auth.guard.ts`) protege as demais rotas globalmente exceto
  as marcadas com `@Public()`. `JwtStrategy` (`modules/auth/strategies/jwt.strategy.ts`) valida o
  token: confere a tabela `RevokedToken` e carrega o usuário do Postgres a cada request (sem hash de senha). `JWT_SECRET` é **obrigatório** (a API não sobe sem ele).
  `User.lastAccess` é gravado por `LastAccessService` no máximo 1x/min por usuário.
- Contas com senha temporária só acessam `GET /users/me`, troca de senha e logout até alterarem a senha; as demais rotas protegidas retornam 403.
- `RolesGuard` + decorator `@Roles(...)` (`shared/guards/roles.guard.ts`,
  `shared/decorators/roles.decorator.ts`) restringem endpoints por papel.

### Papéis de usuário (`Role` enum no schema Prisma)
- `USER` — usuário comum
- `ADMIN` — pode gerenciar residentes, prescrições, profissionais
- `SUPER_ADMIN` — tudo do ADMIN + gerenciar outros administradores (`modules/admin`)

### Usuários (`modules/users`)
- `GET /users/me` — retorna o perfil do usuário autenticado (nome, iniciais, avatar, role).
- `PATCH /users/me` — atualiza o nome do próprio usuário e recalcula as iniciais; a alteração é auditada.

- `PATCH /users/me/password` — `{ currentPassword, newPassword }` (8 a 72 caracteres); confere a senha atual
  e limpa `mustChangePassword`. Limite próprio de 5 req/min.
- **Senhas definidas por admin são temporárias:** `POST /admin/register` exige senha (mín. 8) e marca
  `User.mustChangePassword`; redefinir a senha em `PATCH /admin/:id` também marca. Não existe mais senha padrão.
  A migration marca como "trocar senha" as contas de admin existentes (exceto as do seed de demonstração),
  pois antes todas nasciam com `changeme123`.

### Administradores (`modules/admin`) — somente `SUPER_ADMIN`
- A API impede que o próprio usuário remova sua conta ou rebaixe seu papel; outro superadministrador pode fazer essas alterações.
- `GET /admin`, `GET /admin/:id`, `POST /admin/register`, `PATCH /admin/:id`, `DELETE /admin/:id`
- A listagem inclui somente contas `ADMIN` e `SUPER_ADMIN`, não contas `USER`.
- CRUD completo de contas administrativas (cria `User` com `Profile` associado).

### Residentes (`modules/resident`)
- `GET /residents`, `GET /residents/:id` — leitura liberada para qualquer usuário autenticado.
- Na listagem, a próxima dose usa eventos pendentes reais até o fim de amanhã, no fuso da instituição, em vez de inferir horários de prescrições.
- `POST /residents`, `PUT /residents/:id`, `DELETE /residents/:id` — somente `ADMIN`/`SUPER_ADMIN`.
- Modelo `Resident`: nome, iniciais, condição de saúde, quarto, idade, status (`Em dia`,
  `Atrasado`, `Programado`, `Pausado`), avatar. Relaciona com `Prescription` e `DoseEvent`.
- A idade é calculada a partir da data de nascimento armazenada em UTC e do dia atual no fuso
  da instituição, independentemente do fuso do processo da API.

### Prescrições (`modules/prescription`)
- CRUD completo em `/prescriptions` (todas as operações exigem autenticação; sem restrição extra
  de `@Roles` no controller atual).
- Horários enviados devem seguir `HH:mm` válido (00:00–23:59); horários malformados são rejeitados na criação e atualização.
- Modelo `Prescription`: medicamento (`drug`), ícone (`drugIcon`: pill/medication/vaccines),
  dose, frequência, horários (`times[]`), status (`Ativa`/`Pausada`/`Encerrada`), notas, período
  de vigência (`startDate`/`endDate`), vinculada a um `Resident`. Gera `DoseEvent`s.
- A gravação da prescrição e a sincronização das doses são transacionais: se alguma etapa falhar,
  ambas são revertidas. O agendador obtém bloqueio compartilhado na prescrição antes de gerar doses,
  para não recriar horários antigos em concorrência com edição, pausa ou exclusão. Se uma transação
  individual falhar no ciclo periódico, o erro é registrado e as demais prescrições continuam sendo processadas.
- A data final não pode anteceder a data inicial no calendário da instituição, inclusive em atualizações parciais.

### Profissionais (`modules/professional`)
- `GET /professionals`, `GET /professionals/:id` — leitura liberada.
- `POST`, `PUT`, `DELETE` — somente `ADMIN`/`SUPER_ADMIN`.
- Modelo `Professional`: nome, cargo/função, iniciais, registro profissional (COREN/CRM), email,
  telefone, bio, ativo/inativo.

### Doses (`modules/doses`) — registro e agenda
- `DoseEvent`: `scheduledFor`, `status` (`pending`/`confirmed`/`late`/`skipped`), `administeredAt`,
  `administeredById` (quem registrou), `note`, `skipReason` (obrigatório ao não administrar). Único por
  (`prescriptionId`, `scheduledFor`), o que torna a geração idempotente.
- **Geração** (`DoseSchedulerService`): a cada 5 min (e no boot) cria as doses de hoje e amanhã a partir de
  `Prescription.times` (só prescrições `Ativa`, dentro de `startDate`/`endDate`; "Se necessário" não gera;
  semanal cai no dia da semana de `startDate`). Criar/editar/remover prescrição re-sincroniza as doses
  pendentes de hoje em diante (as já registradas são preservadas). `DISABLE_DOSE_SCHEDULER=true` desliga o timer.
- **Fuso:** `src/shared/time.ts` calcula dias e horários em `APP_TIMEZONE` (padrão `America/Sao_Paulo`),
  independente do TZ do processo (o Dockerfile também define `TZ`).
- **Regras** (`dose-rules.ts`): dose pendente há mais de 30 min é *atrasada*; confirmar além disso grava `late`;
  confirmar com mais de 60 min de antecedência é recusado.
- `GET /doses?date=|from=&to=&residentId=&status=` — doses do dia (ou período de até 31 dias) com `summary`
  (total/pendentes/atrasadas/confirmadas/atrasadas-dadas/não administradas) e `overdue` calculado.
- `PATCH /doses/:id/confirm` e `/skip` — qualquer usuário autenticado (cuidadores são `USER`); o responsável é
  sempre o usuário do token; update condicional evita registro duplo (409). `PATCH /doses/:id/reopen` — só
  `ADMIN`/`SUPER_ADMIN` (apaga quem/quando/motivo; ainda não há trilha de auditoria).
- `ResidentStatusService`: `Resident.status` vira `Atrasado` quando há dose atrasada hoje e volta a `Em dia`
  quando nada está atrasado; `Pausado` é manual e nunca é alterado.
- **Fechamento automático:** a cada tick, doses `pending` com mais de `AUTO_CLOSE_AFTER_HOURS` (padrão 12 h)
  viram `skipped` com `skipReason` fixo ("Sem registro (fechada automaticamente)") e sem responsável; a API
  expõe `autoClosed: true`. Contam como não adesão nos relatórios. Um admin pode `reopen` para registrar
  retroativamente: `reopenedAt` impede novo fechamento automático (a confirmação vira `late`).

### Auditoria (`modules/audit`) — `ADMIN` e `SUPER_ADMIN`, somente leitura
- Tabela `AuditLog` só de inclusão, **sem FKs**: o histórico sobrevive à exclusão de usuários e registros. Não existe endpoint
  para editar ou apagar; `GET /audit?page&pageSize&q&entity&action&actorId&residentId&success&from&to` (mais recente primeiro).
- Registro por decorator: `@Audit({ action, entity, label, residentId, details })` no handler do controller; o
  `AuditInterceptor` (global, `APP_INTERCEPTOR`) grava **depois** do sucesso, com o ator vindo do token (`req.user`).
  Cobre residentes, prescrições, equipe, administradores, `dose.confirm|skip`, `auth.logout` e `auth.password_change`.
- `auth.login` (pública) usa `recordFailures`: grava também 401/429, com o e-mail tentado (ator desconhecido).
- `dose.reopen` é gravado no `DosesService` (não pelo decorator) porque "Desfazer" apaga quem registrou: o log guarda o
  estado anterior (`previousStatus`, `previousAdministeredBy`, `previousAdministeredAt`, `previousSkipReason`).
- **Minimização (LGPD):** `details` guarda só nomes de campos alterados, status e motivos de não administração. Nunca senhas,
  nem valores de campos clínicos (alergias, observações), nem o texto livre da observação da dose (só `hasNote`).
- `AuditService.record` nunca lança: falha ao gravar a trilha é logada e não desfaz a ação do usuário.
- **Exportação CSV:** `GET /audit/export` aceita os mesmos filtros da listagem, devolve até os 10.000 registros mais recentes
  (`X-Export-Truncated: true` se houver mais), separador `;` com BOM (abre certo no Excel brasileiro) e neutraliza fórmulas
  (`=`, `+`, `-`, `@` ganham `'`). A própria exportação é auditada (`audit.export`, com os filtros usados).
- Retenção: sem expurgo automático (decisão pendente com o cliente). Leituras (GET) não são auditadas.

### Relatórios (`modules/reports`) — leitura, requer login
- `GET /reports/dashboard` — KPIs do dia (doses confirmadas/programadas/pendentes hoje,
  residentes com ocorrências, adesão do mês), lista de eventos recentes e alertas (doses atrasadas,
  puladas ou pendentes).
  Os eventos também informam `kind` para distinguir atraso pendente de dose dada com atraso ou
  não administrada; eventos e alertas incluem o residente e alertas indicam o filtro correspondente
  na agenda (`done`, `skipped`, `overdue`).
- `GET /reports/summary?period=7|30|month&residentId=&drug=` — taxa de adesão do período (com
  delta vs. período anterior), série diária de adesão, breakdown por residente (programadas,
  confirmadas, puladas, atrasadas, taxa), média de atraso em minutos. Toda a lógica de cálculo
  vive em `reports.service.ts` (sem tabelas agregadas — calcula on-the-fly a partir de
  `DoseEvent`). Sem cache; `period` desconhecido vira 7 dias.
  A taxa atual mede pontualidade: apenas `confirmed` entra no numerador; o denominador inclui
  `confirmed`, `late` e `skipped`, mas não doses `pending`. `programmed` no retorno é esse
  denominador, não o total de doses agendadas.
  `previousProgrammed` informa quantas doses foram finalizadas no período anterior, permitindo
  identificar quando a variação percentual não tem base de comparação.
  Cada ponto de `dailyAdhesion` inclui `total`, a quantidade de doses finalizadas naquele dia.
- Os períodos e agrupamentos diários usam o calendário de `APP_TIMEZONE`, limitados ao fim do dia atual da instituição.

## Banco de dados (`prisma/schema.prisma`)

- `Institution`: dados de contato da instituição, registro único. `GET /institution` requer login; `PUT /institution` exige ADMIN ou SUPER_ADMIN e gera auditoria.

- `AuditLog`: trilha de auditoria (ver seção Auditoria).
Entidades: `User` (1:1 `Profile`), `Resident` (1:N `Prescription`, 1:N `DoseEvent`),
`Prescription` (1:N `DoseEvent`), `DoseEvent`, `Professional` (independente, sem relação com
User/Resident ainda). Migrations em `prisma/migrations/`. Seed em `prisma/seed.ts` cria:
- Super admin (`superadmin@meditrack.com` / `admin123`) e admin (`admin@meditrack.com` /
  `admin123`)
- 8 residentes fictícios com metas de adesão distintas
- 5 profissionais
- Prescrições e ~30 dias de `DoseEvent` históricos gerados por simulação probabilística baseada
  na meta de adesão de cada residente (usado para os relatórios terem dados realistas).

Dump de referência do banco em `db-dump/meditrack_postgres.sql` (ver `db-dump/README.md`).

## Infra transversal (`src/shared/` e `src/main.ts`)

- `GET /health` verifica que o processo responde; `GET /health/ready` consulta o banco e responde 503 se ele estiver indisponível, sem expor detalhes do erro.

- `AllExceptionsFilter` — filtro global de exceções.
- `LoggingInterceptor` — interceptor global de log de requisições.
- CORS: `CORS_ORIGIN` (lista separada por vírgula) ou reflete a origin (dev).
- Front-end consome via mesma origem em `/api` (proxy), evitando CORS em produção — ver README
  raiz do monorepo.

## Limites e estado em memória

- **Sem cache:** a API não usa Redis nem cache de consultas; tudo é lido do PostgreSQL.
- **Rate limit global** (`@nestjs/throttler`, armazenamento em memória): padrão 100 req/60s por IP+rota
  (`THROTTLE_LIMIT`, `THROTTLE_TTL_SECONDS`). Atrás de proxy defina `TRUST_PROXY` (nº de hops; Coolify/Traefik = 1)
  para que o IP seja o do cliente. Não defina se a API for acessada direto (X-Forwarded-For seria forjável).
- **Bloqueio de login** (5 falhas/15 min por IP+e-mail) e `lastAccess` (gravado no máximo 1x/min por
  usuário) também vivem na memória do processo. Se a API for escalada para várias instâncias, esses
  contadores deixam de ser compartilhados: mover para o Postgres ou um store compartilhado.
- **Listas paginadas** (`/residents`, `/prescriptions`, `/professionals`): `?page=&pageSize=&q=` (+ `status`
  ou `group`), resposta `{ items, total, page, pageSize, pageCount, stats }`. `GET /residents/options` e
  `GET /prescriptions/drugs` devolvem listas leves para selects e filtros.

## Convenções ao mexer no código

- Seguir o padrão Controller → Service → (Repository) → DTO já usado nos módulos existentes.
- DTOs de criação/atualização com `class-validator`; `UpdateXDto` normalmente estende
  `PartialType(CreateXDto)` via `@nestjs/mapped-types`.
- Proteger rotas novas com `JwtAuthGuard` + `RolesGuard` e `@Roles(...)` quando fizer sentido;
  usar `@Public()` apenas para endpoints realmente públicos (hoje só `auth/login`).
- Escrever/objetar specs (`*.spec.ts`) junto dos services/controllers que já têm testes.

## IMPORTANTE — manter este arquivo atualizado

Sempre que uma funcionalidade for **adicionada, alterada ou removida** nesta API (novo módulo,
novo endpoint, mudança de regra de autorização, alteração no schema Prisma, etc.), **atualize
este CLAUDE.md na mesma tarefa/commit** para refletir o estado real do projeto. Este arquivo deve
sempre representar o que o código realmente faz — não deixe ficar desatualizado.
