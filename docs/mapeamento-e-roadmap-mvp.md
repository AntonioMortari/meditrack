# MediTrack: mapeamento geral e roadmap até o MVP

Data: 2026-11-29 · Complementa `plano-analise-e-melhorias.md` (17/11). Base: leitura do código de `meditrack-api`,
`meditrack-dash` e `meditrack-app-idoso`. Nada foi executado nesta análise (build, lint e testes não foram rodados
de novo); números de lint/audit vêm do documento de 17/11.

## 1. Resumo em uma frase

O sistema hoje é um **excelente cadastro + relatório**, mas ainda **não é um sistema de controle de medicação**:
ninguém consegue registrar que uma dose foi dada. O MVP depende de fechar esse buraco, depois de estabilizar deploy/CI.

## 2. Onde estamos

| Componente | Estado | Observações |
|---|---|---|
| **API** (NestJS 11, Prisma 7, Postgres, Redis) | Maduro para CRUD | Auth JWT com rate limit e revogação, papéis USER/ADMIN/SUPER_ADMIN, cache com fallback, 13 suítes de testes unitários + e2e. |
| **Dashboard** (React 19, TanStack Start) | Funcional, polido | Login, residentes, prescrições (`/medicamentos`), equipe, admins, relatórios com PDF, dashboard de KPIs. Sem testes. |
| **App idoso** (Flutter) | Protótipo de UI | Tudo em memória (`Fake*`/`InMemory*`), sem API, sem notificação real, foto simulada. Tem 4 arquivos de teste. |
| **Infra** | Instável | Docker Compose local ok. Deploy no Render falhando nos 7 últimos commits (causa não confirmada). Sem CI. Pasta não é repositório git. |

### O que já está pronto (e bom)

- Fluxo completo de cadastro: residentes, prescrições (com horários, vigência, notas), profissionais, administradores.
- Relatórios de adesão calculados sobre `DoseEvent` (KPIs do dia, série diária, por residente, atraso médio) + exportação PDF.
- Cuidados de infra acima da média para um MVP: cache-aside, rate limit em Redis, tolerância à queda do Redis, seed, script de demo.

## 3. Lacunas (mapeadas no código)

### 3.1 Bloqueantes de produto (sem isso não há MVP)

1. **Não existe registro de dose.** `DoseEvent` só é criado pelo seed; não há controller. Os relatórios mostram dados simulados.
2. **`Prescription.times` nunca vira dose agendada.** Nenhum job gera `DoseEvent` pendentes. Os status `Atrasado`/`Em dia` do
   residente são dados digitados, não calculados.
3. **Sem rastreabilidade de quem administrou.** `DoseEvent` não tem `administeredById`, motivo de recusa/pulo, nem observação.
   Em ILPI isso é exigência de auditoria.
4. **`Professional` é uma ilha:** não se liga a `User` nem a `DoseEvent`. Cuidador não consegue logar como ele mesmo.
5. **O papel `USER` não tem função definida** (só lê). Falta o perfil "cuidador/técnico de enfermagem" que de fato dá a medicação.
6. **`Configurações` é só interface:** `configuracoes.tsx` não chama a API (estado local). Instituição, perfil e senha não persistem.

### 3.2 Decisão de produto pendente: o app Flutter serve a quem?

O app em `meditrack-app-idoso` é para **o idoso gerenciar os próprios remédios** (cadastra medicamento, recebe alarme).
A API é para **uma instituição gerenciar residentes**. São dois modelos de domínio diferentes (`Medication` pessoal vs
`Prescription` de residente). Antes de integrar, definir:

- **Opção A (recomendada para o MVP):** o app vira o **app do cuidador/enfermagem** (lista de doses do plantão, confirmar/pular/recusar).
  Reaproveita o design e entrega o fluxo que falta. O dashboard fica para gestão.
- Opção B: mantê-lo como app do idoso/família e ligá-lo ao residente (leitura + confirmação). Útil depois, não é o gargalo.

### 3.3 Engenharia e segurança

- Sem CI; sem testes no dashboard; lint da API com 246 erros e `npm audit` com 1 crítica/9 altas (dados de 17/11, reconferir).
- Token JWT em `localStorage` (exposto a XSS). Para dados de saúde, migrar para cookie `HttpOnly` (o proxy `/api` do Worker já é same-origin, então é viável).
- Seed cria `superadmin@meditrack.com / admin123` e `SEED_ON_START` roda no boot: bloquear em produção.
- `docker-compose.yml` com segredos fixos (ok para demo, não pode ir para produção).
- **LGPD:** são dados de saúde (sensíveis). Faltam trilha de auditoria de acesso/alteração, política de retenção, consentimento e backup documentado.
- Sem `healthCheckPath` no `render.yaml`; três alvos de deploy do front ao mesmo tempo (Cloudflare, Vercel, Docker com `vite dev`).
- Tipagem frouxa no dashboard (`data: any` em todo `lib/api.ts`); falta contrato compartilhado API ↔ front (OpenAPI/Swagger).
- Sem paginação no servidor (a paginação do dash é client-side sobre a lista completa); relatórios calculados on-the-fly vão degradar com volume.
- Sem observabilidade: logs estruturados, rastreio de erros (Sentry), métricas.
- Status de `Resident`/`Prescription`/`DoseEvent` são `String` livres; migrar para enums do Prisma.

## 4. Roadmap até o MVP

Estimativas para 1 pessoa em tempo integral; ajustar à sua disponibilidade.

### Fase 0: destravar (1 dia)
- Ler o log do deploy do Render e corrigir a causa (hipóteses no doc de 17/11: variáveis, SSL do banco, banco free expirado).
- `git init` + alinhar com o GitHub.
- **Decidir a pergunta da seção 3.2** (app = cuidador ou idoso?). É a decisão que mais muda o escopo.

### Fase 1: estabilizar (2 a 3 dias)
- GitHub Actions: API (`tsc`, lint, jest) e dash (lint, `vite build`), em PR e push na `main`.
- Zerar lint e `npm audit` alto/crítico; `healthCheckPath`; deploy limpo; escolher **um** alvo de deploy do front.
- Bloquear seed e credenciais de demo em produção.
- **Pronto quando:** CI verde, deploy da `main` com `/health` ok em produção.

### Fase 2: núcleo do MVP, registro de dose (1,5 a 2 semanas)
1. **Modelo:** `DoseEvent` ganha `administeredById`, `note`, `skipReason`, enum de status; vínculo `User` ↔ `Professional`; papel de cuidador.
2. **Endpoints:** `GET /doses?date=&residentId=&status=` (plantão), `PATCH /doses/:id/confirm|skip|refuse`, com permissão e invalidação de cache.
3. **Geração de doses:** job diário (e ao criar/editar prescrição) que expande `times` em `DoseEvent` pendentes; marca `late` após tolerância (ex.: 30 min).
4. **Status do residente calculado** a partir das doses, não digitado.
5. **Dashboard:** tela "Plantão/Agenda do dia" com confirmação em um clique; relatórios passam a refletir dados reais.
6. **Testes:** unitários do gerador e das transições de status (são a regra crítica do sistema) + e2e do fluxo.
- **Pronto quando:** cuidador loga, vê as doses do dia, confirma/pula com motivo, e o relatório muda em tempo real.

### Fase 3: fechar o MVP (1 semana)
- **Cliente do cuidador:** app Flutter ligado à API real (login, lista de doses do plantão, confirmar/pular) **ou** PWA mobile no dashboard
  (mais rápido: sem loja de apps e sem notificação nativa). Recomendo PWA primeiro se o prazo apertar.
- Alerta de dose atrasada no dashboard (polling/SSE) e no resumo do dia.
- `Configurações` persistindo de verdade (dados da instituição, troca de senha).
- Token em cookie `HttpOnly`; trilha de auditoria básica (quem alterou o quê); backup do Postgres documentado e testado.
- Teste piloto com 1 instituição, 2 a 3 cuidadores, 1 semana.

### Definição de MVP
Uma ILPI cadastra residentes e prescrições, a equipe registra cada dose no celular com identificação de quem deu, o gestor vê atrasos e
recusas no mesmo dia e exporta um relatório de adesão **com dados reais**, em produção estável com CI e backup.

## 5. Extras de valor (independem do fluxo atual do cliente)

Priorizados por valor ÷ esforço, pensando no que qualquer ILPI, clínica, home care ou família ganha, tenha ela planilha, papel ou outro sistema hoje.

### Tier 1: alto valor, esforço baixo/médio (logo após o MVP)
- **Importação de planilha/CSV** de residentes e prescrições: derruba a barreira de entrada (ninguém digita 40 residentes à mão). Maior alavanca de adoção.
- **Impressão da folha de medicação / MAR** (Medication Administration Record) em PDF por residente e por plantão: substitui o papel que muitas instituições
  ainda exigem e serve na fiscalização (Vigilância Sanitária).
- **Alergias e contraindicações** no residente, com alerta ao prescrever.
- **Passagem de plantão:** resumo automático do que ficou pendente/atrasado/recusado + campo de observações.
- **Exportação para auditoria** (CSV/PDF com quem, quando, o quê) e log de alterações.

### Tier 2: alto valor, esforço médio
- **Notificações ativas:** WhatsApp/SMS/push para gestor (dose atrasada, recusa repetida) e para família (resumo diário). WhatsApp costuma ser o canal de maior adesão no Brasil.
- **Estoque de medicamentos:** baixa automática a cada dose, alerta de reposição por dias restantes, validade. Dor real de toda instituição e evita falta de remédio.
- **Portal/relatório da família:** link somente leitura com adesão e ocorrências do residente (diferencial comercial forte para ILPI).
- **Interações medicamentosas e duplicidade** (base pública de medicamentos, ex.: ANVISA/CMED) com alerta ao prescrever.
- **Sinais vitais e ocorrências** (pressão, glicemia, queda, recusa) ligados a doses: o gestor correlaciona sintoma e medicação.

### Tier 3: estratégico, esforço alto
- **Leitura de código de barras/QR** do medicamento e da pulseira do residente (reduz erro de administração, o "5 certos").
- **Multi-instituição (multi-tenant):** isolar dados por organização; pré-requisito para vender como SaaS.
- **Medicamentos controlados/psicotrópicos** com fluxo específico (dupla checagem, livro de controle digital).
- **Modo offline** no app do cuidador, com sincronização (muitas ILPI têm Wi-Fi ruim nos quartos).
- **Dashboard de indicadores clínicos/gerenciais** (adesão por turno e por cuidador, tendências, riscos) e integração com prontuário/ERP/HL7-FHIR.
- **Assistente IA:** resumo do dia, detecção de padrões de recusa; só depois de ter dados reais e consentimento.

## 6. Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Escopo do app Flutter indefinido | Retrabalho de semanas | Decidir na Fase 0 (seção 3.2). |
| Dados de saúde sem LGPD/auditoria | Bloqueio comercial e jurídico | Auditoria + cookie HttpOnly + backup na Fase 3. |
| Gerador de doses com bug (fuso, duplicidade, edição de prescrição) | Dose perdida/duplicada = risco clínico | Testes pesados no gerador; fuso `America/Sao_Paulo` explícito; idempotência. |
| Deploy continua falhando | Sem piloto | Fase 0/1 antes de qualquer feature nova. |
| Funcionalidades demais antes de validar | Atraso | Só Tier 1 após o piloto; priorizar pelo feedback real. |

## 7. Próximos passos imediatos

1. Você: colar o log do último deploy do Render (ou me autorizar a investigar de outra forma).
2. Você: decidir app = cuidador (Opção A) ou idoso (Opção B).
3. Eu: montar `ci.yml`, corrigir lint/audit e abrir a Fase 1.
4. Em seguida, especificar o módulo de doses (Fase 2) com `spec` e testes antes do código.
