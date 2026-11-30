# Roadmap de produto: melhorias que dependem de alinhamento de negócio

Documento de discussão. As decisões de produto abaixo seguem em aberto; cada item precisa de validação com o cliente antes de virar tarefa. O item 1 e parte do item 6 já foram entregues (ver "Status" em cada item).

## Ponto de partida (estado atual do código)

- O MediTrack é um sistema de controle de medicação para **ILPI** (instituição de longa permanência para idosos), usado pela equipe via painel web.
- Existem a API (NestJS + Postgres) e o painel (`meditrack-dash`). **Não existe app para cuidador nem para idoso.**
- **Registro de dose existe.** O agendador gera os `DoseEvent` a partir de `Prescription.times` a cada 5 minutos. A equipe confirma, pula (com motivo) e desfaz o registro pelo painel, e o sistema grava quem administrou e quando. Dose sem registro vira atrasada após 30 minutos e é fechada automaticamente como "sem registro" após 12 horas.
- **Existe trilha de auditoria** append-only (quem fez o quê e quando, inclusive tentativas de login que falharam), consultável em `/auditoria` e exportável em CSV, restrita a administrador.
- O modelo de dados já cobre alergias, contato de emergência, quem administrou e motivo de omissão. **Ainda não cobre:** interações medicamentosas, estoque, responsável/família e sinais vitais.
- Não há fila, push, WhatsApp nem SMS. O agendador só gera e fecha doses; **nenhum alerta ativo é enviado**.
- O Redis foi removido da stack (revogação de token no Postgres; bloqueio de login e limite de requisições em memória).

O produto deixou de ser uma planilha com login: já registra a administração com responsabilidade e rastreabilidade. O que falta é agir sozinho quando algo foge do esperado (alertas) e levar o registro para onde a ronda acontece (app do cuidador).

## Hipótese central a validar

Numa ILPI, quem administra o medicamento costuma ser o **cuidador ou técnico de enfermagem**, não o idoso (muitos têm demência ou dependência). Um app em que o idoso marca a dose e recebe o alarme atende só os residentes autônomos. A hipótese é que o app do **cuidador** gera mais valor que o do idoso.

## Perguntas de negócio em aberto

| # | Pergunta | O que muda na resposta |
|---|----------|------------------------|
| 1 | Quantos residentes se medicam sozinhos? | Define se o modo do idoso vale o investimento |
| 2 | Como o registro é feito hoje (papel, planilha, outro sistema)? | Define o que o produto substitui e o esforço de migração |
| 3 | Quem faz a ronda: técnico de enfermagem, enfermeiro RT ou cuidador sem formação? | Define o nível de simplicidade e as permissões da tela |
| 4 | O cliente quer vender o produto às famílias, ou reduzir risco e auditoria interna? | Define a prioridade do portal da família |
| 5 | A equipe tem celular próprio no plantão ou o dispositivo é compartilhado? | Define se o app é PWA, nativo ou um tablet fixo |
| 6 | Há conectividade confiável nas áreas de ronda? | Define a necessidade de funcionamento offline |
| 7 | Quais exigências de fiscalização (vigilância sanitária, RDC da ANVISA) o cliente enfrenta hoje? | Define o formato do livro de registro exportável |
| 8 | Quem aprova mudanças de prescrição e interação medicamentosa? | Define o fluxo e a responsabilidade dos alertas de segurança |

## Itens, em ordem sugerida

### 1. Registro de dose e geração automática (pré-requisito de tudo)
- **Status: entregue** (painel web). Falta apenas ajustar a tolerância de atraso por instituição, hoje fixa em 30 minutos, e tratar doses "se necessário".
- Gerar `DoseEvent` a partir de `Prescription.times` e do período ativo.
- Endpoints para confirmar, pular (com motivo), desfazer e marcar atraso.
- Gravar quem administrou e quando.
- **Depende de:** perguntas 2 e 3 (quem registra e como).

### 2. App do cuidador (PWA ou mobile)
- **Status: não iniciado.** A API de doses já atende o app; hoje a ronda só é registrada pelo painel web.
- Ronda do turno agrupada por horário e residente.
- Confirmação em um toque, com motivo obrigatório em recusa ou omissão.
- **Depende de:** perguntas 3, 5 e 6.

### 3. Alertas ativos com escalonamento
- Dose atrasada gera aviso ao responsável técnico, e sobe de nível se não houver confirmação.
- Recusas repetidas viram alerta, não só linha de relatório.
- Exige agendador e canal de envio (push, WhatsApp ou SMS).
- **Depende de:** perguntas 3 e 5 (para quem e por qual canal).

### 4. Segurança do medicamento
- Checagem de alergia e interação ao prescrever.
- Aviso de dose duplicada.
- Conferência no momento da dose (residente, remédio, dose), com QR opcional.
- **Depende de:** pergunta 8 e de definir a fonte de dados de interações (base licenciada ou própria).

### 5. Estoque e reposição
- Estoque por medicamento, com consumo calculado a partir da posologia.
- Alerta de que o remédio acaba em N dias.
- **Depende de:** como o cliente compra e controla estoque hoje.

### 6. Exportação para auditoria
- **Status: parcial.** A trilha de auditoria já exporta CSV (até 10.000 linhas, com a própria exportação auditada). O livro de registro por residente em PDF ainda não existe.
- Livro de registro de medicação por período e residente, em PDF (já existe `meditrack-dash/src/lib/pdf.ts`).
- **Depende de:** pergunta 7.

### 7. Portal da família
- Visualização, pelo responsável, do que foi administrado e quando, com permissão por residente.
- Exige modelo de responsável/contato e LGPD (dados de saúde são sensíveis).
- **Depende de:** pergunta 4 e de validação jurídica.

### 8. Modo do idoso (residentes autônomos)
- Interface mínima com botão grande, foto do comprimido e alarme sonoro.
- **Depende de:** pergunta 1. Só se justifica se houver número relevante de autônomos.

### 9. Check-in de sinais e sintomas
- Registro de pressão, glicemia, queixas. Cruzamento com a adesão para detectar piora.
- **Depende de:** validação clínica com o responsável técnico do cliente.

## Como provar valor ao cliente

Com um cliente só, o produto precisa mostrar o retorno sozinho:

- Painel mensal com adesão antes e depois, número de alertas que viraram intervenção e reposições antecipadas.
- Indicador ligado ao interesse do cliente (menos erro de medicação, menos não conformidade na fiscalização, menos reclamação de família).

## Riscos e restrições transversais

- **LGPD:** dados de saúde são dados sensíveis. Qualquer acesso novo (família, app) exige base legal, consentimento e controle de acesso por residente.
- **Responsabilidade clínica:** alertas de interação e dose não substituem o julgamento profissional. O texto e a responsabilidade precisam estar claros.
- **Confiabilidade do alarme:** se o alerta falhar, o produto perde o sentido. Exige monitoramento da fila e do envio desde o primeiro dia.
- **Dependência de conectividade:** definir o comportamento offline antes de desenhar o app do cuidador.
