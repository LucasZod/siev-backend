import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import * as bcrypt from 'bcrypt'
import 'dotenv/config'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('Starting seed...')

  // Hash da senha "secret123"
  const secretHash = await bcrypt.hash('secret123', 10)

  const governmentClient = await prisma.client.upsert({
    where: { clientId: 'detran-portal' },
    update: {},
    create: {
      clientId: 'detran-portal',
      secretHash,
      name: 'Portal Detran/DF',
      description: 'Cliente oficial do portal do Detran/DF',
      type: 'GOVERNMENT',
      status: 'ACTIVE',
      scopes: ['orders:create', 'orders:read', 'vehicles:read'],
      createdBy: 'seed'
    }
  })

  console.log('Created government client:', governmentClient.clientId)

  const credentialedClient = await prisma.client.upsert({
    where: { clientId: 'estampador-001' },
    update: {},
    create: {
      clientId: 'estampador-001',
      secretHash,
      name: 'Estampador Exemplo Ltda',
      description: 'Empresa estampadora credenciada',
      type: 'CREDENTIALED',
      status: 'ACTIVE',
      scopes: ['orders:read', 'orders:update', 'evidences:upload'],
      createdBy: 'seed'
    }
  })

  console.log('Created credentialed client:', credentialedClient.clientId)

  // Cliente Admin (Painel administrativo)
  const adminClient = await prisma.client.upsert({
    where: { clientId: 'admin-panel' },
    update: {},
    create: {
      clientId: 'admin-panel',
      secretHash,
      name: 'Painel Administrativo',
      description: 'Painel admin para Detran/SEFAZ/TCDF',
      type: 'ADMIN',
      status: 'ACTIVE',
      scopes: ['orders:*', 'clients:*', 'audit:read', 'reports:read', 'companies:*'],
      createdBy: 'seed'
    }
  })

  console.log('Created admin client:', adminClient.clientId)

  // ============================================================
  // USERS SEED
  // ============================================================

  // Hash da senha "password123"
  const passwordHash = await bcrypt.hash('password123', 10)

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@detran.df.gov.br' },
    update: {},
    create: {
      email: 'admin@detran.df.gov.br',
      passwordHash,
      name: 'Administrador Sistema',
      role: 'ADMIN',
      status: 'ACTIVE',
      createdBy: 'seed'
    }
  })

  console.log('Created admin user:', adminUser.email)

  const operatorUser = await prisma.user.upsert({
    where: { email: 'operador@detran.df.gov.br' },
    update: {},
    create: {
      email: 'operador@detran.df.gov.br',
      passwordHash,
      name: 'Operador Sistema',
      role: 'OPERATOR',
      status: 'ACTIVE',
      createdBy: 'seed'
    }
  })

  console.log('Created operator user:', operatorUser.email)

  const auditorUser = await prisma.user.upsert({
    where: { email: 'auditor@tcdf.gov.br' },
    update: {},
    create: {
      email: 'auditor@tcdf.gov.br',
      passwordHash,
      name: 'Auditor TCDF',
      role: 'AUDITOR',
      status: 'ACTIVE',
      createdBy: 'seed'
    }
  })

  console.log('Created auditor user:', auditorUser.email)

  // ============================================================
  // COMPANIES SEED
  // ============================================================

  const stamper1 = await prisma.company.upsert({
    where: { cnpj: '12345678000190' },
    update: {},
    create: {
      cnpj: '12345678000190',
      legalName: 'Estamparia Exemplo Ltda',
      tradeName: 'Estamparia Exemplo',
      stateRegistration: '1234567890',
      type: 'STAMPER',
      status: 'ACTIVE',
      postalCode: '70000000',
      street: 'SIG Quadra 1',
      number: '100',
      neighborhood: 'Setor de Indústrias Gráficas',
      city: 'Brasília',
      state: 'DF',
      latitude: -15.7942,
      longitude: -47.8822,
      phone: '6133334444',
      email: 'contato@estampariaexemplo.com.br',
      responsiblePerson: 'João Silva',
      weight: 10,
      clientId: credentialedClient.id,
      createdBy: 'seed',
      approvedAt: new Date(),
      approvedBy: 'seed'
    }
  })

  console.log('Created stamper company:', stamper1.legalName)

  const stamper2 = await prisma.company.upsert({
    where: { cnpj: '98765432000110' },
    update: {},
    create: {
      cnpj: '98765432000110',
      legalName: 'Placas DF Ltda',
      tradeName: 'Placas DF',
      stateRegistration: '9876543210',
      type: 'STAMPER',
      status: 'ACTIVE',
      postalCode: '71000000',
      street: 'SIA Trecho 3',
      number: '200',
      neighborhood: 'Setor de Indústria e Abastecimento',
      city: 'Brasília',
      state: 'DF',
      latitude: -15.8048,
      longitude: -47.9332,
      phone: '6199998888',
      email: 'contato@placasdf.com.br',
      responsiblePerson: 'Maria Santos',
      weight: 15,
      createdBy: 'seed',
      approvedAt: new Date(),
      approvedBy: 'seed'
    }
  })

  console.log('Created stamper company:', stamper2.legalName)

  const supplier1 = await prisma.company.upsert({
    where: { cnpj: '11223344000155' },
    update: {},
    create: {
      cnpj: '11223344000155',
      legalName: 'Fornecedora de Blanks Brasil Ltda',
      tradeName: 'Blanks Brasil',
      type: 'SUPPLIER',
      status: 'ACTIVE',
      city: 'São Paulo',
      state: 'SP',
      phone: '1133335555',
      email: 'contato@blanksbrasil.com.br',
      responsiblePerson: 'Pedro Oliveira',
      createdBy: 'seed',
      approvedAt: new Date(),
      approvedBy: 'seed'
    }
  })

  console.log('Created supplier company:', supplier1.legalName)

  const pendingCompany = await prisma.company.upsert({
    where: { cnpj: '55667788000199' },
    update: {},
    create: {
      cnpj: '55667788000199',
      legalName: 'Nova Estamparia Pendente Ltda',
      tradeName: 'Estamparia Pendente',
      type: 'STAMPER',
      status: 'PENDING',
      city: 'Brasília',
      state: 'DF',
      phone: '6188887777',
      email: 'contato@pendente.com.br',
      responsiblePerson: 'Ana Costa',
      weight: 5,
      createdBy: 'seed'
    }
  })

  console.log('Created pending company:', pendingCompany.legalName)

  // ============================================================
  // COMPANY USERS SEED (usuários de empresa)
  // ============================================================

  const companyUser1 = await prisma.user.upsert({
    where: { email: 'gerente@estampariaexemplo.com.br' },
    update: {},
    create: {
      email: 'gerente@estampariaexemplo.com.br',
      passwordHash,
      name: 'Gerente Estamparia Exemplo',
      role: 'COMPANY_USER',
      status: 'ACTIVE',
      companyId: stamper1.id,
      createdBy: 'seed'
    }
  })

  console.log('Created company user:', companyUser1.email)

  // ============================================================
  // ORDERS SEED
  // ============================================================

  const order1 = await prisma.order.upsert({
    where: { id: '550e8400-e29b-41d4-a716-446655440001' },
    update: {},
    create: {
      id: '550e8400-e29b-41d4-a716-446655440001',
      externalRequestId: 'DETRAN-REQ-001',
      type: 'NEW',
      status: 'ASSIGNED',
      chassisNumber: '9BWZZZ377VT004251',
      renavam: '12345678901',
      vehicleBrand: 'Volkswagen',
      vehicleModel: 'Gol',
      vehicleYear: 2024,
      vehicleColor: 'Branco',
      ownerName: 'João da Silva',
      ownerDocument: '12345678900',
      ownerEmail: 'joao@email.com',
      ownerPhone: '61999999999',
      companyId: stamper1.id,
      allocationSeed: 'seed-2024-01-01',
      allocationWeight: 10,
      allocatedAt: new Date(),
      stateHistory: [
        {
          status: 'PENDING',
          timestamp: new Date(Date.now() - 3600000),
          changedBy: 'seed',
          notes: 'Order created'
        },
        {
          status: 'ASSIGNED',
          timestamp: new Date(),
          changedBy: 'system',
          notes: 'Allocated to Estamparia Exemplo Ltda'
        }
      ],
      createdBy: 'seed'
    }
  })

  console.log('Created order:', order1.id)

  const order2 = await prisma.order.upsert({
    where: { id: '550e8400-e29b-41d4-a716-446655440002' },
    update: {},
    create: {
      id: '550e8400-e29b-41d4-a716-446655440002',
      type: 'REPLACEMENT',
      status: 'PENDING',
      chassisNumber: '9BWZZZ377VT004252',
      renavam: '98765432109',
      vehicleBrand: 'Chevrolet',
      vehicleModel: 'Onix',
      vehicleYear: 2023,
      vehicleColor: 'Prata',
      currentPlate: 'ABC1D23',
      ownerName: 'Maria Santos',
      ownerDocument: '98765432100',
      ownerEmail: 'maria@email.com',
      ownerPhone: '61988888888',
      stateHistory: [
        {
          status: 'PENDING',
          timestamp: new Date(),
          changedBy: 'seed',
          notes: 'Order created - awaiting allocation'
        }
      ],
      createdBy: 'seed'
    }
  })

  console.log('Created order:', order2.id)

  // ============================================================
  // OUTBOX EVENTS SEED (demonstração do fluxo)
  // ============================================================

  const event1Id = 'evt-' + order1.id
  const event2Id = 'evt-' + order2.id

  const outboxEvent1 = await prisma.outboxEvent.upsert({
    where: { eventId: event1Id },
    update: {},
    create: {
      eventId: event1Id,
      eventType: 'ORDER_CREATED',
      aggregateId: order1.id,
      aggregateType: 'ORDER',
      payload: {
        eventId: event1Id,
        type: 'ORDER_CREATED',
        occurredAt: order1.createdAt.toISOString(),
        correlationId: order1.externalRequestId || order1.id,
        version: 1,
        data: {
          orderId: order1.id,
          type: order1.type,
          status: order1.status,
          chassisNumber: order1.chassisNumber,
          ownerDocument: order1.ownerDocument,
          createdBy: order1.createdBy,
          createdAt: order1.createdAt.toISOString()
        }
      },
      status: 'SENT',
      sentAt: new Date()
    }
  })

  console.log('Created outbox event:', outboxEvent1.eventId)

  const outboxEvent2 = await prisma.outboxEvent.upsert({
    where: { eventId: event2Id },
    update: {},
    create: {
      eventId: event2Id,
      eventType: 'ORDER_CREATED',
      aggregateId: order2.id,
      aggregateType: 'ORDER',
      payload: {
        eventId: event2Id,
        type: 'ORDER_CREATED',
        occurredAt: order2.createdAt.toISOString(),
        correlationId: order2.id,
        version: 1,
        data: {
          orderId: order2.id,
          type: order2.type,
          status: order2.status,
          chassisNumber: order2.chassisNumber,
          ownerDocument: order2.ownerDocument,
          createdBy: order2.createdBy,
          createdAt: order2.createdAt.toISOString()
        }
      },
      status: 'PENDING'
    }
  })

  console.log('Created outbox event:', outboxEvent2.eventId)

  // ============================================================
  // AUDIT LEDGER SEED (demonstração do blockchain)
  // ============================================================

  const crypto = await import('crypto')

  // Block 1 (Genesis)
  const event1Data = {
    orderId: order1.id,
    type: order1.type,
    status: order1.status,
    chassisNumber: order1.chassisNumber,
    ownerDocument: order1.ownerDocument,
    createdBy: order1.createdBy,
    createdAt: order1.createdAt.toISOString()
  }

  const event1Hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(event1Data, Object.keys(event1Data).sort()))
    .digest('hex')

  const block1Hash = crypto.createHash('sha256').update(`${event1Hash}:genesis`).digest('hex')

  const auditBlock1 = await prisma.auditLedger.upsert({
    where: { eventId: event1Id },
    update: {},
    create: {
      eventId: event1Id,
      eventType: 'ORDER_CREATED',
      aggregateId: order1.id,
      aggregateType: 'ORDER',
      eventData: event1Data,
      eventHash: event1Hash,
      previousHash: null,
      blockHash: block1Hash,
      blockNumber: BigInt(1),
      occurredAt: order1.createdAt
    }
  })

  console.log('Created audit block 1:', auditBlock1.blockNumber.toString())

  // Block 2 (chained from block 1)
  const event2Data = {
    orderId: order2.id,
    type: order2.type,
    status: order2.status,
    chassisNumber: order2.chassisNumber,
    ownerDocument: order2.ownerDocument,
    createdBy: order2.createdBy,
    createdAt: order2.createdAt.toISOString()
  }

  const event2Hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(event2Data, Object.keys(event2Data).sort()))
    .digest('hex')

  const block2Hash = crypto.createHash('sha256').update(`${event2Hash}:${block1Hash}`).digest('hex')

  const auditBlock2 = await prisma.auditLedger.upsert({
    where: { eventId: event2Id },
    update: {},
    create: {
      eventId: event2Id,
      eventType: 'ORDER_CREATED',
      aggregateId: order2.id,
      aggregateType: 'ORDER',
      eventData: event2Data,
      eventHash: event2Hash,
      previousHash: block1Hash,
      blockHash: block2Hash,
      blockNumber: BigInt(2),
      occurredAt: order2.createdAt
    }
  })

  console.log('Created audit block 2:', auditBlock2.blockNumber.toString())

  // ============================================================
  // AUDIT CHECKPOINT SEED
  // ============================================================

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const allHashes = `${block1Hash}${block2Hash}`
  const rootHash = crypto.createHash('sha256').update(allHashes).digest('hex')

  const checkpoint = await prisma.auditCheckpoint.upsert({
    where: { checkpointDate: today },
    update: {},
    create: {
      checkpointDate: today,
      startBlockNumber: BigInt(1),
      endBlockNumber: BigInt(2),
      totalBlocks: 2,
      rootHash
    }
  })

  console.log('Created audit checkpoint:', checkpoint.checkpointDate.toISOString().split('T')[0])

  console.log('\n✅ Seed completed successfully!')
  console.log('\n=== OAuth2 Clients ===')
  console.log('  client_id: detran-portal')
  console.log('  client_secret: secret123')
  console.log('\n  client_id: estampador-001')
  console.log('  client_secret: secret123')
  console.log('\n  client_id: admin-panel')
  console.log('  client_secret: secret123')
  console.log('\n=== Users ===')
  console.log('  email: admin@detran.df.gov.br')
  console.log('  password: password123')
  console.log('  role: ADMIN')
  console.log('\n  email: operador@detran.df.gov.br')
  console.log('  password: password123')
  console.log('  role: OPERATOR')
  console.log('\n  email: auditor@tcdf.gov.br')
  console.log('  password: password123')
  console.log('  role: AUDITOR')
  console.log('\n  email: gerente@estampariaexemplo.com.br')
  console.log('  password: password123')
  console.log('  role: COMPANY_USER')
  console.log('  company: Estamparia Exemplo Ltda')
  console.log('\n=== Companies ===')
  console.log('  CNPJ: 12345678000190')
  console.log('  Name: Estamparia Exemplo Ltda')
  console.log('  Type: STAMPER')
  console.log('  Status: ACTIVE')
  console.log('\n  CNPJ: 98765432000110')
  console.log('  Name: Placas DF Ltda')
  console.log('  Type: STAMPER')
  console.log('  Status: ACTIVE')
  console.log('\n  CNPJ: 11223344000155')
  console.log('  Name: Fornecedora de Blanks Brasil Ltda')
  console.log('  Type: SUPPLIER')
  console.log('  Status: ACTIVE')
  console.log('\n  CNPJ: 55667788000199')
  console.log('  Name: Nova Estamparia Pendente Ltda')
  console.log('  Type: STAMPER')
  console.log('  Status: PENDING')
  console.log('\n=== Orders ===')
  console.log('  ID: 550e8400-e29b-41d4-a716-446655440001')
  console.log('  Type: NEW')
  console.log('  Status: ASSIGNED')
  console.log('  Company: Estamparia Exemplo Ltda')
  console.log('  Owner: João da Silva')
  console.log('\n  ID: 550e8400-e29b-41d4-a716-446655440002')
  console.log('  Type: REPLACEMENT')
  console.log('  Status: PENDING')
  console.log('  Owner: Maria Santos')
  console.log('\n=== Outbox Events ===')
  console.log('  Event 1:', event1Id, '(SENT)')
  console.log('  Event 2:', event2Id, '(PENDING)')
  console.log('\n=== Audit Blockchain ===')
  console.log('  Block 1 (Genesis):', auditBlock1.blockNumber.toString())
  console.log('    Event:', event1Id)
  console.log('    Hash:', block1Hash.substring(0, 16) + '...')
  console.log('    Previous: null')
  console.log('\n  Block 2:', auditBlock2.blockNumber.toString())
  console.log('    Event:', event2Id)
  console.log('    Hash:', block2Hash.substring(0, 16) + '...')
  console.log('    Previous:', block1Hash.substring(0, 16) + '...')
  console.log('\n  Checkpoint:', today.toISOString().split('T')[0])
  console.log('    Blocks: 1-2')
  console.log('    Root Hash:', rootHash.substring(0, 16) + '...')
  console.log('\n=== API Endpoints ===')
  console.log('  POST   /orders (with Idempotency-Key header)')
  console.log('  GET    /orders')
  console.log('  GET    /orders/:id')
  console.log('  GET    /audit/verify/:eventId')
  console.log('  GET    /audit/trail/:orderId')
  console.log('  GET    /audit/verify-chain?start=1&end=100')
  console.log('  GET    /audit/status')
  console.log('\n=== Test Idempotency ===')
  console.log('  curl -X POST http://localhost:3000/orders \\')
  console.log('    -H "Content-Type: application/json" \\')
  console.log('    -H "Idempotency-Key: test-key-001" \\')
  console.log('    -d \'{"type":"NEW","chassisNumber":"9BWZZZ377VT004253",...}\'')
  console.log('\n=== Test Audit ===')
  console.log('  curl http://localhost:3000/audit/verify/' + event1Id)
  console.log('  curl http://localhost:3000/audit/trail/' + order1.id)
}

main()
  .catch((e) => {
    console.error('Error during seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
