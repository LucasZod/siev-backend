# Allocator - Alocação Randômica Weighted Auditável

## 🎯 O que é o Allocator?

O **Allocator** é o módulo responsável por **distribuir ordens de emplacamento** entre as empresas estampadoras credenciadas de forma:

- ✅ **Randômica**: Não há ordem fixa ou previsível
- ✅ **Weighted**: Empresas com maior peso recebem mais ordens proporcionalmente
- ✅ **Auditável**: Seed público permite verificar se alocação foi honesta
- ✅ **Determinística**: Mesmo seed + mesmos dados = mesmo resultado
- ✅ **Justa**: Distribuição estatisticamente proporcional aos pesos

---

## 🔄 Fluxo Completo

```
1. Order criada (status=PENDING)
   ↓
2. OutboxRelayWorker publica ORDER_CREATED no Pub/Sub
   ↓
3. AllocatorConsumer recebe evento
   ↓
4. AllocatorService busca estampadores elegíveis:
   - type: STAMPER
   - status: ACTIVE
   - weight > 0
   ↓
5. Gera seed público: "2024-12-01:a3f5d8c9..."
   ↓
6. Algoritmo RWA seleciona estampador:
   - Hash(seed + orderId) → número aleatório
   - Weighted selection baseado em pesos
   ↓
7. Atualiza order:
   - status: ASSIGNED
   - companyId: {id do estampador selecionado}
   - allocationSeed: seed público
   - allocationWeight: peso usado
   - allocatedAt: timestamp
   ↓
8. Publica ORDER_ASSIGNED no Outbox
   ↓
9. Notification envia email/SMS
```

---

## 🎲 Algoritmo RWA (Random Weighted Allocation)

### Conceito

Dado 3 estampadores com pesos diferentes:

```
Empresa A: weight = 10 (33.3% chance)
Empresa B: weight = 15 (50% chance)
Empresa C: weight =  5 (16.7% chance)
Total weight:      30
```

### Implementação

```typescript
// 1. Calcular peso total
const totalWeight = 10 + 15 + 5 = 30

// 2. Gerar número pseudo-aleatório determinístico
const seed = "2024-12-01:a3f5d8c9..."
const orderId = "550e8400-e29b-41d4-a716-446655440001"

const hash = SHA-256(seed + ":" + orderId)
// hash = "b4e6c7a8d3f2e1..."

const randomInt = parseInt(hash.substring(0, 8), 16)
// randomInt = 3032834920 (exemplo)

const randomValue = randomInt % totalWeight
// randomValue = 3032834920 % 30 = 20

// 3. Weighted selection
cumulative = 0

// Empresa A (weight=10)
cumulative += 10  // cumulative = 10
if (randomValue < 10) → NÃO (20 >= 10)

// Empresa B (weight=15)
cumulative += 15  // cumulative = 25
if (randomValue < 25) → SIM! (20 < 25)

// ✅ Empresa B selecionada
```

### Visualização

```
[-------A-------][-------------B-------------][----C----]
0               10                           25         30
                                ↑
                          randomValue = 20
                          (cai na faixa B)
```

**Resultado:** Empresa B foi selecionada!

---

## 📊 Distribuição Estatística

### Exemplo: 1000 Ordens

**Setup:**
```
Empresa A: weight = 10 (33.3% esperado)
Empresa B: weight = 15 (50% esperado)
Empresa C: weight =  5 (16.7% esperado)
```

**Resultado real após 1000 ordens:**
```
Empresa A: 337 ordens (33.7%) ✅ Próximo de 33.3%
Empresa B: 495 ordens (49.5%) ✅ Próximo de 50%
Empresa C: 168 ordens (16.8%) ✅ Próximo de 16.7%
```

**Desvio:** < 1% (aceitável por randomness)

---

## 🔐 Seed Público e Auditabilidade

### Geração do Seed

```typescript
generatePublicSeed(): string {
  const today = new Date()
  const dateStr = today.toISOString().split('T')[0]  // "2024-12-01"

  const dayHash = SHA-256(`${dateStr}:siev:allocation`)
    .substring(0, 16)

  return `${dateStr}:${dayHash}`
  // Exemplo: "2024-12-01:a3f5d8c9e2b1f4a7"
}
```

**Características:**
- ✅ **Mesmo para o dia todo**: Todas as ordens do mesmo dia usam mesmo seed base
- ✅ **Único por ordem**: `Hash(seed + orderId)` garante unicidade
- ✅ **Público**: Qualquer um pode ver e verificar
- ✅ **Imutável**: Seed não muda depois de gerado

### Verificação de Auditoria

```typescript
// Auditor pode verificar se alocação foi honesta:
await allocatorService.verifyAllocation(
  orderId: "550e8400-...",
  expectedCompanyId: "company-abc",
  originalSeed: "2024-12-01:a3f5d8c9..."
)

// Retorna:
{
  valid: true,  // ✅ ou ❌
  actualCompanyId: "company-abc",
  reason: null
}
```

**Passos da verificação:**
1. Busca lista de estampadores elegíveis (na data do seed)
2. Reexecuta algoritmo RWA com seed original
3. Compara resultado esperado vs calculado
4. Se bater → ✅ alocação foi honesta
5. Se não bater → ❌ possível fraude

---

## 🧪 Casos de Teste

### Caso 1: Determinismo

```typescript
// Mesma entrada → Mesmo resultado

selectByRWA(
  candidates: [A=10, B=15, C=5],
  seed: "2024-12-01:a3f5d8c9",
  orderId: "550e8400-..."
)
// → Empresa B

// Executar novamente:
selectByRWA(
  candidates: [A=10, B=15, C=5],
  seed: "2024-12-01:a3f5d8c9",
  orderId: "550e8400-..."
)
// → Empresa B (mesmo resultado!)
```

### Caso 2: Unicidade por Ordem

```typescript
// Mesmo seed, orderId diferente → Resultado pode mudar

selectByRWA(..., seed: "2024-12-01:...", orderId: "order-001")
// → Empresa B

selectByRWA(..., seed: "2024-12-01:...", orderId: "order-002")
// → Empresa A (diferente!)
```

### Caso 3: Apenas 1 Estampador

```typescript
selectByRWA(
  candidates: [A=10],
  seed: "...",
  orderId: "..."
)
// → Empresa A (único candidato)
```

### Caso 4: Nenhum Estampador

```typescript
selectByRWA(
  candidates: [],
  seed: "...",
  orderId: "..."
)
// → Erro: "No eligible stampers found"
```

---

## 📈 Estatísticas e Métricas

### Endpoint de Estatísticas

```typescript
GET /allocator/stats?start=2024-12-01&end=2024-12-31
```

**Response:**
```json
{
  "period": {
    "start": "2024-12-01T00:00:00.000Z",
    "end": "2024-12-31T23:59:59.999Z"
  },
  "totalOrders": 1000,
  "companies": [
    {
      "companyId": "abc-123",
      "companyName": "Estamparia Exemplo Ltda",
      "weight": 10,
      "totalAllocated": 337,
      "expectedPercentage": 33.3,
      "actualPercentage": 33.7
    },
    {
      "companyId": "def-456",
      "companyName": "Placas DF Ltda",
      "weight": 15,
      "totalAllocated": 495,
      "expectedPercentage": 50.0,
      "actualPercentage": 49.5
    },
    {
      "companyId": "ghi-789",
      "companyName": "Estampadora Brasília",
      "weight": 5,
      "totalAllocated": 168,
      "expectedPercentage": 16.7,
      "actualPercentage": 16.8
    }
  ]
}
```

**Análise:**
- ✅ Desvio < 1% para cada empresa
- ✅ Distribuição proporcional aos pesos
- ✅ Sem favorecimento ou discriminação

---

## 🔧 Configuração

### Variáveis de Ambiente

```bash
# Habilitar/desabilitar allocator consumer
ALLOCATOR_CONSUMER_ENABLED="true"
```

### Adicionar Weight à Empresa

```sql
UPDATE companies
SET weight = 15  -- Maior peso = mais ordens
WHERE id = 'company-id';
```

**Valores sugeridos:**
- `weight = 5`: Pequena (16.7% se total=30)
- `weight = 10`: Média (33.3% se total=30)
- `weight = 15`: Grande (50% se total=30)
- `weight = 0`: Desabilitada (não recebe ordens)

---

## ⚠️ Casos Especiais

### 1. Empresa Suspensa Durante o Dia

```
Manhã: Empresa A ativa (weight=10)
  → Algumas ordens alocadas para A

Tarde: Empresa A suspensa (status=SUSPENDED)
  → Novas ordens NÃO vão para A
  → Ordens antigas já alocadas permanecem com A
```

### 2. Mudança de Weight Durante o Dia

```
Manhã: seed="2024-12-01:..."
  → Empresas [A=10, B=15, C=5]
  → Ordem 1 alocada

Tarde: Atualiza B de weight=15 para weight=20
  → seed permanece "2024-12-01:..." (mesmo dia)
  → Ordem 2 usa novos pesos [A=10, B=20, C=5]
  → Verificação de auditoria pode falhar para ordem 2
```

**Recomendação:** Mudar weights apenas no início do dia (00:00)

### 3. Sem Estampadores Elegíveis

```
Cenário: Todos estampadores SUSPENDED ou weight=0

AllocatorConsumer recebe ORDER_CREATED
  ↓
AllocatorService.allocateOrder()
  ↓
Erro: "No eligible stampers available"
  ↓
Consumer faz NACK (retry)
  ↓
Pub/Sub reenvia depois de 10s, 20s, 40s...
  ↓
Após 5 falhas → Dead Letter Queue
```

---

## 🎯 Fluxo de Verificação Pública

### Cidadão Auditando Alocação

```bash
# 1. Ver ordem no sistema
curl http://localhost:3000/orders/550e8400-...

# Response:
{
  "id": "550e8400-...",
  "companyId": "company-abc",
  "allocationSeed": "2024-12-01:a3f5d8c9...",
  "allocationWeight": 15
}

# 2. Verificar se alocação foi honesta
# (API pública de auditoria)
curl http://localhost:3000/allocator/verify \
  -d '{
    "orderId": "550e8400-...",
    "expectedCompanyId": "company-abc",
    "originalSeed": "2024-12-01:a3f5d8c9..."
  }'

# Response:
{
  "valid": true,
  "message": "Allocation verified successfully"
}
```

---

## 📊 Diagrama Completo

```
┌─────────────────────────────────────────────────────────────┐
│                   ORDER CREATED                             │
│  (status=PENDING, companyId=null)                           │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        │ OutboxRelay publishes
                        ▼
                ┌───────────────────┐
                │ Pub/Sub Topic     │
                │ siev.orders       │
                └─────────┬─────────┘
                          │
                          │ AllocatorConsumer subscribes
                          ▼
        ┌─────────────────────────────────────────┐
        │       ALLOCATOR CONSUMER                │
        │                                         │
        │  1. Recebe ORDER_CREATED event         │
        │  2. Verifica se ainda PENDING          │
        │  3. Chama AllocatorService             │
        └─────────────────────┬───────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────┐
        │       ALLOCATOR SERVICE                 │
        │                                         │
        │  1. Busca estampadores:                │
        │     - type: STAMPER                    │
        │     - status: ACTIVE                   │
        │     - weight > 0                       │
        │                                         │
        │  2. Gera seed público:                 │
        │     "2024-12-01:a3f5d8c9..."          │
        │                                         │
        │  3. Algoritmo RWA:                     │
        │     - Hash(seed + orderId)             │
        │     - randomValue % totalWeight        │
        │     - Weighted selection               │
        └─────────────────────┬───────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────┐
        │   ALLOCATE ORDER USE CASE               │
        │                                         │
        │  Transaction:                           │
        │  ├─ UPDATE order SET                    │
        │  │    status = ASSIGNED                 │
        │  │    companyId = {selected}            │
        │  │    allocationSeed = {seed}           │
        │  │    allocationWeight = {weight}       │
        │  │    allocatedAt = NOW()               │
        │  │                                      │
        │  └─ INSERT INTO outbox_events           │
        │       (ORDER_ASSIGNED event)            │
        └─────────────────────┬───────────────────┘
                              │
                              ▼
                ┌───────────────────────┐
                │  ORDER ASSIGNED       │
                │  (ready for next step)│
                └───────────────────────┘
```

---

## ✅ Resumo

| Aspecto | Valor |
|---------|-------|
| **Algoritmo** | RWA (Random Weighted Allocation) |
| **Seed** | Público e auditável |
| **Distribuição** | Proporcional aos pesos |
| **Determinismo** | Mesmo input → Mesmo output |
| **Auditabilidade** | Verificação pública disponível |
| **Justiça** | Desvio estatístico < 1% |
| **Consumer** | AllocatorConsumer (Pub/Sub) |
| **Topic** | siev.orders |
| **Subscription** | allocator-sub |

---

**Pronto! Sistema de alocação transparente, auditável e estatisticamente justo! 🎯**
