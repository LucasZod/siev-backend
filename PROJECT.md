# Plano Backend — SIEV (NestJS) — Arquitetura, Roadmap e Testes (Claude CoWork)

## 0) Resumo do Sistema (para contexto da IA)

O **SIEV (Sistema Integrado de Emplacamento Veicular)** é a plataforma central do Detran/DF que **orquestra o processo de emplacamento** com:

- **Criação e gestão de ordens** de emplacamento (novo/substituição etc.) recebidas do **portal/app oficial do Detran**.
- **Distribuição randômica ponderada** das ordens entre **estampadores credenciados**, usando **seed público** auditável.
- **Pagamento eletrônico** com **split financeiro automático** (repasse imediato e rastreável) para estampador, blanks/insumos, gestor tecnológico e componentes do sistema.
- **Validação automatizada do veículo** (dados + georreferenciamento + evidências: fotos/QR) com bloqueio em caso de inconsistências.
- **Liberação do CRLV-e somente após conclusão segura**: pagamento confirmado + split liquidado + validação aprovada + conclusão do emplacamento.
- **Auditoria e rastreabilidade**: todos os eventos críticos (criação, sorteio, pagamento, split, validação, emissão) geram **logs permanentes e imutáveis** (ledger encadeado com SHA-256, “blockchain privada” pragmática) auditáveis por Detran/SEFAZ/TCDF.
- Requisitos não funcionais: **API <= 2s**, disponibilidade >= 99,5%, segurança (OAuth2, TLS), LGPD, observabilidade e idempotência ponta a ponta.

Este plano descreve **somente o backend** para implementar o SIEV do zero com NestJS.

---

## 1) Princípios e Regras de Código (obrigatórias)

### 1.1 Estilo funcional + KISS

- Funções pequenas (5–20 linhas), uma responsabilidade por função.
- Use-cases orquestram: `validate → normalize → persist → publish → buildResponse`.
- Evitar services “gigantes”; separar por casos de uso e policies.
- Preferir composição: funções chamando funções, evitando blocos longos.

### 1.2 SOLID + DDD + DRY

- Ports & Adapters: infra sempre atrás de interfaces.
- Domain não depende de infra.
- Policies plugáveis: `SplitPolicy`, `AllocationPolicy`, `SeedProvider`.
- Reutilizar interceptors/guards/pipes/middlewares padronizados.

### 1.3 Observabilidade desde o dia 1

- `correlationId` em HTTP e em eventos.
- Logs estruturados com `orderId`, `eventId`, `externalRequestId`.
- Métricas: latência, erros, backlog, DLQ, retries.

---

## 2) Stack Tecnológico (Backend)

### 2.1 Runtime / Deploy

- **NestJS** para toda aplicação.
- Execução em serverless de container (preferencial) para API e workers.

### 2.2 Persistência e cache

- **PostgreSQL** (fonte da verdade do domínio) + **Prisma ORM**.
- **Redis**:
  - idempotência HTTP (fast path)
  - dedup de eventos (fast path)
  - locks distribuídos
  - rate limit / cache

### 2.3 Mensageria (Broker)

- Pub/Sub (GCP) ou equivalente.
- DLQ por subscription.
- Entrega “at-least-once” → consumer idempotente obrigatório.

### 2.4 Storage de evidências

- Object storage (bucket) para fotos/arquivos.
- DB guarda metadados + hash + ponteiro.

### 2.5 Ledger imutável (“blockchain privada” pragmática)

- Append-only + hash encadeado (SHA-256).
- Checkpoint diário (root hash).

---

## 3) Arquitetura (DDD + Modular Monolith evolutivo)

### 3.1 Estratégia recomendada

Começar como **modular monolith NestJS**, com boundaries claros; migrar para microservices se necessário.

### 3.2 Camadas por módulo

- `domain/` (entities, value objects, policies)
- `application/` (use-cases, ports)
- `infra/` (db repos, redis, pubsub, storage)
- `presentation/` (controllers, dto, guards)

### 3.3 Padrões obrigatórios

- **Outbox Pattern** (publicação confiável).
- **Idempotência** (HTTP + consumer).
- State machine para `OrderStatus`.

---

## 4) Organização do Repositório

### 4.1 Estrutura sugerida

- `apps/api` (HTTP)
- `apps/workers` (consumers + outbox relay)
- `libs/shared` (logger, tracing, errors, utils)
- `libs/contracts` (schemas de eventos e DTOs)

---

## 5) NestJS CLI (uso obrigatório)

- `nest g module auth`
- `nest g controller auth/presentation/auth --no-spec`
- `nest g service auth/application/use-cases/issue-token --no-spec`

- `nest g module orders`
- `nest g controller orders/presentation/orders --no-spec`
- `nest g service orders/application/use-cases/create-order --no-spec`

- `nest g module messaging`
- `nest g service messaging/infra/pubsub.publisher --no-spec`
- `nest g service messaging/infra/pubsub.consumer --no-spec`

- `nest g module outbox`
- `nest g service outbox/application/outbox-relay --no-spec`

> Preferir gerar services e organizar em pastas DDD ao invés de `nest g resource` (CRUD) para manter casos de uso explícitos.

---

## 6) Roadmap de Módulos (Backend)

> **Módulo 1 = Auth.** Sequência abaixo é recomendada.

### M0 — Foundation (infra + padrões globais)

Entregas:

- Config module + envs
- Logger estruturado + correlation-id
- Validation global (Zod ou class-validator)
- **Postgres + Prisma ORM + migrations**
- Redis module
- Messaging module
- Storage module
- Health checks + rate limit
- Base de testes (unit + integration)

#### 6.1 ORM e Migrations (Prisma) — (adicionado)

**Objetivo:** controle total de schema e evolução do banco com migrations versionadas.

Instalação:

- `pnpm add prisma @prisma/client`
- `npx prisma init`

Comandos essenciais:

- Criar migration (dev):
  - `npx prisma migrate dev --name init`
- Aplicar migrations (staging/prod):
  - `npx prisma migrate deploy`
- Gerar client:
  - `npx prisma generate`
- Validar schema:
  - `npx prisma validate`
- Prisma Studio (dev):
  - `npx prisma studio`

Regras:

- Em produção: **somente** `prisma migrate deploy`.
- Migrations sempre versionadas em `prisma/migrations` e commitadas.
- CI aplica migrations num banco efêmero e roda testes.

Integração NestJS:

- Criar `PrismaModule` + `PrismaService` (singleton).
- Repositórios (infra) usam Prisma via adapters (ports).

---

## 7) Módulo 1 — AUTH (primeiro módulo)

### 7.1 Objetivos

- OAuth2 client credentials + scopes:
  - Portal/App Detran (cliente governo)
  - Credenciados (estampador/fornecedor/fabricante)
  - Painel admin (Detran/SEFAZ/TCDF)

### 7.2 Endpoints mínimos

- `POST /oauth/token` (client_credentials)

### 7.3 Entregas

- tabela `clients` (clientId, secretHash, status, scopes)
- guards por escopo
- auditoria de autenticação (eventos opcionais)

---

## 8) Módulo 2 — Credenciamento (Companies/Operators)

- CRUD interno de empresas credenciadas (ACTIVE/SUSPENDED/REVOKED)
- documentos + auditoria (evento + ledger)

---

## 9) Módulo 3 — Orders (Core)

- `POST /emplacamentos` (interno)
- `GET /emplacamentos/:id`
- state machine + histórico
- outbox `ORDER_CREATED`

Regras:

- idempotência:
  - header `Idempotency-Key` (preferencial)
  - fallback `externalRequestId`
  - fallback `dedupKey` (fingerprint + janela)
- regra de “ordem aberta” por veículo/tipo (definir)

---

## 10) Módulo 4 — Allocation (RWA + seed público)

- consumer de `ORDER_CREATED`
- calcula seed + pesos + escolhe estampador
- persiste decisão (snapshot completo)
- outbox `ORDER_ASSIGNED`

---

## 11) Módulo 5 — Payments + Split + Ledger Financeiro

- `POST /pagamentos` (idempotente)
- webhook gateway (idempotente)
- split engine (policy)
- ledger financeiro append-only
- eventos `PAYMENT_CONFIRMED`, `SPLIT_SETTLED`

---

## 12) Módulo 6 — Validation + Evidências

- validação BIN/Senatran (adapter)
- geo obrigatório (com exceções autorizadas)
- evidências:
  - `POST /evidencias/presign`
  - `POST /evidencias/confirm`
- eventos `VEHICLE_VALIDATED` / `VEHICLE_VALIDATION_FAILED`

---

## 13) Módulo 7 — Completion + Gate do CRLV-e

- `POST /emplacamentos/:id/concluir`
- regra: só conclui se `PAID + SPLIT_SETTLED + VALIDATED`
- adapter CRLV provider
- evento `CRLV_RELEASED`

---

## 14) Módulo 8 — Audit Ledger (imutável)

- consumer universal (assina tópicos)
- ledger encadeado SHA-256
- checkpoints diários
- endpoint interno `GET /audit/verify/:eventId`

---

## 15) Módulo 9 — KPIs

- snapshots diários (latência, randômica 100%, uptime, falhas validação)
- dashboards/alertas

---

## 16) Mocks, Emuladores e “Dados reais” (obrigatório para dev/test)

### 16.1 Gerar payloads realistas (mocks de domínio)

Libs:

- `@faker-js/faker` (dados realistas)
- `fishery` (factories)
- `zod` + `@anatine/zod-mock` (se DTOs forem Zod)

Estratégia:

- Factories por caso:
  - `CreateOrderDtoFactory`
  - `PaymentIntentFactory`
  - `VehicleValidationFactory`
- Cenários:
  - sucesso
  - divergência BIN
  - geo inválido
  - pagamento duplicado
  - reentrega de evento (dup)

### 16.2 Mock de integrações HTTP externas

Libs:

- `nock` (testes)
- alternativa: `msw` (node)
- opcional: Pact (contract testing)

Mockar:

- BIN/Senatran Provider
- Gateway pagamento
- CRLV Provider
- seed público (se for HTTP)

### 16.3 Pub/Sub (GCP) — teste gratuito

**Opção recomendada: Pub/Sub Emulator (local, gratuito).**

- Usar em dev e CI com docker.
- Variável:
  - `PUBSUB_EMULATOR_HOST=localhost:8085`

Implementar switch:

- se `PUBSUB_EMULATOR_HOST` existir → conectar no emulator
- senão → conectar no Pub/Sub real

### 16.4 Redis e Postgres para testes

- Redis: docker (recomendado) e `ioredis-mock` (unit)
- Postgres: Testcontainers (CI) e docker-compose (dev)

### 16.5 Storage de evidências

- MinIO (recomendado) para emular bucket local (presign + upload).

### 16.6 Seed público em dev/test

- Port `ISeedProvider`
- Implementações:
  - `SeedProviderHttp` (prod)
  - `SeedProviderMock` (dev/test)

---

## 17) Ambiente Local (dev) — docker-compose recomendado

Serviços:

- postgres
- redis
- pubsub emulator
- minio

Envs:

- `DATABASE_URL=...`
- `REDIS_URL=...`
- `PUBSUB_EMULATOR_HOST=localhost:8085`
- `STORAGE_ENDPOINT=http://localhost:9000`
- `STORAGE_ACCESS_KEY=...`
- `STORAGE_SECRET_KEY=...`

### 17.1 docker-compose.yml (adicionado)

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    container_name: siev-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: siev
      POSTGRES_USER: siev
      POSTGRES_PASSWORD: siev
    ports:
      - '5432:5432'
    volumes:
      - siev_pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U siev -d siev']
      interval: 5s
      timeout: 3s
      retries: 20

  redis:
    image: redis:7-alpine
    container_name: siev-redis
    restart: unless-stopped
    ports:
      - '6379:6379'
    command: ['redis-server', '--appendonly', 'yes']
    volumes:
      - siev_redis_data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 5s
      timeout: 3s
      retries: 20

  minio:
    image: minio/minio:latest
    container_name: siev-minio
    restart: unless-stopped
    environment:
      MINIO_ROOT_USER: minio
      MINIO_ROOT_PASSWORD: minio123
    command: server /data --console-address ":9001"
    ports:
      - '9000:9000' # endpoint S3
      - '9001:9001' # console
    volumes:
      - siev_minio_data:/data
    healthcheck:
      test: ['CMD', 'curl', '-f', 'http://localhost:9000/minio/health/live']
      interval: 5s
      timeout: 3s
      retries: 20

  pubsub:
    image: gcr.io/google.com/cloudsdktool/google-cloud-cli:emulators
    container_name: siev-pubsub
    restart: unless-stopped
    command: >
      gcloud beta emulators pubsub start
      --host-port=0.0.0.0:8085
    ports:
      - '8085:8085'
    healthcheck:
      test: ['CMD-SHELL', 'nc -z localhost 8085']
      interval: 5s
      timeout: 3s
      retries: 20

volumes:
  siev_pg_data:
  siev_redis_data:
  siev_minio_data:
```
