# API Orders - Casos de Teste com Valores Reais

## 🎯 Pré-requisitos

```bash
# 1. Subir infraestrutura
docker-compose up -d

# 2. Rodar migrations
pnpm prisma:migrate

# 3. Rodar seed
pnpm prisma:seed

# 4. Iniciar aplicação
pnpm start:dev

# 5. Obter token de autenticação (se necessário)
# Por enquanto, vamos assumir que auth está desabilitada ou usar token fixo
```

---

## 📝 Casos de Uso

### Caso 1: Emplacamento Novo (Veículo 0km)

**Cenário:** Primeiro emplacamento de um Volkswagen Gol 2024 0km

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-001" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWZZZ377VT004251",
    "renavam": "12345678901",
    "vehicleBrand": "Volkswagen",
    "vehicleModel": "Gol 1.0",
    "vehicleYear": 2024,
    "vehicleColor": "Branco",
    "ownerName": "João da Silva",
    "ownerDocument": "12345678900",
    "ownerEmail": "joao.silva@email.com",
    "ownerPhone": "61999999999"
  }'
```

**Resposta Esperada (201 Created):**
```json
{
  "orderId": "550e8400-e29b-41d4-a716-446655440003",
  "status": "PENDING",
  "type": "NEW",
  "chassisNumber": "9BWZZZ377VT004251",
  "createdAt": "2024-12-01T10:30:00.000Z"
}
```

**Verificações:**
```bash
# 1. Verificar ordem criada
ORDER_ID="550e8400-e29b-41d4-a716-446655440003"
curl http://localhost:3000/orders/$ORDER_ID

# 2. Aguardar 10s para processamento assíncrono

# 3. Verificar evento no blockchain
EVENT_ID="evt-$ORDER_ID"
curl http://localhost:3000/audit/verify/$EVENT_ID

# 4. Ver trail completo
curl http://localhost:3000/audit/trail/$ORDER_ID
```

---

### Caso 2: Substituição de Placa (Danificada)

**Cenário:** Proprietário bateu o carro, placa danificada, precisa de nova

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-002" \
  -d '{
    "type": "REPLACEMENT",
    "chassisNumber": "9BWAB05U8BP123456",
    "renavam": "98765432109",
    "vehicleBrand": "Chevrolet",
    "vehicleModel": "Onix Plus 1.0",
    "vehicleYear": 2023,
    "vehicleColor": "Prata",
    "currentPlate": "ABC1D23",
    "ownerName": "Maria Santos",
    "ownerDocument": "98765432100",
    "ownerEmail": "maria.santos@email.com",
    "ownerPhone": "61988888888"
  }'
```

**Resposta Esperada (201 Created):**
```json
{
  "orderId": "660e8400-e29b-41d4-a716-446655440004",
  "status": "PENDING",
  "type": "REPLACEMENT",
  "chassisNumber": "9BWAB05U8BP123456",
  "createdAt": "2024-12-01T10:35:00.000Z"
}
```

---

### Caso 3: Segunda Via de Placa (Roubo/Furto)

**Cenário:** Placa foi roubada, proprietário precisa de segunda via

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-003" \
  -d '{
    "type": "SECOND_COPY",
    "chassisNumber": "9BFZE54H09M123789",
    "renavam": "11223344556",
    "vehicleBrand": "Fiat",
    "vehicleModel": "Argo Drive 1.0",
    "vehicleYear": 2022,
    "vehicleColor": "Vermelho",
    "currentPlate": "BRA2E34",
    "ownerName": "Pedro Oliveira",
    "ownerDocument": "11122233344",
    "ownerEmail": "pedro.oliveira@email.com",
    "ownerPhone": "61977777777"
  }'
```

---

### Caso 4: Transferência de Propriedade

**Cenário:** Carro vendido, novo proprietário precisa de emplacamento

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-004" \
  -d '{
    "type": "TRANSFER",
    "chassisNumber": "9BD15842AA0012345",
    "renavam": "55667788990",
    "vehicleBrand": "Honda",
    "vehicleModel": "Civic EXL 2.0",
    "vehicleYear": 2021,
    "vehicleColor": "Preto",
    "currentPlate": "DEF3G45",
    "ownerName": "Ana Costa",
    "ownerDocument": "55566677788",
    "ownerEmail": "ana.costa@email.com",
    "ownerPhone": "61966666666"
  }'
```

---

### Caso 5: Teste de Idempotência - Requisição Duplicada

**Cenário:** Mesmo request enviado 2x (retry do cliente)

```bash
# Primeira requisição
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-005" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWHE21J0B4123456",
    "vehicleBrand": "Hyundai",
    "vehicleModel": "HB20S 1.0",
    "vehicleYear": 2024,
    "vehicleColor": "Azul",
    "ownerName": "Carlos Mendes",
    "ownerDocument": "33344455566",
    "ownerEmail": "carlos.mendes@email.com"
  }'

# Aguardar resposta...
# Salvar orderId retornado: "770e8400-..."

# Segunda requisição IDÊNTICA (simula retry)
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-005" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWHE21J0B4123456",
    "vehicleBrand": "Hyundai",
    "vehicleModel": "HB20S 1.0",
    "vehicleYear": 2024,
    "vehicleColor": "Azul",
    "ownerName": "Carlos Mendes",
    "ownerDocument": "33344455566",
    "ownerEmail": "carlos.mendes@email.com"
  }'
```

**Resultado Esperado:**
- ✅ Ambas retornam **mesmo orderId**
- ✅ Segunda resposta vem do **cache Redis** (1-2ms)
- ✅ **Não** cria duplicata no banco

---

### Caso 6: Erro - Key Reusada com Payload Diferente

**Cenário:** Mesmo Idempotency-Key mas dados diferentes (erro do cliente)

```bash
# Primeira requisição
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-006" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWHE21J0B4111111",
    "ownerName": "Teste A",
    "ownerDocument": "11111111111"
  }'

# Segunda requisição - MESMA KEY, DADOS DIFERENTES
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-006" \
  -d '{
    "type": "REPLACEMENT",
    "chassisNumber": "9BWHE21J0B4222222",
    "ownerName": "Teste B",
    "ownerDocument": "22222222222"
  }'
```

**Resposta Esperada (409 Conflict):**
```json
{
  "statusCode": 409,
  "message": "Idempotency-Key reused with different payload",
  "error": "Conflict"
}
```

---

### Caso 7: Requisições Concorrentes

**Cenário:** 2 requisições ao mesmo tempo com mesma key

```bash
# Terminal 1
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-007" \
  -d '{"type":"NEW","chassisNumber":"ABC123","ownerName":"Test","ownerDocument":"12345678900"}' &

# Terminal 2 (executar IMEDIATAMENTE após Terminal 1)
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: DETRAN-REQ-20241201-007" \
  -d '{"type":"NEW","chassisNumber":"ABC123","ownerName":"Test","ownerDocument":"12345678900"}' &
```

**Resultado Esperado:**
- ✅ Uma requisição: `201 Created`
- ❌ Outra requisição: `409 Conflict - Request already in progress`

---

### Caso 8: Sem Idempotency-Key (Fallback)

**Cenário:** Cliente não envia header, usa fallbacks

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "externalRequestId": "EXT-REQ-12345",
    "type": "NEW",
    "chassisNumber": "9BFBR81K0JG123456",
    "vehicleBrand": "Renault",
    "vehicleModel": "Kwid Zen 1.0",
    "vehicleYear": 2023,
    "vehicleColor": "Verde",
    "ownerName": "Fernanda Lima",
    "ownerDocument": "77788899900",
    "ownerEmail": "fernanda.lima@email.com"
  }'
```

**Comportamento:**
- ❌ Não usa Redis (sem Idempotency-Key)
- ✅ Verifica `externalRequestId` no Postgres
- ✅ Verifica `dedupKey` (chassi+tipo+data)

**Teste de dedup:**
```bash
# Mesma requisição SEM Idempotency-Key
# Dentro das próximas 24h

curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BFBR81K0JG123456",
    "vehicleBrand": "Renault",
    "vehicleModel": "Kwid Zen 1.0",
    "vehicleYear": 2023,
    "vehicleColor": "Verde",
    "ownerName": "Fernanda Lima",
    "ownerDocument": "77788899900"
  }'
```

**Resultado:**
- ✅ Retorna ordem existente (detectado por dedupKey)

---

### Caso 9: Listar Ordens

```bash
# Listar todas
curl http://localhost:3000/orders

# Com filtros
curl "http://localhost:3000/orders?status=PENDING&type=NEW"

# Paginação
curl "http://localhost:3000/orders?page=1&limit=10"
```

---

### Caso 10: Buscar Ordem Específica

```bash
ORDER_ID="550e8400-e29b-41d4-a716-446655440001"
curl http://localhost:3000/orders/$ORDER_ID
```

**Resposta Esperada:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440001",
  "type": "NEW",
  "status": "ASSIGNED",
  "chassisNumber": "9BWZZZ377VT004251",
  "renavam": "12345678901",
  "vehicleBrand": "Volkswagen",
  "vehicleModel": "Gol",
  "vehicleYear": 2024,
  "vehicleColor": "Branco",
  "ownerName": "João da Silva",
  "ownerDocument": "12345678900",
  "ownerEmail": "joao@email.com",
  "ownerPhone": "61999999999",
  "companyId": "{id-da-estampadora}",
  "createdAt": "2024-12-01T10:00:00.000Z",
  "stateHistory": [
    {
      "status": "PENDING",
      "timestamp": "2024-12-01T10:00:00.000Z",
      "changedBy": "seed",
      "notes": "Order created"
    },
    {
      "status": "ASSIGNED",
      "timestamp": "2024-12-01T10:00:05.000Z",
      "changedBy": "system",
      "notes": "Allocated to Estamparia Exemplo Ltda"
    }
  ]
}
```

---

### Caso 11: Atualizar Status da Ordem

```bash
ORDER_ID="550e8400-e29b-41d4-a716-446655440001"

# Atualizar de ASSIGNED para IN_PROGRESS
curl -X PATCH http://localhost:3000/orders/$ORDER_ID/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "IN_PROGRESS",
    "notes": "Estampador iniciou produção da placa"
  }'
```

**Resposta Esperada (200 OK):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440001",
  "status": "IN_PROGRESS",
  "stateHistory": [
    {
      "status": "PENDING",
      "timestamp": "2024-12-01T10:00:00.000Z"
    },
    {
      "status": "ASSIGNED",
      "timestamp": "2024-12-01T10:00:05.000Z"
    },
    {
      "status": "IN_PROGRESS",
      "timestamp": "2024-12-01T10:30:00.000Z",
      "notes": "Estampador iniciou produção da placa"
    }
  ]
}
```

---

### Caso 12: Cancelar Ordem

```bash
ORDER_ID="550e8400-e29b-41d4-a716-446655440002"

curl -X POST http://localhost:3000/orders/$ORDER_ID/cancel \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Cliente desistiu da compra do veículo"
  }'
```

**Resposta Esperada (200 OK):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440002",
  "status": "CANCELLED",
  "cancelledAt": "2024-12-01T10:40:00.000Z",
  "cancellationReason": "Cliente desistiu da compra do veículo"
}
```

---

## 🔍 Casos de Auditoria

### Caso 13: Verificar Integridade de Evento

```bash
EVENT_ID="evt-550e8400-e29b-41d4-a716-446655440001"
curl http://localhost:3000/audit/verify/$EVENT_ID
```

**Resposta Esperada:**
```json
{
  "eventId": "evt-550e8400-e29b-41d4-a716-446655440001",
  "blockNumber": "1",
  "valid": true,
  "errors": [],
  "message": "Event integrity verified"
}
```

---

### Caso 14: Ver Trail Completo da Ordem

```bash
ORDER_ID="550e8400-e29b-41d4-a716-446655440001"
curl http://localhost:3000/audit/trail/$ORDER_ID
```

**Resposta Esperada:**
```json
{
  "aggregateId": "550e8400-e29b-41d4-a716-446655440001",
  "totalEvents": 2,
  "events": [
    {
      "eventId": "evt-550e8400-...",
      "eventType": "ORDER_CREATED",
      "blockNumber": "1",
      "eventHash": "a3f5d8c9e2b1...",
      "previousHash": null,
      "blockHash": "c5d7b8f9e4a3...",
      "occurredAt": "2024-12-01T10:00:00.000Z",
      "recordedAt": "2024-12-01T10:00:05.000Z",
      "data": {
        "orderId": "550e8400-...",
        "type": "NEW",
        "status": "PENDING",
        "chassisNumber": "9BWZZZ377VT004251"
      }
    },
    {
      "eventId": "evt-550e8400-...-status",
      "eventType": "ORDER_STATUS_CHANGED",
      "blockNumber": "5",
      "eventHash": "b4e6c7a8d3f2...",
      "previousHash": "c5d7b8f9e4a3...",
      "blockHash": "d6e8f9a0c5b4...",
      "occurredAt": "2024-12-01T10:30:00.000Z",
      "recordedAt": "2024-12-01T10:30:05.000Z"
    }
  ]
}
```

---

### Caso 15: Verificar Integridade da Chain

```bash
# Verificar blocos 1 a 10
curl "http://localhost:3000/audit/verify-chain?start=1&end=10"
```

**Resposta Esperada:**
```json
{
  "startBlock": "1",
  "endBlock": "10",
  "valid": true,
  "errors": [],
  "message": "Chain integrity verified"
}
```

---

### Caso 16: Status do Audit Consumer

```bash
curl http://localhost:3000/audit/status
```

**Resposta Esperada:**
```json
{
  "consumer": {
    "isRunning": true,
    "subscriptionName": "audit-ledger-sub"
  },
  "timestamp": "2024-12-01T10:45:00.000Z"
}
```

---

## 🧪 Script de Teste Completo

```bash
#!/bin/bash

echo "🧪 SIEV - Teste Completo da API Orders"
echo "======================================"
echo ""

BASE_URL="http://localhost:3000"

# Cores
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Função helper
test_case() {
  local name=$1
  local expected_status=$2
  local response=$3
  local actual_status=$(echo $response | jq -r '.statusCode // 201')

  if [ "$actual_status" == "$expected_status" ]; then
    echo -e "${GREEN}✅ $name${NC}"
  else
    echo -e "${RED}❌ $name (esperado: $expected_status, obtido: $actual_status)${NC}"
  fi
}

# Teste 1: Criar ordem nova
echo -e "${YELLOW}1. Criando ordem NEW...${NC}"
RESPONSE=$(curl -s -X POST $BASE_URL/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: TEST-$(date +%s)-001" \
  -d '{
    "type": "NEW",
    "chassisNumber": "9BWZZZ377VT'$(date +%s)'",
    "vehicleBrand": "Volkswagen",
    "vehicleModel": "Gol 1.0",
    "vehicleYear": 2024,
    "vehicleColor": "Branco",
    "ownerName": "João Teste",
    "ownerDocument": "12345678900"
  }')

ORDER_ID=$(echo $RESPONSE | jq -r '.orderId')
test_case "Criar ordem NEW" "201" "$RESPONSE"
echo "   Order ID: $ORDER_ID"
echo ""

# Teste 2: Idempotência
echo -e "${YELLOW}2. Testando idempotência...${NC}"
IDEM_KEY="TEST-IDEM-$(date +%s)"
RESPONSE1=$(curl -s -X POST $BASE_URL/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEM_KEY" \
  -d '{
    "type": "NEW",
    "chassisNumber": "ABC'$(date +%s)'",
    "ownerName": "Teste Idem",
    "ownerDocument": "11111111111"
  }')

ORDER_ID1=$(echo $RESPONSE1 | jq -r '.orderId')

sleep 1

RESPONSE2=$(curl -s -X POST $BASE_URL/orders \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEM_KEY" \
  -d '{
    "type": "NEW",
    "chassisNumber": "ABC'$(date +%s)'",
    "ownerName": "Teste Idem",
    "ownerDocument": "11111111111"
  }')

ORDER_ID2=$(echo $RESPONSE2 | jq -r '.orderId')

if [ "$ORDER_ID1" == "$ORDER_ID2" ]; then
  echo -e "${GREEN}✅ Idempotência funcionando${NC}"
else
  echo -e "${RED}❌ Idempotência FALHOU${NC}"
fi
echo ""

# Teste 3: Aguardar processamento assíncrono
echo -e "${YELLOW}3. Aguardando processamento assíncrono (15s)...${NC}"
for i in {15..1}; do
  echo -ne "   ⏳ $i segundos...\r"
  sleep 1
done
echo -e "${GREEN}   ✅ Aguardado!              ${NC}"
echo ""

# Teste 4: Verificar audit trail
echo -e "${YELLOW}4. Verificando audit trail...${NC}"
EVENT_ID="evt-$ORDER_ID"
TRAIL=$(curl -s $BASE_URL/audit/trail/$ORDER_ID)
TOTAL=$(echo $TRAIL | jq -r '.totalEvents')

if [ "$TOTAL" -gt 0 ]; then
  echo -e "${GREEN}✅ Audit trail encontrado ($TOTAL eventos)${NC}"
else
  echo -e "${RED}❌ Audit trail vazio${NC}"
fi
echo ""

# Teste 5: Verificar integridade
echo -e "${YELLOW}5. Verificando integridade do blockchain...${NC}"
VERIFY=$(curl -s $BASE_URL/audit/verify/$EVENT_ID)
VALID=$(echo $VERIFY | jq -r '.valid')

if [ "$VALID" == "true" ]; then
  echo -e "${GREEN}✅ Blockchain íntegro${NC}"
else
  echo -e "${RED}❌ Blockchain comprometido${NC}"
fi
echo ""

# Resumo
echo "======================================"
echo -e "${GREEN}🎉 Testes concluídos!${NC}"
echo ""
echo "📊 URLs úteis:"
echo "   Order:        $BASE_URL/orders/$ORDER_ID"
echo "   Audit Trail:  $BASE_URL/audit/trail/$ORDER_ID"
echo "   Verify:       $BASE_URL/audit/verify/$EVENT_ID"
```

**Salvar como:** `scripts/test-api.sh`

**Executar:**
```bash
chmod +x scripts/test-api.sh
./scripts/test-api.sh
```

---

## 📊 Valores de Teste Variados

### Marcas e Modelos Brasileiros

```json
// Volkswagen
{"brand": "Volkswagen", "model": "Gol 1.0", "year": 2024, "color": "Branco"}
{"brand": "Volkswagen", "model": "Polo 1.0 TSI", "year": 2023, "color": "Prata"}

// Chevrolet
{"brand": "Chevrolet", "model": "Onix Plus 1.0", "year": 2024, "color": "Preto"}
{"brand": "Chevrolet", "model": "Tracker LT 1.0", "year": 2023, "color": "Vermelho"}

// Fiat
{"brand": "Fiat", "model": "Argo Drive 1.0", "year": 2024, "color": "Azul"}
{"brand": "Fiat", "model": "Mobi Like 1.0", "year": 2023, "color": "Verde"}

// Hyundai
{"brand": "Hyundai", "model": "HB20S 1.0", "year": 2024, "color": "Cinza"}
{"brand": "Hyundai", "model": "Creta Action 1.6", "year": 2023, "color": "Branco"}

// Renault
{"brand": "Renault", "model": "Kwid Zen 1.0", "year": 2024, "color": "Laranja"}
{"brand": "Renault", "model": "Sandero Stepway", "year": 2023, "color": "Bege"}
```

### Números de Chassi (VIN) Válidos

```
9BWZZZ377VT004251  // VW Gol
9BWAB05U8BP123456  // Chevrolet Onix
9BFZE54H09M123789  // Fiat Argo
9BD15842AA0012345  // Honda Civic
9BWHE21J0B4123456  // Hyundai HB20
9BFBR81K0JG123456  // Renault Kwid
```

### Números de RENAVAM

```
12345678901
98765432109
11223344556
55667788990
77788899900
33344455566
```

### Placas Mercosul

```
ABC1D23
BRA2E34
DEF3G45
GHI4J56
JKL5M67
MNO6P78
```

---

**Pronto! Use esses casos para testar toda a API! 🚀**
