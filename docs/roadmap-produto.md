# Roadmap de produto: melhorias que dependem de alinhamento de negócio

Documento de discussão. Nada aqui está decidido nem implementado. Cada item precisa de validação com o cliente antes de virar tarefa.

## Ponto de partida (estado atual do código)

- O MediTrack é um sistema de controle de medicação para **ILPI** (instituição de longa permanência para idosos), usado pela equipe via painel web.
- Existem a API (NestJS + Postgres + Redis) e o painel (`meditrack-dash`). **Não existe app para cuidador nem para idoso.**
- **Não há como registrar uma dose.** A API não tem endpoint para criar, confirmar ou pular um `DoseEvent`. Hoje só o `seed.ts` cria doses, então os relatórios de adesão refletem dados de exemplo.
- `Prescription.times` (horários) nunca é convertido em `DoseEvent` agendado.
- Não há agendador, fila, push, WhatsApp nem SMS. O sistema não age sozinho.
- O modelo de dados não cobre: alergias, interações, estoque, responsável/família, quem administrou a dose, motivo de recusa, sinais vitais.

Sem mudar nada, o produto equivale a uma planilha com login e gráficos. O valor está em registrar a administração com responsabilidade e agir sozinho quando algo foge do esperado.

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
- Gerar `DoseEvent` a partir de `Prescription.times` e do período ativo.
- Endpoints para confirmar, pular (com motivo) e registrar atraso.
- Gravar quem administrou e quando.
- **Depende de:** perguntas 2 e 3 (quem registra e como).

### 2. App do cuidador (PWA ou mobile)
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
