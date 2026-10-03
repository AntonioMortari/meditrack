# MediTrack API

Backend REST do MediTrack, um sistema de controle de medicação para instituições de longa
permanência para idosos (ILPI). Gerencia residentes, prescrições, eventos de dose (administração
de medicamentos), profissionais de saúde, administradores e relatórios de adesão ao tratamento.

## Stack

- **NestJS 11** (Express) — framework HTTP, DI, decorators
- **Prisma 7** + `@prisma/adapter-pg` — ORM sobre **PostgreSQL**
- **Redis** (`ioredis`) — cache-aside, rate limit e revogação de token (opcional, ver abaixo)
- **JWT** (`@nestjs/jwt` + `passport-jwt`) — autenticação stateless
- **bcrypt** — hash de senhas
- **class-validator` / `class-transformer** — validação de DTOs (`ValidationPipe` global com
  `whitelist: true, transform: true`)
- **Jest** — testes unitários (`*.spec.ts`) e e2e (`test/app.e2e-spec.ts`)
- **Docker** — `Dockerfile` (imagem da API) e `docker-compose.yml` (API + Postgres)

## Como rodar

```bash
cp .env.example .env
docker compose up -d db redis # Postgres (5433) e Redis (6379)
npm install
npx prisma migrate deploy     # aplica migrations
npm run seed                  # popula dados de exemplo (residentes, prescrições, doses, etc.)
npm run start:dev             # API em http://localhost:3000
```

Ou tudo via Docker: `docker compose up --build` (o container roda `prisma migrate deploy`,
carrega o seed **só se o banco estiver vazio** — `SEED_ON_START=true` + `SEED_ONLY_IF_EMPTY` — e
sobe a API; o compose define healthcheck em `/health`). Roteiro de demonstração Postgres + Redis:
`docker compose exec api node scripts/demo.js` (`scripts/demo.js`): mostra o SQL real (via
`pg_stat_statements`, habilitado no `db` do compose) e os comandos Redis da API (via `MONITOR`).

Variáveis de ambiente (`.env.example`): `DATABASE_URL`, `JWT_SECRET`, `REDIS_URL` (opcional), `PORT` (default 3000),
`CORS_ORIGIN` (allow-list separada por vírgula; vazio em dev reflete a origin da requisição).

Scripts úteis: `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run format`.

## Arquitetura

Módulos NestJS registrados em `src/app.module.ts`, cada um em `src/modules/<nome>/` seguindo o
padrão Controller → Service → Repository (quando há acesso a dados mais elaborado) + `dto/`.

### Autenticação (`modules/auth`)
- `POST /auth/login` (rota `@Public()`, sem guard) — valida email/senha com bcrypt e devolve um
  `access_token` JWT (`sub`, `email`, `role` no payload, mais `jti` único). Limite de **5 falhas
  em 15 min por IP+email** (responde 429; contador no Redis, zera no sucesso).
- `POST /auth/logout` (autenticado) — revoga o token: o `jti` entra numa denylist no Redis com TTL
  igual ao tempo restante do JWT. Sem Redis a revogação não funciona (o logout só responde ok).
- `JwtAuthGuard` (`shared/guards/jwt-auth.guard.ts`) protege as demais rotas globalmente exceto
  as marcadas com `@Public()`. `JwtStrategy` (`modules/auth/strategies/jwt.strategy.ts`) valida o
  token; o usuário carregado é cacheado (60s, sem hash de senha) e invalidado em
  update/remove de admin. `JWT_SECRET` é **obrigatório** (a API não sobe sem ele).
  `User.lastAccess` é registrado num hash do Redis a cada request autenticado e gravado no
  Postgres em lote (1 min) por `LastAccessService`.
- `RolesGuard` + decorator `@Roles(...)` (`shared/guards/roles.guard.ts`,
  `shared/decorators/roles.decorator.ts`) restringem endpoints por papel.

### Papéis de usuário (`Role` enum no schema Prisma)
- `USER` — usuário comum
- `ADMIN` — pode gerenciar residentes, prescrições, profissionais
- `SUPER_ADMIN` — tudo do ADMIN + gerenciar outros administradores (`modules/admin`)

### Usuários (`modules/users`)
- `GET /users/me` — retorna o perfil do usuário autenticado (nome, iniciais, avatar, role).

### Administradores (`modules/admin`) — somente `SUPER_ADMIN`
- `GET /admin`, `GET /admin/:id`, `POST /admin/register`, `PATCH /admin/:id`, `DELETE /admin/:id`
- CRUD completo de contas administrativas (cria `User` com `Profile` associado).

### Residentes (`modules/resident`)
- `GET /residents`, `GET /residents/:id` — leitura liberada para qualquer usuário autenticado.
- `POST /residents`, `PUT /residents/:id`, `DELETE /residents/:id` — somente `ADMIN`/`SUPER_ADMIN`.
- Modelo `Resident`: nome, iniciais, condição de saúde, quarto, idade, status (`Em dia`,
  `Atrasado`, `Programado`, `Pausado`), avatar. Relaciona com `Prescription` e `DoseEvent`.

### Prescrições (`modules/prescription`)
- CRUD completo em `/prescriptions` (todas as operações exigem autenticação; sem restrição extra
  de `@Roles` no controller atual).
- Modelo `Prescription`: medicamento (`drug`), ícone (`drugIcon`: pill/medication/vaccines),
  dose, frequência, horários (`times[]`), status (`Ativa`/`Pausada`/`Encerrada`), notas, período
  de vigência (`startDate`/`endDate`), vinculada a um `Resident`. Gera `DoseEvent`s.

### Profissionais (`modules/professional`)
- `GET /professionals`, `GET /professionals/:id` — leitura liberada.
- `POST`, `PUT`, `DELETE` — somente `ADMIN`/`SUPER_ADMIN`.
- Modelo `Professional`: nome, cargo/função, iniciais, registro profissional (COREN/CRM), email,
  telefone, bio, ativo/inativo.

### Eventos de dose (`DoseEvent`, sem controller próprio hoje)
- Registra cada horário programado de uma prescrição para um residente: `scheduledFor`, `status`
  (`pending`/`confirmed`/`late`/`skipped`), `administeredAt`. É a base dos relatórios de adesão.
  Gerado no seed; em produção seria criado/atualizado por um job ou pela tela de administração de
  doses (ainda não há endpoint dedicado de CRUD para `DoseEvent`).

### Relatórios (`modules/reports`) — leitura, requer login
- `GET /reports/dashboard` — KPIs do dia (doses confirmadas/programadas/pendentes hoje,
  residentes atrasados, adesão do mês), lista de eventos recentes e alertas (doses atrasadas,
  puladas ou pendentes).
- `GET /reports/summary?period=7|30|month&residentId=&drug=` — taxa de adesão do período (com
  delta vs. período anterior), série diária de adesão, breakdown por residente (programadas,
  confirmadas, puladas, atrasadas, taxa), média de atraso em minutos. Toda a lógica de cálculo
  vive em `reports.service.ts` (sem tabelas agregadas — calcula on-the-fly a partir de
  `DoseEvent`). **Ambos são cacheados no Redis**: `reports:dashboard` (30s) e
  `reports:summary:<period>:<residentId>:<drug>` (60s; `period` normalizado para 7/30/month e
  filtros acima de 64/100 caracteres não são cacheados). Invalidados por writes de resident e
  prescription.

## Banco de dados (`prisma/schema.prisma`)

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

- `AllExceptionsFilter` — filtro global de exceções.
- `LoggingInterceptor` — interceptor global de log de requisições.
- CORS: `CORS_ORIGIN` (lista separada por vírgula) ou reflete a origin (dev).
- Front-end consome via mesma origem em `/api` (proxy), evitando CORS em produção — ver README
  raiz do monorepo.

## Redis (`src/infra/redis`, `src/infra/cache`)

- `RedisService` (conexão ioredis) e `CacheService` (módulo global `CacheModule`): `getOrSet`,
  `del`, `delByPrefix` (SCAN), `incr`, flags com TTL. **Qualquer falha do Redis vira cache miss**
  (a API nunca cai por causa do cache). Sem `REDIS_URL` o cache/rate limit ficam desligados.
- Chaves e TTLs centralizados em `src/infra/cache/cache-keys.ts`; prefixo real `meditrack:v1:`.
- **Cache-aside nos services** (invalidação explícita após cada escrita; chaves em `cache-keys.ts`):
  - `residents`: só a query pesada de `findAll` (`residents:stats`, 120s) é cacheada; campos que
    dependem da hora (`nextDose`) são derivados a cada request. `findOne` 5 min.
  - `prescriptions` (lista/item, 2 min), `professionals` (5 min), `users/me` e lista de admins (60s).
  - Escrita em resident invalida também prescriptions e `reports:*` (nome embutido, `Cascade`);
    escrita em prescription invalida `residents:stats` e `reports:*`.
  - **Se criar endpoint que escreva `DoseEvent`**, invalide `residents:stats` e `reports:*`
    (`CachePrefix.reports`) — hoje o cache de relatórios só é invalidado por writes de
    resident/prescription e pelo TTL.
- **Rate limit global** (`@nestjs/throttler` + `RedisThrottlerStorage`, script Lua atômico, fallback
  em memória se o Redis falhar): padrão 100 req/60s por IP+rota (`THROTTLE_LIMIT`,
  `THROTTLE_TTL_SECONDS`). Atrás de proxy defina `TRUST_PROXY` (nº de hops; ex.: 2 = Worker +
  load balancer) para que o IP seja o do cliente — sem isso todos compartilham o IP do proxy e o
  limite. Não defina se a API for acessada direto (X-Forwarded-For seria forjável).
  O Worker do dash repassa `cf-connecting-ip` como `X-Forwarded-For`.
- Specs unitários usam `FakeRedis` (`src/infra/cache/fake-redis.ts`); e2e usam Redis real.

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
