# MediTrack: análise, falhas de deploy e plano

Data: 2026-11-17 · Base analisada: `AntonioMortari/meditrack`, branch `main` (commit `a0faa2b`)

## 0. Sobre o "pull"

A pasta local **não é um repositório git** (sem `.git`). Não dava para fazer `git pull` sem alterar a pasta.
Cloné o `main` num diretório temporário e comparei com a pasta local: **o código é idêntico**. Só existem localmente
o `.env`, `.wrangler/` e `*.tsbuildinfo`. Ou seja, a pasta já está atualizada com o `main`.

Para ligar a pasta ao GitHub (decisão sua, não executei):

```bash
cd "/home/antonio-mortari/Área de trabalho/projects/medicrack/meditrack"
git init -b main && git remote add origin git@github.com:AntonioMortari/meditrack.git
git fetch origin && git reset origin/main   # mantém seus arquivos, só alinha o histórico
```

Branches remotas ainda não mescladas: `docs/roadmap-produto` (1 commit, roadmap de produto).

## 1. Onde estamos

**Estrutura:** monorepo com `meditrack-api` (NestJS 11, Prisma 7, Postgres, Redis, JWT) e `meditrack-dash`
(React 19, TanStack Start, Tailwind/shadcn). Docker Compose sobe tudo (db, redis, api, web).

**Funciona:** login com rate limit e logout com revogação de token (Redis); CRUD de residentes, prescrições,
profissionais e administradores; perfis USER/ADMIN/SUPER_ADMIN; relatórios e dashboard; exportação PDF; cache
com fallback quando o Redis cai; seed e script de demonstração; README passo a passo. Últimas entregas (PRs #7 e #8):
polimento do dashboard, selects customizados, busca e paginação.

**Verificado agora (no clone):**

| Item | Resultado |
|---|---|
| `docker build` da API (mesmo Dockerfile do Render) | OK |
| Container da API com Postgres + Redis, `PORT=10000` | Sobe, migra, seed, `/health` responde ok |
| Testes unitários da API | 13 suítes, 37 testes passando |
| ESLint da API | **246 erros, 32 avisos** (regras `no-unsafe-*` e prettier) |
| `npm audit --omit=dev` (API) | **14 vulnerabilidades (1 crítica, 9 altas)** |
| Dashboard | build/lint **não executados** nesta análise |

## 2. Falhas de deploy

**GitHub Actions: não existe nenhum.** Nenhuma branch tem `.github/`, e os três repositórios (`meditrack`,
`meditrack-api`, `meditrack-dash`) têm zero workflows e zero runs. Não há CI.

**O deploy é feito pelo Render** (`render[bot]`), e o GitHub registra o resultado dele. Os **7 últimos deploys da
`main` falharam**, todos em cerca de 1 minuto após iniciar, desde 02/10:

| Commit | Início | Resultado |
|---|---|---|
| `39d0b89` | 02/10 23:38 | failure |
| `4acd698` | 03/10 00:17 | failure |
| `bfdbbf3` | 03/10 00:27 | failure |
| `797c8d6` | 03/10 01:00 | failure |
| `0e9b188` | 03/10 01:09 | failure |
| `27d3eb7` | 03/10 23:59 | failure |
| `a0faa2b` | 04/10 22:26 | failure |

Falhou em todo commit, inclusive em mudanças só de front ou documentação. Isso indica um **problema de ambiente ou
configuração do Render**, não de código. O build local da mesma imagem funciona.

**Limitação:** a API do GitHub só informa "failure", sem o log. O motivo real está nos logs do deploy no painel do
Render. Hipóteses, da mais à menos provável:

1. **`DATABASE_URL` / `JWT_SECRET` / `CORS_ORIGIN` não preenchidos.** Em `render.yaml` as três têm `sync: false`, então
   precisam ser digitadas à mão no painel. Sem `JWT_SECRET` a API recusa subir; com `DATABASE_URL` errada o
   `prisma migrate deploy` falha no start.
2. **Banco externo sem SSL.** Se o Postgres for gerenciado (Render, Supabase, Neon), a URL precisa de `?sslmode=require`.
   O Prisma Migrate e o driver `pg` (usado em `PrismaService` e no seed) podem falhar sem isso.
3. **Banco Postgres free do Render expirado** (expira em 30 dias; o serviço está no plano `free`). Não há `database`
   declarado em `render.yaml`, então a URL aponta para um banco que você criou fora do Blueprint.
4. **Redis (`keyvalue`) no Blueprint**: `ipAllowList: []` e `REDIS_URL` via `fromService`. Se o tipo `keyvalue` não estiver
   disponível na conta ou região, o sync do Blueprint falha. O código tolera Redis ausente, então não é causa de crash em runtime.
5. **Sem `healthCheckPath`.** O Render não valida `/health`; com timeout de porta no plano free (CPU lenta e migrações no
   boot) o deploy pode ser marcado como falho.
6. **Dependências com vulnerabilidades/versões**: improvável como causa, mas o `npm ci` com `ioredis@6` e `jest@30` sem lock
   incompatível pode falhar em outra versão de Node. O Dockerfile fixa `node:20-alpine`.

**Como confirmar (5 minutos):** Render > serviço `meditrack-api` > Events/Logs > abrir o último deploy e ver a última linha
antes do erro. Se colar o log aqui, fecho a causa.

**Front (`meditrack-dash`):** não aparece nenhum deploy dele no GitHub. Há três alvos configurados ao mesmo tempo
(Cloudflare Workers via `wrangler.jsonc`, Vercel via `vercel.json` + `api/index.ts`, e um Dockerfile que roda o
`vite dev`). O `API_URL` do Worker está com o placeholder `https://api.seu-dominio.com`.

## 3. O que falta

**Produto (do roadmap, ainda sem decisão de negócio):**
- **Não existe registro de dose.** Não há endpoint para criar, confirmar ou pular um `DoseEvent`. Os relatórios de
  adesão refletem apenas o seed.
- `Prescription.times` nunca vira dose agendada; não há agendador, fila, alertas, push ou WhatsApp.
- Sem app do cuidador, alergias, interações, estoque, responsável/família, quem administrou, motivo de recusa.

**Engenharia:**
- Sem CI (nenhum workflow).
- Dashboard sem nenhum teste; API sem testes de integração rodando em CI (existe `test/app.e2e-spec.ts`, mas sem pipeline).
- Sem observabilidade (logs estruturados, métricas, erros), sem `healthCheckPath`, sem backup documentado do banco.
- Sem estratégia de deploy única para o front.
- Pasta local sem git.

## 4. Sugestões de melhoria

**Qualidade e segurança**
- Corrigir o lint: ~100 dos 246 erros são auto-corrigíveis (`--fix`); o resto é tipagem de `req`/`any` em guards,
  interceptor e strategies. Ou ajustar as regras `no-unsafe-*` conscientemente.
- `npm audit fix` na API e revisar a crítica (`valibot` é dependência transitiva do Prisma; checar se há atualização).
- `docker-compose.yml` tem `JWT_SECRET` e senha do Postgres fixos: aceitável para demo, mas garantir que nunca vão
  para produção. O seed cria `superadmin@meditrack.com` com senha `admin123`: bloquear o seed em produção ou trocar a senha.
- Não commitar `.env` (já está no `.gitignore`; ok).

**Deploy**
- Adicionar `healthCheckPath: /health` e `autoDeploy` explícito em `render.yaml`; declarar o Postgres no Blueprint.
- Escolher um alvo para o front (recomendo Cloudflare, que já tem o Worker com proxy `/api`) e remover o resto.
- Trocar o Dockerfile do dash (hoje `vite dev`) por build de produção, se o Docker for mantido para demo.

**Produto**
- Executar o item 1 do roadmap (registro de dose + geração automática a partir de `times`): sem ele o produto não entrega valor.

## 5. Plano

### Fase 0: hoje (descobrir a causa do deploy)
1. Abrir o log do último deploy no Render e identificar o erro real. **Responsável: você** (preciso do log).
2. Conferir no painel se `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` estão preenchidas e se o banco existe e aceita conexão.
3. Se for SSL, adicionar `?sslmode=require` à `DATABASE_URL`.

### Fase 1: estabilizar (1 a 2 dias)
4. Ligar a pasta ao GitHub (`git init` + `reset`, seção 0).
5. Criar `.github/workflows/ci.yml`: API (`npm ci`, `prisma generate`, `tsc`, `lint`, `jest`) e dash (`npm ci`, `lint`, `vite build`);
   rodar em PR e em push na `main`. Ativar proteção de branch exigindo CI verde.
6. Zerar os erros de lint e os avisos do `npm audit` altos/crítico.
7. Atualizar `render.yaml` (`healthCheckPath`, banco, vars) e fazer um deploy limpo; confirmar `/health` em produção.
8. Mesclar ou descartar a branch `docs/roadmap-produto`.

### Fase 2: consolidar o front (2 a 3 dias)
9. Definir o alvo único de deploy do dash e apontar `API_URL` para a API real.
10. Substituir o Dockerfile `vite dev` por build de produção; adicionar smoke test do dash no CI.
11. Documentar variáveis de ambiente de produção no README.

### Fase 3: produto (depende de alinhamento com o cliente)
12. Registro de dose: modelo (quem administrou, motivo), endpoints confirmar/pular/atrasar, geração de `DoseEvent` a partir de
    `Prescription.times` com agendador.
13. Alertas de atraso e recusa; observabilidade da fila de envio.
14. App do cuidador (PWA) e exportação para auditoria; depois segurança do medicamento, estoque e portal da família.

### Critério de pronto da Fase 1
CI verde em PR, deploy da `main` no Render com status `success`, `/health` ok em produção, lint sem erros e `npm audit`
sem altos/críticos nas dependências de produção.
