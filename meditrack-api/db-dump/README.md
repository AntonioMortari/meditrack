# Dump do banco de dados (PostgreSQL)

Este diretório contém `meditrack_postgres.sql`: um dump completo (estrutura + dados)
do banco PostgreSQL do MediTrack, gerado com `pg_dump`.

> **Importante:** este projeto usa **PostgreSQL**, não MySQL. O dump **não** abre no
> MySQL Workbench. Para visualizar/analisar, use **DBeaver** (grátis, multibanco,
> interface parecida com o Workbench) ou **pgAdmin** / `psql`.

## Como restaurar e analisar (passo a passo)

### 1. Suba um PostgreSQL local
Dentro de `meditrack-api-main/`:

```bash
docker compose up -d
```

Isso cria um Postgres em `localhost:5433` (usuário `meditrack`, senha
`meditrackpassword`, banco `meditrack_db`).

### 2. Restaure o dump

```bash
docker exec -i meditrack-api-main-db-1 \
  psql -U meditrack -d meditrack_db < db-dump/meditrack_postgres.sql
```

### 3. Conecte o DBeaver

1. Instale o DBeaver (https://dbeaver.io) — versão Community, grátis.
2. Nova conexão → **PostgreSQL**.
3. Preencha:
   - Host: `localhost`
   - Porta: `5433`
   - Database: `meditrack_db`
   - Usuário: `meditrack`
   - Senha: `meditrackpassword`
4. Conecte e explore as tabelas em **Databases → meditrack_db → Schemas → public → Tables**.

## Regerar o dump (quem tem os dados atualizados)

```bash
docker exec meditrack-api-main-db-1 \
  pg_dump -U meditrack -d meditrack_db --no-owner --no-privileges \
  > db-dump/meditrack_postgres.sql
```
