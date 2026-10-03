# MediTrack

Sistema de controle de medicação para instituições de longa permanência (ILPI). Usa dois bancos de dados com papéis diferentes:

- **PostgreSQL** guarda os dados permanentes (usuários, residentes, prescrições, eventos de dose, profissionais).
- **Redis** (chave-valor) guarda dados temporários: cache de consultas, tokens revogados no logout, contadores de tentativas de login e limite de requisições, todos com expiração (TTL).

O repositório contém **dois projetos** que juntos formam a aplicação:

| Pasta | Papel | Stack |
|-------|-------|-------|
| [`meditrack-api`](./meditrack-api) | Backend / API REST | NestJS 11, Prisma 7, PostgreSQL, Redis, JWT + bcrypt |
| [`meditrack-dash`](./meditrack-dash) | Frontend / Dashboard | React 19, TanStack Start/Router, Tailwind + shadcn/ui, Cloudflare Workers |

## Passo a passo para executar

Tudo roda com Docker Compose. Não é preciso instalar Node, PostgreSQL nem Redis.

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

Isso sobe quatro serviços: `db` (PostgreSQL), `redis`, `api` e `web` (painel). A primeira execução baixa as imagens e compila a API, o que leva alguns minutos. Na inicialização a API aplica as migrações e, como o banco está vazio, carrega dados de exemplo (8 residentes, 5 profissionais, prescrições e cerca de 30 dias de doses).

Para acompanhar o andamento e conferir que está tudo de pé:

```bash
docker compose logs -f api     # Ctrl+C para sair
docker compose ps              # api, db e redis devem aparecer como "healthy"
```

### 3. Abrir o painel

Acesse **http://localhost:8080** e entre com:

| Papel | E-mail | Senha |
|-------|--------|-------|
| Super Admin | `superadmin@meditrack.com` | `admin123` |
| Admin | `admin@meditrack.com` | `admin123` |

A API responde em http://localhost:3000 (teste: http://localhost:3000/health).

> O painel usa o servidor de desenvolvimento do Vite, então o primeiro acesso a cada página pode levar alguns segundos. Os ícones vêm do Google Fonts e precisam de internet (sem ela aparecem como texto).

### 4. Rodar a demonstração automática (PostgreSQL + Redis)

```bash
docker compose exec api node scripts/demo.js
```

O roteiro executa seis passos e, em cada um, mostra o **SQL executado no PostgreSQL**, os **comandos Redis enviados pela API** e as chaves com seus TTLs:

| Passo | O que demonstra |
|-------|-----------------|
| 1 | Login: o PostgreSQL valida o usuário e o token JWT recebe um identificador único (`jti`) |
| 2 | Cache: a 1ª leitura de `/residents` vai ao PostgreSQL e grava no Redis; a 2ª vem do Redis e **não gera SQL** |
| 3 | Invalidação: cadastrar um residente (`INSERT`) apaga as chaves de cache afetadas |
| 4 | Relatórios (consulta pesada sobre as doses) também em cache |
| 5 | Logout: o `jti` entra no Redis com TTL; reusar o token retorna 401 |
| 6 | Rate limit de login: 5 falhas e a tentativa seguinte retorna 429 |

Trecho resumido da saída esperada (passo 2, com algumas linhas omitidas):

```
=== 2. Cache-aside: 1ª leitura vai ao PostgreSQL, 2ª vem do Redis
   1ª leitura: GET /residents -> 200, 8 residentes, 68 ms (miss -> PostgreSQL)
   SQL executado no PostgreSQL:
     1x  SELECT … FROM "public"."Resident" WHERE $2=$3 ORDER BY "public"."Resident"."name" ASC OFFSET $1
   Comandos Redis enviados pela API:
        GET meditrack:v1:residents:stats
        SET meditrack:v1:residents:stats <JSON, 17987 bytes> EX 120
   2ª leitura: GET /residents -> 200, 7 ms (hit -> Redis)
   SQL executado no PostgreSQL: nenhum
```

Ao final deve aparecer "Todos os passos se comportaram como esperado". O parâmetro `--all` inclui também os comandos do rate limit global, que ficam ocultos por padrão.

### 5. Explorar manualmente (opcional)

Os comandos abaixo rodam dentro dos contêineres, então funcionam igual em qualquer sistema.

1. **Cache.** Abra *Residentes* no painel e liste as chaves do Redis:

   ```bash
   docker compose exec redis redis-cli --scan --pattern "meditrack:*"
   docker compose exec redis redis-cli ttl meditrack:v1:residents:stats
   ```

   O TTL diminui a cada segundo; ao chegar a zero a chave some e é recriada na próxima listagem.
2. **Invalidação.** Cadastre um residente no painel e liste as chaves de novo: `residents:stats` desapareceu.
3. **Logout e expiração.** Faça logout no painel. Aparece uma chave `meditrack:v1:revoked:<jti>` com TTL de até 24 h, e reusar o mesmo token retorna 401.
4. **Rate limit de login.** Na tela de login, erre a senha 5 vezes: a tentativa seguinte retorna 429 e surge a chave `meditrack:v1:login:fail:...` com TTL de 15 minutos. Use um e-mail que não existe (por exemplo `teste@exemplo.com`): o bloqueio vale por e-mail, e errar a senha de um administrador o deixaria sem acesso por 15 minutos.
5. **Redis fora do ar.** Rode `docker compose stop redis`: o painel e a API continuam funcionando, só sem cache. Com `docker compose start redis` ele volta sozinho.
6. **Consultar o PostgreSQL.** Abra o cliente do banco e rode a consulta:

   ```bash
   docker compose exec db psql -U meditrack -d meditrack_db
   ```

   ```sql
   SELECT status, count(*) FROM "DoseEvent" GROUP BY status;
   ```

   Use `\q` para sair.

### 6. Parar e limpar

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
- **Acessar PostgreSQL/Redis pelo host** (cliente gráfico, `redis-cli` local): por padrão eles não ocupam portas da máquina. Para publicá-los use `docker compose -f docker-compose.yml -f docker-compose.ports.yml up --build -d` (portas 5433 e 6379, ajustáveis no `.env` com `DB_PORT` e `REDIS_PORT`).
- **Contêineres antigos ocupando portas:** `docker ps` mostra quem usa a porta; `docker compose down` na pasta de onde eles foram criados libera.
- **A API não fica `healthy`:** veja o motivo com `docker compose logs api`.
- **Windows (PowerShell):** use `curl.exe` (e não `curl`) se for chamar a API pela linha de comando. Os comandos `docker compose ...` funcionam como estão.

## Arquitetura da comunicação

O front-end chama a API por um caminho **same-origin** `/api`:

- **Desenvolvimento:** o `vite.config.ts` faz proxy de `/api → http://localhost:3000` (removendo o prefixo `/api`).
- **Produção:** o Cloudflare Worker (`src/server.ts`) faz o mesmo proxy de `/api → API_URL` (definido em `wrangler.jsonc`).

Assim não há necessidade de CORS. Alternativamente, defina `VITE_API_URL` apontando direto para o domínio da API (nesse caso configure `CORS_ORIGIN` no backend).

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

## Deploy (resumo)

- **API:** buildar a imagem do `Dockerfile` e prover as variáveis `DATABASE_URL`, `JWT_SECRET` (obrigatória), `CORS_ORIGIN` e `REDIS_URL` (opcional; sem ela a API roda sem cache). O container roda `prisma migrate deploy` antes de iniciar.
- **Dashboard:** `npm run build` + deploy no Cloudflare (`wrangler`). Defina `API_URL` (var do Worker) com a URL pública da API.
