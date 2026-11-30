# MediTrack: análise da plataforma web (`meditrack-dash`)

Data: 2026-11-29 · Escopo: só o dashboard web. Base: leitura de `src/` (rotas, componentes, `lib/api.ts`, configs de deploy).
Nada foi executado (build, lint, navegação no browser); tudo abaixo vem da leitura do código.

## 1. Stack e estrutura

React 19 + TanStack Start/Router + Tailwind 4 + shadcn/ui (Radix), `react-hook-form` + `zod`, `recharts`, `jspdf`.
Gerado inicialmente com Lovable (`@lovable.dev/vite-tanstack-config`, pacote chamado `tanstack_start_ts`). 18 rotas, ~4,2 mil linhas de telas.

## 2. Estado por tela

| Tela | Estado | O que falta |
|---|---|---|
| **Login** (`/`) | Funciona | "Esqueci minha senha", Privacidade/Termos/Suporte são links `#` mortos. Erro de 429 (rate limit) aparece como "E-mail ou senha inválidos". Texto fala "sua saúde", é copy de paciente, não de equipe. |
| **Painel** (`/dashboard`) | Funciona, só leitura | Saudação fixa **"Paula"**. Busca os dados uma vez (chamado "tempo real", mas não atualiza). Eventos e alertas não são clicáveis nem acionáveis. |
| **Residentes** | CRUD completo, com busca e paginação | Não há página de detalhe do residente. Veja o bug de dados na seção 3. |
| **Medicamentos** (prescrições) | CRUD completo (modal) | Visão só por prescrição; sem histórico de doses, sem agenda. |
| **Relatórios** | Gráficos + filtros (período, residente, medicamento) + PDF | Só PDF, sem CSV/Excel; nenhum filtro por turno ou profissional; não há drill-down até a dose. |
| **Equipe** | CRUD completo | Classificação por texto (`role.includes("enferm")`); sem vínculo com login. |
| **Administradores** | CRUD (SUPER_ADMIN no back) | Aparece no menu para todos os papéis. |
| **Configurações** | **Só aparência** | Mostra dados **fictícios** ("Casa de Repouso Bem Estar", CNPJ, endereço) que não vêm de lugar nenhum; "Salvar" não faz nada; "Conta e perfil" é placeholder. |
| **Cabeçalho** | Parcial | Busca global, `⌘K`, sino de notificações (com bolinha vermelha fixa) e ajuda são decorativos. |

## 3. Problemas encontrados (do mais grave ao menos)

1. **Edição de residente corrompe dados.** O formulário coleta data de nascimento, sexo, alergias, cuidador, contato de emergência e observações, mas o
   `resident-mapper.ts` envia só nome/quarto/condição/idade/status. Ao reabrir para editar, a data vira **1º de janeiro** do ano calculado, o sexo volta para
   **"Feminino"** e o resto fica vazio. O usuário digita alergias e contato de emergência e esses dados **somem em silêncio**. Para um sistema de saúde, é o pior item.
2. **Sem controle de acesso na interface.** Todos os papéis veem todo o menu e os botões de criar/excluir; a API responde 403 e a UI mostra erro genérico.
   `getMe()` já devolve `role`, mas nada o usa para esconder telas ou ações.
3. **Dados fictícios apresentados como reais** (Configurações) e nome fixo "Paula" no painel.
4. **Sem tratamento central de erro/sessão.** Cada função de `lib/api.ts` repete `fetch` + `throw new Error('Falha ...')`, descarta a mensagem do servidor
   e não trata 401/429 globalmente (só o `getMe` do shell desloga). Token expirado em outra tela gera erro solto.
5. **Token em `localStorage`** (alvo de XSS) e proteção de rota só no cliente: com SSR ligado, a página protegida renderiza antes do redirecionamento.
6. **React Query instalado e configurado, mas não usado.** Todas as telas usam `useState` + `useEffect`: sem cache, sem revalidação, sem `loading`/`error`
   padronizados, listas recarregadas na mão após cada ação.
7. **Tipagem fraca:** `data: any` em todas as mutações, tipos redeclarados por tela (`Resident`, `Prescription`...), sem contrato compartilhado com a API.
8. **Paginação e busca só no cliente** sobre a lista inteira (`usePaginatedSearch`). Funciona com 8 residentes, degrada com centenas.
9. **Acessibilidade:** botões só com ícone sem `aria-label` (sino, ajuda, menu), ícones dependem de fonte do Google (sem internet viram texto), sem verificação de contraste/teclado.
10. **Nenhum teste** (unitário, componente ou e2e) e nenhuma etapa de CI.
11. **Deploy:** três alvos ao mesmo tempo (Cloudflare Worker, Vercel, Docker com `vite dev`); `API_URL` do Worker é placeholder.

## 4. O que podemos implementar

### A. Correções e fundação (antes de qualquer feature)
- Corrigir o modelo de residente: persistir `birthDate`, `gender`, `allergies`, `responsible/caregiver`, contato de emergência, observações (migration + DTO + mapper). Remove o bug nº 1.
- Camada de API única: cliente com tratamento de 401 (logout e redirect), 429 (mensagem com tempo de espera), leitura da mensagem do servidor; tipos gerados do OpenAPI da API.
- Migrar as telas para **TanStack Query** (`useQuery`/`useMutation`, invalidação, estados de loading e erro padronizados, `staleTime` combinado com o cache do Redis).
- Contexto de usuário (`useMe`) usado por shell e telas: nome real na saudação, menu e botões por papel (`can('resident:write')`).
- Remover ou ligar o que é decorativo (busca, sino, ajuda, ⌘K) e os dados fictícios de Configurações.
- Sessão: cookie `HttpOnly` via proxy `/api` e guard de rota no servidor.
- Paginação, ordenação e busca **no servidor** (`?page=&q=&sort=`).
- Testes: Vitest + Testing Library nos formulários e mapper; Playwright num fluxo feliz (login → cadastrar residente → prescrever); CI.

### B. Funcionalidades do MVP (dependem do módulo de doses na API)
1. **Agenda/Plantão do dia:** lista de doses por horário e por residente, com ações **Confirmar / Pular (com motivo) / Recusar / Reagendar**,
   atualização automática (polling ou SSE) e destaque de atrasadas. É a tela mais importante do produto.
2. **Perfil do residente (página de detalhe):** dados cadastrais, alergias em destaque, prescrições ativas, linha do tempo de doses, adesão individual, contatos, ocorrências, botão "imprimir folha".
3. **Painel acionável:** alertas clicáveis levam à dose; "residentes em atraso" abre a lista filtrada; atualização periódica de verdade.
4. **Prescrição melhorada:** validação de horários vs frequência, detecção de duplicidade e alerta de alergia, histórico de alterações, renovação/encerramento rápido.
5. **Configurações reais:** dados da instituição (persistidos), logo, fuso, tolerância de atraso, turnos, troca de senha e perfil, preferências de notificação.
6. **Gestão de acessos:** vincular profissional ↔ usuário, criar perfil de cuidador, convite por e-mail, redefinir senha ("Esqueci minha senha" funcional).

### C. Extras de valor para a plataforma web
**Alto valor, esforço baixo/médio**
- **Importar residentes/prescrições por CSV/Excel** com pré-visualização e relatório de erros (maior barreira de adoção).
- **Folha de medicação / MAR imprimível** por residente e por plantão; PDF com identidade da instituição (logo, CNPJ, responsável técnico).
- **Exportar CSV/Excel** nos relatórios e listas; relatórios por turno, profissional, medicamento, período livre.
- **Busca global** (`⌘K`) com `cmdk` (já instalado): residente, medicamento, profissional, ação rápida.
- **Passagem de plantão:** resumo do turno (pendências, recusas, ocorrências) com campo de observação e confirmação de quem recebe.
- **Log de auditoria** visível ao admin: quem alterou o quê e quando; exportável.
- **Modo escuro**, atalhos de teclado e impressão amigável.

**Médio**
- **Central de notificações** (o sino passa a funcionar): atraso, recusa repetida, prescrição vencendo, estoque baixo; preferências por usuário; envio por e-mail/WhatsApp.
- **Estoque e validade de medicamentos** com alerta de reposição e baixa automática por dose.
- **Calendário** (semana/mês) de prescrições, vencimentos e eventos.
- **Ocorrências e sinais vitais** por residente (queda, glicemia, pressão) ligados à linha do tempo.
- **Dashboard gerencial:** adesão por turno/cuidador/ala, tendências, ranking de risco, comparação entre períodos.
- **Portal da família** (link somente leitura com resumo e ocorrências).

**Estratégico**
- Multi-instituição (tenant), com seletor de unidade e papéis por unidade.
- Leitura de QR/código de barras do medicamento e da pulseira.
- Modo **PWA/offline** para o plantão no celular (alternativa mais rápida ao app nativo).
- Integrações (prontuário/ERP, HL7-FHIR, agenda) e assistente de IA para resumo e padrões.

## 5. Plano sugerido (só web)

| Etapa | Conteúdo | Estimativa |
|---|---|---|
| **W0 Hardening** | Bug do residente + migration, cliente de API central, 401/429, papéis na UI, remover dados fictícios, saudação real | 3 a 4 dias |
| **W1 Fundação** | TanStack Query, tipos da API, paginação no servidor, testes (Vitest + Playwright), CI, um único alvo de deploy | 4 a 5 dias |
| **W2 Núcleo** | Agenda/Plantão + perfil do residente + painel acionável (depende do módulo de doses na API) | 1,5 a 2 semanas |
| **W3 Fechamento** | Configurações reais, gestão de acessos, "esqueci a senha", notificações no sino, ⌘K, exportação CSV/MAR | 1 semana |
| **W4 Extras** | Importação CSV, auditoria, estoque, calendário, dashboard gerencial, portal da família | por prioridade do cliente |

**Ordem de ataque recomendada:** W0 primeiro, porque o bug de perda de dados e a falta de controle de papéis são riscos de produto já hoje, e não dependem de nenhuma decisão de negócio.

## 6. Decisões necessárias
1. **Deploy do front:** Cloudflare (recomendado, já tem o Worker com proxy `/api`) ou Vercel.
2. **Quem usa a web:** só gestão/enfermagem, ou também o cuidador no celular (nesse caso a Agenda vira PWA responsivo e muda a prioridade)?
3. **Campos do residente:** confirmar a lista clínica mínima (alergias, responsável, contato de emergência, convênio, restrições alimentares).

## 7. Status de implementação (2026-11-29)

W0 e W1 foram implementados e verificados (lint, `tsc`, 26 testes Vitest, build; API: 33 testes unitários + 8 e2e com PostgreSQL;
smoke no navegador contra a API em Docker). Fora do escopo, ainda pendentes: Playwright, cookie `HttpOnly`, tipos gerados de OpenAPI
(os tipos em `src/lib/types.ts` são mantidos à mão), paginação da lista de administradores (lista curta), e a senha padrão
`changeme123` ao criar administrador (`admins.new.tsx`), que precisa de um fluxo de convite/redefinição.
O Redis foi removido da API (revogação de token em Postgres; bloqueio de login e rate limit em memória).

### W2 (doses) — implementado em 2026-11-29

API: geração automática de doses a partir das prescrições, registro (confirmar / não administrar com motivo / desfazer), quem administrou,
status do residente calculado, painel e alertas cientes de atraso. Web: Agenda do dia (`/plantao`), perfil do residente (`/residentes/$id`),
painel e alertas clicáveis. Fechamento automático de doses antigas: implementado (12 h, configurável por `AUTO_CLOSE_AFTER_HOURS`). Trilha de auditoria: implementada (tabela `AuditLog` imutável, `GET /audit`,
tela `/auditoria`; registra residentes, prescrições, equipe, administradores, doses incluindo o estado anterior ao "Desfazer", login com
falhas, logout e troca de senha; sem senhas nem valores clínicos). Exportação CSV da trilha: implementada (respeita filtros, até 10.000 linhas, a exportação também é auditada). Pendentes: política de retenção, auditar leituras
de dados de residentes (acesso), tolerância configurável por instituição,
login por cuidador com PIN/QR, e doses "se necessário" (uso avulso).
