# SIEV Backend - Implementação Completa da Arquitetura

## ✅ Implementação Concluída

### Fase 1: Idempotência + Outbox Pattern

**Redis-based Idempotency Service** (`src/shared/idempotency/`)
- ✅ `IdempotencyService` com lock IN_PROGRESS (10min) e cache COMPLETED (1h)
- ✅ Hash canônico de requisições (SHA-256)
- ✅ Suporte a múltiplos escopos: CREATE_ORDER, CREATE_PAYMENT, PAYMENT_WEBHOOK
- ✅ Validação de payload (rejeita reuso de key com payload diferente)

**Outbox Pattern** (`prisma/schema.prisma` + `src/shared/outbox/`)
- ✅ Tabela `OutboxEvent` com status (PENDING, SENT, FAILED)
- ✅ `OutboxRelayWorker` para publicação assíncrona
- ✅ Polling configurável (5s default)
- ✅ Retry com backoff (max 5 tentativas)
- ✅ Transação atômica: Order + OutboxEvent

### Fase 2: Pub/Sub + Event Publishing

**GCP Pub/Sub Integration** (`src/shared/pubsub/`)
- ✅ `PubSubService` com auto-criação de topics
- ✅ Event envelope padronizado (eventId, type, occurredAt, correlationId, version, data)
- ✅ Suporte a Pub/Sub Emulator (dev) e GCP (prod)
- ✅ Topics: `siev.orders`, `siev.audit`
- ✅ Publicação dupla: topic específico + audit (ALL events)

**Environment Configuration**
- ✅ `PUBSUB_PROJECT_ID=local-siev`
- ✅ `PUBSUB_EMULATOR_HOST=localhost:8085`
- ✅ Docker Compose com emulator

### Fase 3: Audit Blockchain Ledger

**Blockchain Private com SHA-256** (`src/shared/audit/`)
- ✅ Tabela `AuditLedger` com chain (eventHash, previousHash, blockHash)
- ✅ `AuditLedgerService` com verificação de integridade
- ✅ `AuditConsumer` universal (consome TODOS os eventos)
- ✅ Idempotência de consumer (eventId único)
- ✅ Tabela `AuditCheckpoint` para root hashes diários

**Audit API Endpoints** (`src/shared/audit/audit.controller.ts`)
- ✅ `GET /audit/verify/:eventId` - Verifica integridade de evento
- ✅ `GET /audit/trail/:aggregateId` - Trail completo de um agregado
- ✅ `GET /audit/verify-chain?start=1&end=100` - Verifica integridade da cadeia
- ✅ `GET /audit/status` - Status do consumer

### Fase 4: Integração Completa

**CreateOrderUseCase** (`src/orders/application/use-cases/create-order.use-case.ts`)
- ✅ Layer 1: Redis fast-path (lock + cache)
- ✅ Layer 2: Postgres fallback (externalRequestId, dedupKey)
- ✅ Layer 3: Atomic transaction (Order + OutboxEvent)
- ✅ Layer 4: Response caching

**Módulos NestJS**
- ✅ `IdempotencyModule`
- ✅ `PubSubModule`
- ✅ `OutboxModule` (com OutboxRelayWorker)
- ✅ `AuditModule` (com AuditConsumer)
- ✅ Integração completa em `AppModule`

## 🔄 Fluxo Completo

```
1. HTTP Request com Idempotency-Key
   ↓
2. IdempotencyService.begin() → Redis SET NX (lock)
   ↓
3. Prisma Transaction:
   - Create Order
   - Create OutboxEvent (PENDING)
   ↓
4. IdempotencyService.complete() → Redis cache (1h)
   ↓
5. HTTP Response
   ↓
6. OutboxRelayWorker (background):
   - Poll OutboxEvent (PENDING)
   - Publish to siev.orders
   - Publish to siev.audit
   - Mark as SENT
   ↓
7. AuditConsumer (Pub/Sub subscriber):
   - Receive event from siev.audit
   - Check idempotency (eventId)
   - Calculate hashes (eventHash, blockHash)
   - Append to AuditLedger
   ↓
8. Blockchain verified via GET /audit/verify/:eventId
```

## 📊 Banco de Dados

### Novas Tabelas

**outbox_events**
```sql
- id: UUID
- eventId: VARCHAR(255) UNIQUE
- eventType: VARCHAR(100)
- aggregateId: VARCHAR(255)
- aggregateType: VARCHAR(100)
- payload: JSON (event envelope)
- status: ENUM (PENDING, SENT, FAILED)
- createdAt, sentAt
- retries: INT
- lastError: TEXT
```

**audit_ledger**
```sql
- id: UUID
- eventId: VARCHAR(255) UNIQUE
- eventType: VARCHAR(100)
- aggregateId: VARCHAR(255)
- aggregateType: VARCHAR(100)
- eventData: JSON
- eventHash: VARCHAR(64) -- SHA-256(eventData)
- previousHash: VARCHAR(64) -- blockHash do bloco anterior
- blockHash: VARCHAR(64) -- SHA-256(eventHash + previousHash)
- blockNumber: BIGINT
- occurredAt, recordedAt
```

**audit_checkpoints**
```sql
- id: UUID
- checkpointDate: DATE UNIQUE
- startBlockNumber: BIGINT
- endBlockNumber: BIGINT
- totalBlocks: INT
- rootHash: VARCHAR(64) -- SHA-256 de todos os blockHash do dia
- createdAt
```

## 🔐 Segurança e Garantias

### Idempotência HTTP
- ✅ Concurrent requests com mesmo Idempotency-Key = 409 Conflict (IN_PROGRESS)
- ✅ Duplicate requests com mesmo key = cached response (COMPLETED)
- ✅ Reuso de key com payload diferente = 409 Conflict
- ✅ TTL: 10min (IN_PROGRESS), 1h (COMPLETED)

### Outbox Pattern
- ✅ At-least-once delivery garantido
- ✅ Transação atômica (Order + Event)
- ✅ Retry automático com backoff
- ✅ Dead letter após 5 tentativas

### Blockchain Audit
- ✅ Immutable ledger (append-only)
- ✅ SHA-256 chain com previousHash
- ✅ Verificação de integridade via API
- ✅ Checkpoints diários com root hash
- ✅ Consumer idempotent (eventId unique)

## 🧪 Testes e Seed

**Seed Criado** (`prisma/seed.ts`)
- ✅ 2 Orders
- ✅ 2 OutboxEvents (1 SENT, 1 PENDING)
- ✅ 2 AuditLedger blocks (blockchain com 2 blocos encadeados)
- ✅ 1 AuditCheckpoint (checkpoint do dia)

**Exemplos de Teste**
```bash
# 1. Criar ordem com idempotency
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: test-001" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWZZZ377VT004253",
    "ownerName": "Test User",
    "ownerDocument": "12345678900"
  }'

# 2. Repetir requisição (deve retornar cached response)
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: test-001" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWZZZ377VT004253",
    "ownerName": "Test User",
    "ownerDocument": "12345678900"
  }'

# 3. Verificar evento no blockchain
curl http://localhost:3000/audit/verify/evt-{orderId}

# 4. Ver trail completo da ordem
curl http://localhost:3000/audit/trail/{orderId}

# 5. Verificar integridade da cadeia
curl http://localhost:3000/audit/verify-chain?start=1&end=100
```

## 🚀 Como Iniciar

```bash
# 1. Subir infraestrutura
docker-compose up -d

# 2. Rodar migrations
pnpm prisma:migrate

# 3. Rodar seed
pnpm prisma:seed

# 4. Iniciar aplicação
pnpm start:dev
```

**Componentes Ativos:**
- ✅ NestJS API (port 3000)
- ✅ PostgreSQL (port 5432)
- ✅ Redis (port 6379)
- ✅ Pub/Sub Emulator (port 8085)
- ✅ MinIO (port 9000)
- ✅ OutboxRelayWorker (background - polling a cada 5s)
- ✅ AuditConsumer (background - Pub/Sub subscription)

## 📝 Configurações

**.env**
```bash
# Database
DATABASE_URL="postgresql://siev:siev@localhost:5432/siev"

# Redis
REDIS_URL="redis://localhost:6379"

# Pub/Sub
PUBSUB_PROJECT_ID="local-siev"
PUBSUB_EMULATOR_HOST="localhost:8085"

# Outbox
OUTBOX_RELAY_ENABLED="true"
OUTBOX_POLL_INTERVAL_MS="5000"
OUTBOX_BATCH_SIZE="50"
OUTBOX_MAX_RETRIES="5"

# Audit
AUDIT_CONSUMER_ENABLED="true"
```

## 🎯 Próximos Passos (Futuros)

- [ ] M4: Allocator (sorteio randômico weighted com seed público)
- [ ] M5: Payment Integration (Stripe/Mercado Pago)
- [ ] M6: Validation Engine (BIN + geolocation + evidences)
- [ ] M7: CRLV-e Generation (PDF with QR code)
- [ ] M8: Notifications (email + SMS)
- [ ] M9: Admin Panel (Next.js)
- [ ] M10: Metrics & Monitoring (Prometheus + Grafana)

## 📚 Documentação de Referência

- `docs/IDEMPOTENCY_PUB-SUB.md` - Padrões de idempotência e Pub/Sub
- `prisma/schema.prisma` - Schema completo do banco
- `src/shared/idempotency/` - Implementação de idempotência
- `src/shared/pubsub/` - Integração com Pub/Sub
- `src/shared/outbox/` - Outbox Pattern
- `src/shared/audit/` - Blockchain Ledger

---

**Status**: ✅ Implementação Completa - Pronta para Testes
**Data**: 2026-03-11
**Versão**: 1.0.0
