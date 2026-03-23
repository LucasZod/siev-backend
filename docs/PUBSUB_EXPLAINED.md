# Pub/Sub - Como Funciona (Explicação Completa)

## 🎯 O que é Pub/Sub?

**Pub/Sub** (Publisher/Subscriber) é um padrão de mensageria assíncrona onde:

- **Publishers** (publicadores) enviam mensagens para **Topics** (tópicos)
- **Subscribers** (assinantes) recebem mensagens dos topics que assinaram
- Publishers e Subscribers **não se conhecem** (desacoplamento total)

É como um sistema de **rádio**:
- 📻 Rádio transmite (Publisher)
- 📡 Frequência/Canal (Topic)
- 🎧 Ouvintes sintonizam (Subscribers)

---

## 🏗️ Arquitetura Básica

```
┌─────────────┐
│  Publisher  │ ────┐
└─────────────┘     │
                    │  publish()
┌─────────────┐     │
│  Publisher  │ ────┤
└─────────────┘     │
                    ▼
              ┌───────────┐
              │   Topic   │
              │ "orders"  │
              └─────┬─────┘
                    │
        ┌───────────┼───────────┐
        │           │           │
        ▼           ▼           ▼
    ┌────────┐  ┌────────┐  ┌────────┐
    │  Sub1  │  │  Sub2  │  │  Sub3  │
    └────┬───┘  └────┬───┘  └────┬───┘
         │           │           │
         ▼           ▼           ▼
    ┌────────┐  ┌────────┐  ┌────────┐
    │Consumer│  │Consumer│  │Consumer│
    │   A    │  │   B    │  │   C    │
    └────────┘  └────────┘  └────────┘
```

**Características:**
- ✅ Publisher não sabe quem vai receber a mensagem
- ✅ Consumer não sabe quem enviou a mensagem
- ✅ Mensagens persistem no topic até serem consumidas
- ✅ Múltiplos consumers podem receber a mesma mensagem
- ✅ Se consumer está offline, recebe depois quando voltar

---

## 🔄 Conceitos Principais

### 1. **Topic** (Tópico)

É um **canal de comunicação** identificado por nome.

```typescript
// Criar um topic
const topic = pubsub.topic('siev.orders')
```

**Analogia**: Canal de TV (ESPN, CNN, etc)

**No SIEV:**
- `siev.orders` - Eventos de ordens
- `siev.audit` - TODOS os eventos (para auditoria)

---

### 2. **Message** (Mensagem)

É o **dado** que trafega pelo topic.

```typescript
const message = {
  data: Buffer.from(JSON.stringify({
    eventId: "evt-123",
    type: "ORDER_CREATED",
    data: { orderId: "550e8400...", ... }
  })),
  attributes: {
    eventType: "ORDER_CREATED",
    correlationId: "REQ-001"
  }
}
```

**Componentes:**
- `data`: Payload principal (bytes)
- `attributes`: Metadados (key-value)
- `messageId`: ID único gerado pelo Pub/Sub
- `publishTime`: Timestamp de publicação

---

### 3. **Subscription** (Assinatura)

É uma **fila individual** ligada a um topic.

```typescript
// Criar subscription
const subscription = topic.subscription('audit-consumer')
```

**Analogia**: Gravador de TV que registra um canal específico

**Características:**
- Cada subscription mantém **sua própria fila**
- Mensagens ficam na fila até serem **ACK** (acknowledged)
- Se não der ACK, mensagem é **reentregue**

---

### 4. **Consumer** (Consumidor)

É o **código** que processa mensagens de uma subscription.

```typescript
subscription.on('message', (message) => {
  console.log('Recebi:', message.data.toString())
  message.ack()  // Confirma processamento
})
```

---

## 📊 Fluxo Completo no SIEV

### Passo 1: Criar Ordem (HTTP Request)

```http
POST /orders
Idempotency-Key: REQ-001

{ "type": "NEW", "chassisNumber": "ABC123", ... }
```

### Passo 2: Salvar no Banco (Transação Atômica)

```sql
BEGIN TRANSACTION;

INSERT INTO orders (...) VALUES (...);

INSERT INTO outbox_events (
  event_id,
  event_type,
  payload,
  status
) VALUES (
  'evt-550e8400',
  'ORDER_CREATED',
  '{"eventId":"evt-550e8400", "type":"ORDER_CREATED", ...}',
  'PENDING'
);

COMMIT;
```

### Passo 3: OutboxRelayWorker Publica (Background - a cada 5s)

```typescript
// src/shared/outbox/outbox-relay.worker.ts

// 1. Busca eventos PENDING
const events = await prisma.outboxEvent.findMany({
  where: { status: 'PENDING' }
})

// 2. Para cada evento
for (const event of events) {
  const payload = event.payload

  // 3. Publica no topic específico
  await pubsub.publish('siev.orders', payload)

  // 4. Publica TAMBÉM no topic de audit
  await pubsub.publish('siev.audit', payload)

  // 5. Marca como SENT
  await prisma.outboxEvent.update({
    where: { id: event.id },
    data: { status: 'SENT', sentAt: new Date() }
  })
}
```

**Pub/Sub internamente:**

```
Topic: siev.audit
├── Message ID: msg-abc123
├── Publish Time: 2024-12-01T10:30:05Z
├── Data (bytes): {"eventId":"evt-550e8400","type":"ORDER_CREATED",...}
└── Attributes:
    ├── eventId: evt-550e8400
    ├── eventType: ORDER_CREATED
    ├── correlationId: REQ-001
    └── version: 1
```

### Passo 4: AuditConsumer Recebe (Subscriber)

```typescript
// src/shared/audit/audit.consumer.ts

// 1. Subscription está "ouvindo"
subscription.on('message', async (message) => {

  // 2. Parse da mensagem
  const event = JSON.parse(message.data.toString())
  // event = {
  //   eventId: "evt-550e8400",
  //   type: "ORDER_CREATED",
  //   data: { orderId: "...", ... }
  // }

  // 3. Verifica se já processou (idempotência)
  const existing = await prisma.auditLedger.findUnique({
    where: { eventId: event.eventId }
  })

  if (existing) {
    message.ack()  // Já processado, confirma e ignora
    return
  }

  // 4. Processa (grava no blockchain)
  await auditLedger.append(event)

  // 5. CONFIRMA processamento
  message.ack()
  // ↑ CRÍTICO: Se não der ACK, Pub/Sub reenvia!
})
```

### Passo 5: Garantias de Entrega

**Se consumer der ACK:**
```typescript
message.ack()
// ✅ Mensagem removida da fila
// ✅ Não será reentregue
```

**Se consumer der NACK:**
```typescript
message.nack()
// ❌ Mensagem volta para a fila
// 🔄 Será reentregue para outro consumer ou mesmo consumer
```

**Se consumer crashar antes de ACK:**
```
// Pub/Sub aguarda "ack deadline" (60s default)
// Se não receber ACK:
// 🔄 Reenvia mensagem automaticamente
```

---

## 🔍 Exemplo Prático Passo-a-Passo

### Cenário: 3 Consumers Assinando Mesmo Topic

```typescript
// Topic: siev.orders
const topic = pubsub.topic('siev.orders')

// Subscription 1: Allocator
const allocatorSub = topic.subscription('allocator-sub')
allocatorSub.on('message', (msg) => {
  console.log('[Allocator] Recebi:', msg.data.toString())
  // Faz alocação da ordem para estampador
  msg.ack()
})

// Subscription 2: Notification
const notificationSub = topic.subscription('notification-sub')
notificationSub.on('message', (msg) => {
  console.log('[Notification] Recebi:', msg.data.toString())
  // Envia email/SMS para o cliente
  msg.ack()
})

// Subscription 3: Analytics
const analyticsSub = topic.subscription('analytics-sub')
analyticsSub.on('message', (msg) => {
  console.log('[Analytics] Recebi:', msg.data.toString())
  // Atualiza métricas de dashboard
  msg.ack()
})
```

**Quando publicar:**
```typescript
await topic.publish('siev.orders', {
  eventId: 'evt-123',
  type: 'ORDER_CREATED',
  data: { orderId: '550e8400', ... }
})
```

**Todos os 3 consumers recebem a MESMA mensagem:**
```
[Allocator]    Recebi: {"eventId":"evt-123",...}
[Notification] Recebi: {"eventId":"evt-123",...}
[Analytics]    Recebi: {"eventId":"evt-123",...}
```

**Importante**: Cada subscription tem sua própria cópia da mensagem!

---

## 🆚 Diferença: Emulador vs GCP Real

### Emulador (Dev/Test)

**Como funciona:**
```bash
# Docker container rodando emulador
docker run gcr.io/google.com/cloudsdktool/google-cloud-cli:emulators \
  gcloud beta emulators pubsub start --host-port=0.0.0.0:8085
```

**Características:**
- ✅ Roda **localmente** (localhost:8085)
- ✅ Não precisa de conta GCP
- ✅ Não precisa de credenciais
- ✅ **Gratuito**
- ✅ API **idêntica** ao GCP real
- ⚠️ Mensagens em **memória** (perdidas se container reiniciar)
- ⚠️ Sem dashboard/UI

**Configuração (.env):**
```bash
PUBSUB_EMULATOR_HOST="localhost:8085"
PUBSUB_PROJECT_ID="local-siev"  # Qualquer nome
```

**Como a biblioteca detecta:**
```typescript
// @google-cloud/pubsub automaticamente detecta
const pubsub = new PubSub({ projectId: process.env.PUBSUB_PROJECT_ID })

// Se PUBSUB_EMULATOR_HOST existe:
//   → Conecta em localhost:8085
// Se não existe:
//   → Conecta no GCP real (requer credenciais)
```

---

### GCP Real (Produção)

**Como funciona:**
- ☁️ Serviço gerenciado pela Google
- 🌍 Distribuído globalmente
- 💾 Mensagens persistidas em disco (durável)
- 📊 Dashboard completo no Cloud Console
- 💰 Pago (ver pricing)

**Configuração (.env):**
```bash
# Remover ou comentar:
# PUBSUB_EMULATOR_HOST="localhost:8085"

PUBSUB_PROJECT_ID="seu-projeto-gcp"
GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account.json"
```

**Credenciais:**
```json
// service-account.json
{
  "type": "service_account",
  "project_id": "seu-projeto-gcp",
  "private_key_id": "...",
  "private_key": "...",
  "client_email": "pubsub@seu-projeto.iam.gserviceaccount.com",
  ...
}
```

---

## 🔧 Como Testar o Pub/Sub Localmente

### 1. Subir Emulador

```bash
docker-compose up -d pubsub
```

**Verificar logs:**
```bash
docker logs siev-pubsub

# Deve mostrar:
# [pubsub] Server started, listening on 8085
```

### 2. Verificar Conexão no Código

```typescript
// src/shared/pubsub/pubsub.service.ts

async onModuleInit() {
  // Logs vão mostrar:
  this.logger.log(`PubSub: Using emulator at localhost:8085`)
  this.logger.log(`PubSub: Topic siev.orders ready`)
  this.logger.log(`PubSub: Topic siev.audit ready`)
}
```

### 3. Publicar Mensagem de Teste

```bash
# Criar ordem (vai gerar evento)
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: TEST-$(date +%s)" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWZZZ377VT999999",
    "ownerName": "Test Pub/Sub",
    "ownerDocument": "12345678900"
  }'
```

**Aguardar 5-10 segundos...**

### 4. Verificar Logs

```bash
# Logs da aplicação NestJS
docker logs siev-backend -f

# Você verá:
[OutboxRelayWorker] OutboxRelay: Processing 1 events
[PubSubService] PubSub: Published event evt-... to siev.orders (messageId: 1)
[PubSubService] PubSub: Published event evt-... to siev.audit (messageId: 2)
[OutboxRelayWorker] OutboxRelay: Event evt-... sent successfully
[AuditConsumer] AuditConsumer: Processing event evt-... (ORDER_CREATED)
[AuditLedgerService] Audit: Appended block 3 (eventId: evt-...)
```

### 5. Verificar Blockchain

```bash
curl http://localhost:3000/audit/trail/{orderId}
```

**Response:**
```json
{
  "aggregateId": "550e8400-...",
  "totalEvents": 1,
  "events": [
    {
      "eventId": "evt-550e8400-...",
      "eventType": "ORDER_CREATED",
      "blockNumber": "3",
      "eventHash": "a3f5d8c9...",
      "previousHash": "b4e6c7a8...",
      "blockHash": "c5d7b8f9...",
      "occurredAt": "2024-12-01T10:30:00.000Z"
    }
  ]
}
```

✅ **Se você viu isso, o Pub/Sub está funcionando!**

---

## 🎭 Simulando Cenários

### Cenário 1: Consumer Offline

```bash
# 1. Parar a aplicação (consumer para de ouvir)
docker-compose stop backend

# 2. Criar 5 ordens via API externa (ou usar seed)
# Eventos serão publicados mas não consumidos

# 3. Verificar mensagens pendentes
# (No emulador: mensagens ficam em memória)
# (No GCP real: mensagens persistem até 7 dias)

# 4. Subir aplicação novamente
docker-compose start backend

# 5. Consumer vai processar TODAS as mensagens pendentes
# (backlog processing)
```

### Cenário 2: Consumer Lento

```typescript
// Simular processamento lento
subscription.on('message', async (message) => {
  await sleep(30000)  // 30 segundos
  message.ack()
})

// Pub/Sub vai:
// 1. Enviar mensagem
// 2. Aguardar 60s (ack deadline)
// 3. Se não receber ACK, reenvia para outro consumer
```

### Cenário 3: Consumer com Erro

```typescript
subscription.on('message', async (message) => {
  try {
    await processEvent(message)
    message.ack()  // ✅ Sucesso
  } catch (error) {
    console.error('Erro:', error)
    message.nack()  // ❌ Erro, reenvia
  }
})
```

---

## 📈 Métricas e Monitoramento

### No Emulador (Dev)

⚠️ Emulador não tem métricas. Use logs:

```typescript
this.logger.debug(`PubSub: Published event ${event.eventId}`)
this.logger.debug(`AuditConsumer: Processing event ${event.eventId}`)
```

### No GCP Real (Prod)

📊 Dashboard completo no Cloud Console:

```
Topic Metrics:
├── Messages published/sec
├── Message size (bytes)
├── Publish latency
└── Oldest unacked message age

Subscription Metrics:
├── Unacked messages (backlog)
├── Ack/Nack ratio
├── Pull latency
└── Delivery rate
```

---

## 🔐 Garantias do Pub/Sub

### At-Least-Once Delivery

✅ **Garantido**: Mensagem será entregue pelo menos 1 vez
⚠️ **Pode duplicar**: Em casos raros, mesma mensagem entregue 2+ vezes

**Solução**: Idempotência no consumer

```typescript
// Verificar se já processou
const existing = await db.findUnique({ where: { eventId } })
if (existing) {
  message.ack()  // Já processado, só confirma
  return
}
```

### Ordering (Ordenação)

⚠️ **Não garantido por padrão**: Mensagens podem chegar fora de ordem

**Solução**: Usar `orderingKey` (GCP Real only)

```typescript
await topic.publish({
  data: Buffer.from(JSON.stringify(event)),
  orderingKey: event.aggregateId  // Mensagens do mesmo aggregateId em ordem
})
```

### Durability (Durabilidade)

**Emulador**: Mensagens em memória (perdidas se reiniciar)
**GCP Real**: Mensagens persistidas em disco replicado

---

## 🎯 Quando Usar Pub/Sub?

### ✅ Use Pub/Sub quando:

- Precisa **desacoplar** sistemas
- Tem **múltiplos consumers** para o mesmo evento
- Precisa de **entrega garantida** (at-least-once)
- Consumer pode estar **offline temporariamente**
- Precisa de **escala horizontal** (adicionar consumers)

### ❌ NÃO use Pub/Sub quando:

- Precisa de resposta **síncrona** (use HTTP)
- Precisa de **ordenação estrita** (use fila FIFO como RabbitMQ)
- Mensagens são **grandes** (> 10MB, use Cloud Storage)
- Precisa de **transação distribuída** (use Saga Pattern)

---

## 📚 Resumo

```
Pub/Sub = Sistema de Mensageria Assíncrona

Publisher   → Publica mensagem no Topic
Topic       → Canal de comunicação (broadcast)
Subscription → Fila individual ligada ao Topic
Consumer    → Código que processa mensagens

Fluxo SIEV:
  HTTP Request
    ↓
  Order Created (Postgres)
    ↓
  OutboxEvent Created (Postgres)
    ↓
  OutboxRelayWorker Publishes (5s depois)
    ↓
  Pub/Sub Topic (siev.audit)
    ↓
  AuditConsumer Receives
    ↓
  Blockchain Appended

Garantias:
✅ At-least-once delivery
✅ Desacoplamento total
✅ Escala horizontal
⚠️ Pode duplicar (requer idempotência)
⚠️ Pode desordenar (requer orderingKey)
```

---

**Pronto! Agora você entende como o Pub/Sub funciona de ponta a ponta! 🚀**
