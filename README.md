# MediTrack

Sistema de controle de medicação para instituições de longa permanência (ILPI).
O repositório contém **dois projetos** que juntos formam a aplicação:

| Pasta | Papel | Stack |
|-------|-------|-------|
| [`meditrack-api`](./meditrack-api) | Backend / API REST | NestJS 11, Prisma 7, PostgreSQL, Redis, JWT + bcrypt |
| [`meditrack-dash`](./meditrack-dash) | Frontend / Dashboard | React 19, TanStack Start/Router, Tailwind + shadcn/ui, Cloudflare Workers |

## Arquitetura da comunicação

O front-end chama a API por um caminho **same-origin** `/api`:

- **Desenvolvimento:** o `vite.config.ts` faz proxy de `/api → http://localhost:3000` (removendo o prefixo `/api`).
- **Produção:** o Cloudflare Worker (`src/server.ts`) faz o mesmo proxy de `/api → API_URL` (definido em `wrangler.jsonc`).

Assim não há necessidade de CORS. Alternativamente, defina `VITE_API_URL` apontando direto para o domínio da API (nesse caso configure `CORS_ORIGIN` no backend).

## Executar com Docker (um comando)

Único pré-requisito: **Docker** com Compose v2 (Docker Desktop no Windows/macOS, ou Docker Engine no Linux). Não é preciso instalar Node, PostgreSQL ou Redis.

```bash
git clone https://github.com/AntonioMortari/meditrack.git
cd meditrack
docker compose up --build
```

A primeira execução baixa as imagens e compila a API (alguns minutos). Quando os quatro serviços estiverem de pé (`db`, `redis`, `api`, `web`), acesse:

| O quê | Endereço |
|-------|----------|
| Painel (front-end) | http://localhost:8080 |
| API | http://localhost:3000 (teste: `/health`) |
| PostgreSQL / Redis | rodam só dentro da rede do Docker (não ocupam portas da sua máquina). Acesse com `docker compose exec db psql -U meditrack -d meditrack_db` e `docker compose exec redis redis-cli`. Para abri-los também no host (cliente gráfico, etc.), veja *Problemas comuns* |

Login: `superadmin@meditrack.com` / `admin123` (ou `admin@meditrack.com` / `admin123`).

O contêiner da API aplica as migrações e, **se o banco estiver vazio**, carrega dados de exemplo (8 residentes, 5 profissionais, prescrições e ~30 dias de doses). Reiniciar não apaga o que foi cadastrado depois. Para voltar ao estado inicial: `docker compose down -v` e suba de novo.

> O painel usa o servidor de desenvolvimento do Vite; o primeiro acesso a cada página pode levar alguns segundos. Os ícones vêm do Google Fonts e precisam de internet (sem ela aparecem como texto).

### Roteiro de demonstração (PostgreSQL + Redis)

**Automático** — executa os passos abaixo e mostra, em cada um, o **SQL executado no PostgreSQL**, os **comandos Redis enviados pela API** e as chaves com seus TTLs (`--all` inclui também os comandos do rate limit global):

```bash
docker compose exec api node scripts/demo.js
```

**Manual** — para explorar ao vivo (os comandos `redis-cli` funcionam em qualquer sistema porque rodam dentro do contêiner):

1. **Cache:** abra *Residentes* no painel e liste as chaves: `docker compose exec redis redis-cli --scan --pattern "meditrack:*"`. Veja o TTL com `docker compose exec redis redis-cli ttl meditrack:v1:residents:stats` (diminui a cada segundo).
2. **Invalidação:** cadastre um residente no painel e liste as chaves de novo — `residents:stats` sumiu e é recriada na próxima listagem.
3. **Logout e expiração:** faça logout no painel (ou `POST /auth/logout`); aparece `meditrack:v1:revoked:<jti>` com TTL de até 24 h. Reusar o token retorna 401.
4. **Rate limit de login:** erre a senha 5 vezes na tela de login; a tentativa seguinte retorna 429 e a chave `meditrack:v1:login:fail:*` aparece com TTL de 15 min.
5. **Redis fora do ar:** `docker compose stop redis` — o painel e a API continuam funcionando (sem cache). `docker compose start redis` — volta sozinho.
6. **PostgreSQL:** `docker compose exec db psql -U meditrack -d meditrack_db -c 'SELECT status, count(*) FROM "DoseEvent" GROUP BY status;'`

### Problemas comuns

- **Porta ocupada** (`port is already allocated` / `address already in use`): só o painel (`8080`) e a API (`3000`) usam portas da sua máquina. Para trocá-las, crie um arquivo **`.env`** na pasta do projeto (ao lado do `docker-compose.yml`) — o Docker Compose lê esse arquivo automaticamente, em qualquer sistema:

  ```bash
  cp .env.example .env          # Windows (PowerShell): Copy-Item .env.example .env
  ```

  Edite o `.env` (por exemplo `WEB_PORT=8081` e `API_PORT=3001`) e rode `docker compose up --build` de novo. O painel passa a abrir em `http://localhost:<WEB_PORT>`.
- **Acessar PostgreSQL/Redis pelo host:** `docker compose -f docker-compose.yml -f docker-compose.ports.yml up --build` (portas `DB_PORT=5433` e `REDIS_PORT=6379`, também ajustáveis no `.env`).
- **Contêineres antigos ocupando portas:** `docker ps` mostra quem usa a porta; `docker compose down` na pasta de onde foram criados libera.
- **Windows (PowerShell):** use `curl.exe` (e não `curl`) se for chamar a API pela linha de comando; os comandos `docker compose ...` acima funcionam como estão.

## Como rodar localmente (desenvolvimento, sem Docker para a API)

### 1. Backend + banco

```bash
cd meditrack-api
cp .env.example .env          # ajuste os valores se necessário
docker compose up -d db redis # Postgres (porta 5433) e Redis (porta 6379)
npm install
npx prisma migrate deploy     # aplica as migrations
npm run seed                  # popula dados de exemplo
npm run start:dev             # API em http://localhost:3000
```

Ou suba **tudo** (API + Postgres + Redis) via Docker:

```bash
cd meditrack-api
docker compose up --build
```

### 2. Frontend

```bash
cd meditrack-dash
cp .env.example .env          # VITE_API_URL=/api
npm install
npm run dev                   # dashboard em http://localhost:8080 (proxy /api -> :3000)
```

## Credenciais de acesso (seed)

| Papel | E-mail | Senha |
|-------|--------|-------|
| Super Admin | `superadmin@meditrack.com` | `admin123` |
| Admin | `admin@meditrack.com` | `admin123` |

## Deploy (resumo)

- **API:** buildar a imagem do `Dockerfile` e prover as variáveis `DATABASE_URL`, `JWT_SECRET` (obrigatória), `CORS_ORIGIN` e `REDIS_URL` (opcional; sem ela a API roda sem cache). O container roda `prisma migrate deploy` antes de iniciar.
- **Dashboard:** `npm run build` + deploy no Cloudflare (`wrangler`). Defina `API_URL` (var do Worker) com a URL pública da API.
