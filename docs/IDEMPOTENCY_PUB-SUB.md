# Idempotency + GCP Pub/Sub (and Emulator) — SIEV Backend Notes (for Claude)

This document explains **how idempotency works** in the backend (Redis-based) and **how we publish/consume events** using **GCP Pub/Sub**, including **the Pub/Sub Emulator for local/dev**.

---

## 1) Why we need idempotency

In a real system, the same request can arrive more than once due to:

- user double-click
- mobile/portal retry after timeout
- network retries and proxy replays
- gateway/webhook redelivery

**Idempotency guarantees:** repeating the same request **does not create duplicates** and returns a **consistent response**.

In SIEV we will apply idempotency to:

- `POST /emplacamentos` (create order)
- `POST /pagamentos` (create payment intent)
- webhooks (payment confirmation)
- event consumers (Pub/Sub redeliveries)

---

## 2) HTTP idempotency design (Redis)

### 2.1 Key format

We store one record per `(scope, idempotencyKey)`:

```
idem:{SCOPE}:{KEY}
```

Example:

```
idem:CREATE_ORDER:DET-REQ-123456
```

### 2.2 Record schema

```ts
type IdemScope = 'CREATE_ORDER' | 'CREATE_PAYMENT'

interface IdemRecord {
  status: 'IN_PROGRESS' | 'COMPLETED'
  responseJson?: string
  requestHash: string
}
```

### 2.3 Time-to-live (TTL)

- `IN_PROGRESS` TTL: **10 minutes**
  - prevents concurrent duplicates (acts like a lock)
- `COMPLETED` TTL: **1 hour**
  - allows safe retries returning the same response

---

## 3) Idempotency implementation (code)

### 3.1 IdempotencyService (Redis)

```ts
import { Injectable, ConflictException } from '@nestjs/common'
import { createHash } from 'crypto'
import { Redis } from 'ioredis'

type IdemScope = 'CREATE_ORDER' | 'CREATE_PAYMENT'

interface IdemRecord {
  status: 'IN_PROGRESS' | 'COMPLETED'
  responseJson?: string
  requestHash: string
}

@Injectable()
export class IdempotencyService {
  constructor(private readonly redis: Redis) {}

  private buildKey(scope: IdemScope, key: string) {
    return `idem:${scope}:${key}`
  }

  hashRequest(body: unknown) {
    // IMPORTANT: JSON.stringify must be stable for "same payload" comparisons.
    // Consider canonical JSON if key ordering can differ.
    return createHash('sha256').update(JSON.stringify(body)).digest('hex')
  }

  async begin(scope: IdemScope, key: string, requestHash: string): Promise<IdemRecord | null> {
    const redisKey = this.buildKey(scope, key)

    // SET NX => create only if it does not exist (lock / first request wins)
    const created = await this.redis.set(
      redisKey,
      JSON.stringify({ status: 'IN_PROGRESS', requestHash }),
      'NX',
      'EX',
      60 * 10
    )

    if (created === 'OK') return null // first time

    // already exists: return the record
    const existing = await this.redis.get(redisKey)
    if (!existing) return null
    return JSON.parse(existing) as IdemRecord
  }

  async complete(scope: IdemScope, key: string, requestHash: string, response: unknown) {
    const redisKey = this.buildKey(scope, key)
    const payload: IdemRecord = {
      status: 'COMPLETED',
      requestHash,
      responseJson: JSON.stringify(response),
    }

    // store response for 1 hour
    await this.redis.set(redisKey, JSON.stringify(payload), 'EX', 60 * 60)
  }
}
```

### 3.2 OrdersService usage

```ts
import { Injectable, ConflictException } from '@nestjs/common'

@Injectable()
export class OrdersService {
  constructor(
    private readonly idem: IdempotencyService,
    // private readonly repo: OrdersRepository,
  ) {}

  async createOrder(dto: any, idempotencyKey: string) {
    const requestHash = this.idem.hashRequest(dto)

    const existing = await this.idem.begin('CREATE_ORDER', idempotencyKey, requestHash)

    if (existing) {
      // Same key but different payload => conflict (prevents accidental key reuse)
      if (existing.requestHash != requestHash) {
        throw new ConflictException('Idempotency-Key reused with different payload')
      }

      // If already completed, return the exact same response
      if (existing.status === 'COMPLETED' && existing.responseJson) {
        return JSON.parse(existing.responseJson)
      }

      // Still in progress: reject (or could return 202)
      throw new ConflictException('Request already in progress')
    }

    // ✅ First execution
    const order = {
      id: crypto.randomUUID(),
      status: 'CREATED',
      // ...persist in Postgres via Prisma
    }

    // ...publish ORDER_CREATED via outbox/broker

    const response = { orderId: order.id, status: order.status }

    // "COMPLETED" here refers to the HTTP request idempotency record,
    // NOT the full async workflow completion (allocation/payment/validation).
    await this.idem.complete('CREATE_ORDER', idempotencyKey, requestHash, response)

    return response
  }
}
```

---

## 4) Behavior rules (important)

### 4.1 Same key + same payload
- 1st call: creates order, returns `{ orderId, status }`
- 2nd call: returns **exact same response** (from Redis)

### 4.2 Same key + different payload
- rejected with **409 Conflict**
- protects us from accidental reuse of an idempotency key for different operations

### 4.3 In-progress lock
If a duplicate request arrives while the first one is processing:
- Redis record is `IN_PROGRESS`
- we return **409** (or could return **202 Accepted**, depending on API contract)

---

## 5) Important note about hashing JSON

`hashRequest()` uses `JSON.stringify(dto)`.

If the same semantic object arrives but with different key ordering, the string may differ and produce a different hash.

**Recommended improvement for production:**
- implement **canonical JSON** (sort keys recursively)
- or build the hash from a stable subset of fields in a stable order

---

## 6) Pub/Sub (GCP) usage in SIEV

### 6.1 Why Pub/Sub
We publish domain events so services are decoupled:

- API creates order → publishes `ORDER_CREATED`
- Allocator consumes → computes assignment → publishes `ORDER_ASSIGNED`
- Audit consumer consumes all events → writes ledger chain
- Payment consumer consumes `PAYMENT_CONFIRMED` → performs split

### 6.2 Event envelope (recommended)
All messages should follow a common envelope:

```json
{
  "eventId": "uuid",
  "type": "ORDER_CREATED",
  "occurredAt": "ISO-8601",
  "correlationId": "uuid",
  "version": 1,
  "data": { "orderId": "ORD-123", "...": "..." }
}
```

### 6.3 Publishing reliably (Outbox Pattern)
For production reliability we should avoid "save DB then publish" without guarantees.

**Required pattern:**
1) DB transaction:
   - save domain state (e.g., order)
   - insert `outbox_event` row (PENDING)
2) Outbox relay publishes to Pub/Sub
3) Mark outbox row as SENT

This prevents lost events if the app crashes between DB save and publish.

---

## 7) Pub/Sub Emulator (local/dev)

### 7.1 Why use emulator
- free local testing
- no cloud cost
- fast feedback for consumers + retries

### 7.2 Environment variables
Set in `.env` for development:

```bash
PUBSUB_EMULATOR_HOST=localhost:8085
PUBSUB_PROJECT_ID=local-siev
```

### 7.3 Docker (example)
If you use docker-compose, add:

```yaml
pubsub:
  image: gcr.io/google.com/cloudsdktool/google-cloud-cli:emulators
  container_name: siev-pubsub
  restart: unless-stopped
  command: >
    gcloud beta emulators pubsub start
    --host-port=0.0.0.0:8085
  ports:
    - "8085:8085"
```

### 7.4 Pub/Sub client configuration (Node)
When the emulator is present, the official `@google-cloud/pubsub` library will connect to it automatically if `PUBSUB_EMULATOR_HOST` is set.

**Publisher example (concept):**

```ts
import { PubSub } from '@google-cloud/pubsub'

const pubsub = new PubSub({ projectId: process.env.PUBSUB_PROJECT_ID })
const topic = pubsub.topic('siev.orders')

await topic.publishMessage({
  data: Buffer.from(JSON.stringify(event)),
  attributes: { type: event.type }
})
```

**Consumer example (concept):**

```ts
import { PubSub } from '@google-cloud/pubsub'

const pubsub = new PubSub({ projectId: process.env.PUBSUB_PROJECT_ID })
const subscription = pubsub.subscription('allocator-sub')

subscription.on('message', async (message) => {
  try {
    const event = JSON.parse(message.data.toString())

    // IMPORTANT: consumer idempotency
    // - check event.eventId in processed_events (DB) or Redis
    // - if already processed -> ack and return

    message.ack()
  } catch (e) {
    message.nack() // re-delivery
  }
})
```

---

## 8) Consumer idempotency (Pub/Sub redeliveries)

Pub/Sub is typically **at-least-once**, so duplicates can happen.

**Rule:**
- Every event must include `eventId`.
- Each consumer stores `(eventId, consumerName)` in a **unique** table (recommended: Postgres).
- If insert fails (already exists), the consumer must **ack and ignore**.

This is separate from HTTP idempotency.

---

## 9) Summary

- HTTP idempotency uses Redis:
  - `IN_PROGRESS` (10m) lock + `COMPLETED` (1h) cached response
  - rejects key reuse with different payload
- Pub/Sub is used for async workflows:
  - publish `ORDER_CREATED`, consume, publish next events
- Use Pub/Sub Emulator in dev with `PUBSUB_EMULATOR_HOST`
- Use Outbox Pattern for reliable publishing in production
- Consumers must be idempotent using `eventId` dedup
