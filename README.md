# MediTrack

Sistema de controle de medicação para instituições de longa permanência (ILPI).

- **PostgreSQL** guarda todos os dados (usuários, residentes, prescrições, eventos de dose, profissionais) e também os tokens revogados no logout.

O repositório contém **dois projetos** que juntos formam a aplicação:

| Pasta | Papel | Stack |
|-------|-------|-------|
| [`meditrack-api`](./meditrack-api) | Backend / API REST | NestJS 11, Prisma 7, PostgreSQL, JWT + bcrypt |
| [`meditrack-dash`](./meditrack-dash) | Frontend / Dashboard | React 19, TanStack Start/Router, Tailwind + shadcn/ui, servidor Node (Docker) ou Cloudflare Workers |

## Passo a passo para executar

Tudo roda com Docker Compose. Não é preciso instalar Node nem PostgreSQL.

### Pré-requisitos

- **Docker** com Compose v2: Docker Desktop (Windows/macOS) ou Docker Engine (Linux). Confira com `docker compose version`.
- O Docker precisa estar **em execução**.
- Portas **8080** e **3000** livres na máquina (se não estiverem, veja *Problemas comuns*).

### 1. Baixar o projeto

```bash
git clone https://github.com/AntonioMortari/meditrack.git
cd meditrack
```

### 2. Subir tudo

```bash
docker compose up --build -d
```

Isso sobe três serviços: `db` (PostgreSQL), `api` e `web` (painel). A primeira execução baixa as imagens e compila a API, o que leva alguns minutos. Na inicialização a API aplica as migrações e, como o banco está vazio, carrega dados de exemplo (8 residentes, 5 profissionais, prescrições e cerca de 30 dias de doses).

Para acompanhar o andamento e conferir que está tudo de pé:

```bash
docker compose logs -f api     # Ctrl+C para sair
docker compose ps              # api e db devem aparecer como "healthy"
```

### 3. Abrir o painel

Acesse **http://localhost:8080** e entre com:

| Papel | E-mail | Senha |
|-------|--------|-------|
| Super Admin | `superadmin@meditrack.com` | `admin123` |
| Admin | `admin@meditrack.com` | `admin123` |

A API responde em http://localhost:3000 (teste: http://localhost:3000/health).

> O painel usa o servidor de desenvolvimento do Vite, então o primeiro acesso a cada página pode levar alguns segundos. Os ícones vêm do Google Fonts e precisam de internet (sem ela aparecem como texto).

### 4. Explorar manualmente (opcional)

1. **Logout.** Faça logout no painel: o `jti` do token entra na tabela `RevokedToken` e reusar o mesmo token retorna 401.
2. **Rate limit de login.** Na tela de login, erre a senha 5 vezes: a tentativa seguinte retorna 429 (bloqueio de 15 minutos por IP + e-mail, mantido em memória da API; reiniciar a API zera). Use um e-mail que não existe (por exemplo `teste@exemplo.com`): errar a senha de um administrador o deixaria sem acesso por 15 minutos.
3. **Consultar o PostgreSQL.**

   ```bash
   docker compose exec db psql -U meditrack -d meditrack_db
   ```

   ```sql
   SELECT status, count(*) FROM "DoseEvent" GROUP BY status;
   ```

   Use `\q` para sair.

### 5. Parar e limpar

```bash
docker compose down        # para os serviços e mantém os dados
docker compose down -v     # para e apaga os dados; a próxima subida recarrega os dados de exemplo
```

Reiniciar a stack não apaga o que foi cadastrado: os dados de exemplo só são carregados quando o banco está vazio.

### Problemas comuns

- **Porta ocupada** (`port is already allocated` ou `address already in use`): só o painel (8080) e a API (3000) usam portas da máquina. Para trocá-las, crie um arquivo **`.env`** na pasta do projeto, ao lado do `docker-compose.yml`. O Docker Compose lê esse arquivo automaticamente, em qualquer sistema:

  ```bash
  cp .env.example .env          # Windows (PowerShell): Copy-Item .env.example .env
  ```

  Edite o `.env` (por exemplo `WEB_PORT=8081` e `API_PORT=3001`) e rode o passo 2 de novo. O painel passa a abrir em `http://localhost:<WEB_PORT>`.
- **Acessar o PostgreSQL pelo host** (cliente gráfico): por padrão ele não ocupa porta da máquina. Para publicá-lo use `docker compose -f docker-compose.yml -f docker-compose.ports.yml up --build -d` (porta 5433, ajustável no `.env` com `DB_PORT`).
- **Contêineres antigos ocupando portas:** `docker ps` mostra quem usa a porta; `docker compose down` na pasta de onde eles foram criados libera.
- **A API não fica `healthy`:** veja o motivo com `docker compose logs api`.
- **Windows (PowerShell):** use `curl.exe` (e não `curl`) se for chamar a API pela linha de comando. Os comandos `docker compose ...` funcionam como estão.

## Arquitetura da comunicação

O front-end chama a API por um caminho **same-origin** `/api`:

- **Desenvolvimento:** o `vite.config.ts` faz proxy de `/api → http://localhost:3000` (removendo o prefixo `/api`).
- **Produção:** o servidor do painel (`src/server.ts`) faz o mesmo proxy de `/api → API_URL`: no Docker/Coolify, `API_URL` é variável de ambiente; no Cloudflare, vem de `wrangler.jsonc`.

Assim não há necessidade de CORS. Alternativamente, defina `VITE_API_URL` apontando direto para o domínio da API (nesse caso configure `CORS_ORIGIN` no backend).

## Como rodar localmente (desenvolvimento, sem Docker para a API)

### 1. Backend + banco

```bash
cd meditrack-api
cp .env.example .env          # ajuste os valores se necessário
docker compose up -d db       # Postgres (porta 5433)
npm install
npx prisma migrate deploy     # aplica as migrations
npm run seed                  # popula dados de exemplo
npm run start:dev             # API em http://localhost:3000
```

Ou suba **tudo** (API + Postgres) via Docker:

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

## Deploy (resumo)

Alvo principal: **Coolify** (ou qualquer host que rode Docker). São duas aplicações Docker mais um PostgreSQL.

- **PostgreSQL:** crie o banco no Coolify e copie a connection string interna.
- **API** (`meditrack-api/Dockerfile`, base directory `/meditrack-api`, porta 3000, healthcheck `/health`):
  - `DATABASE_URL` (obrigatória; em banco gerenciado use `?sslmode=require`)
  - `JWT_SECRET` (obrigatória; gere um valor longo e aleatório)
  - `CORS_ORIGIN` (URL pública do painel; pode ficar vazio se o painel usar o proxy `/api`)
  - `TRUST_PROXY=1` (um proxy reverso na frente, o Traefik do Coolify)
  - `SEED_ON_START` **não** definir em produção: o seed cria `superadmin@meditrack.com / admin123`. Para o primeiro acesso, rode o seed uma vez e troque a senha logo em seguida.
  - O container roda `prisma migrate deploy` antes de iniciar.
- **Dashboard** (`meditrack-dash/Dockerfile`, base directory `/meditrack-dash`, porta 8080):
  - `API_URL` (runtime): URL da API alcançável pelo container do painel, por exemplo a interna `http://<nome-do-servico-da-api>:3000`. O painel encaminha `/api/*` para ela, então o navegador só fala com o domínio do painel (sem CORS).
  - Build arg `VITE_API_URL` fica no padrão `/api`; só mude se for chamar a API direto de outro domínio.
- **Alternativa:** o painel também publica em **Cloudflare Workers** (`npm run build` + `wrangler deploy`, com `API_URL` em `wrangler.jsonc`). O Dockerfile usa `DEPLOY_TARGET=node` para gerar o servidor Node (`server-node.mjs`) em vez do Worker.

## Qualidade (CI)

`.github/workflows/ci.yml` roda em PR e em push na `main`: API (eslint, testes unitários, migrations + testes e2e com PostgreSQL, build) e dashboard (eslint, `tsc`, Vitest, build). Local:

```bash
cd meditrack-api && npx eslint "{src,test}/**/*.ts" && npm test && npm run test:e2e   # e2e exige DATABASE_URL migrado
cd meditrack-dash && npm run lint && npm run typecheck && npm test && npm run build
```
