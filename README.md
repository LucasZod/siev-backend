# SIEV Backend - Sistema Integrado de Emplacamento Veicular

Backend do SIEV desenvolvido com NestJS seguindo princípios de DDD, Clean Architecture e SOLID.

## Status do Projeto

✅ **Módulo Auth (OAuth2) - IMPLEMENTADO E FUNCIONAL**

### Funcionalidades Implementadas

#### 1. Módulos Foundation
- ✅ ConfigModule com validação Zod
- ✅ LoggerService estruturado com correlationId
- ✅ PrismaModule com PostgreSQL adapter
- ✅ RedisModule para cache e idempotência
- ✅ HttpExceptionFilter global
- ✅ CorrelationIdInterceptor

#### 2. Módulo Auth (OAuth2 Client Credentials)
- ✅ Endpoint `POST /oauth/token`
- ✅ Autenticação JWT
- ✅ Guards de autenticação (JwtAuthGuard)
- ✅ Guards de escopo (ScopesGuard)
- ✅ Decorators (@Public, @Scopes, @CurrentUser)
- ✅ Repositório de clientes
- ✅ 3 tipos de clientes: GOVERNMENT, CREDENTIALED, ADMIN

## Stack Tecnológica

- **Runtime**: Node.js + NestJS 11
- **Database**: PostgreSQL 16 (via Docker)
- **ORM**: Prisma 7.4.2 com adapter-pg
- **Cache**: Redis 7 (via Docker)
- **Auth**: JWT + Passport
- **Validation**: class-validator + Zod
- **Storage**: MinIO (via Docker)
- **Messaging**: PubSub Emulator (via Docker)

## Pré-requisitos

- Node.js >= 18
- Docker e Docker Compose
- pnpm

## Instalação e Execução

### 1. Instalar dependências

```bash
pnpm install
```

### 2. Subir infraestrutura (Docker)

```bash
docker compose up -d
```

Isso irá subir:
- PostgreSQL (porta 5432)
- Redis (porta 6379)
- MinIO (portas 9000, 9001)
- PubSub Emulator (porta 8085)

### 3. Configurar variáveis de ambiente

As variáveis já estão configuradas no arquivo `.env` para desenvolvimento local.

### 4. Executar migrations e seed

```bash
pnpm prisma:migrate
pnpm prisma:seed
```

### 5. Iniciar aplicação

```bash
pnpm start:dev
```

A aplicação estará disponível em: `http://localhost:3000`

## Testando a API

### Obter Token OAuth

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "client_credentials",
    "client_id": "detran-portal",
    "client_secret": "secret123"
  }'
```

**Resposta esperada:**

```json
{
  "access_token": "eyJhbGci...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "orders:create orders:read vehicles:read"
}
```

### Clientes de Teste (Seed)

| Client ID | Secret | Tipo | Escopos |
|-----------|--------|------|---------|
| `detran-portal` | `secret123` | GOVERNMENT | orders:create, orders:read, vehicles:read |
| `estampador-001` | `secret123` | CREDENTIALED | orders:read, orders:update, evidences:upload |
| `admin-panel` | `secret123` | ADMIN | orders:*, clients:*, audit:read, reports:read, companies:* |

### Acessar Endpoints Protegidos

```bash
curl http://localhost:3000 \
  -H "Authorization: Bearer SEU_TOKEN_AQUI"
```

### Testar Autenticação Inválida

```bash
# Sem token - retorna 401
curl http://localhost:3000

# Token inválido - retorna 401
curl http://localhost:3000 \
  -H "Authorization: Bearer token_invalido"

# Credenciais erradas - retorna 401
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "client_credentials",
    "client_id": "detran-portal",
    "client_secret": "senha_errada"
  }'
```

## Scripts Úteis

```bash
# Desenvolvimento
pnpm start:dev

# Build
pnpm build

# Produção
pnpm start:prod

# Testes
pnpm test

# Prisma
pnpm prisma:migrate      # Criar/aplicar migrations
pnpm prisma:generate     # Gerar Prisma Client
pnpm prisma:studio       # Interface visual do banco
pnpm prisma:seed         # Popular banco com dados de teste

# Lint & Format
pnpm lint
pnpm format
```

## Estrutura do Projeto

```
src/
├── auth/                           # Módulo de autenticação
│   ├── application/
│   │   ├── ports/                  # Interfaces (repository ports)
│   │   ├── strategies/             # Passport strategies
│   │   └── use-cases/              # Casos de uso (IssueToken)
│   ├── domain/
│   │   └── entities/               # Entidades de domínio
│   ├── infra/
│   │   └── repositories/           # Implementação dos repositórios
│   └── presentation/
│       ├── controllers/            # Controllers HTTP
│       ├── decorators/             # Decorators customizados
│       ├── dto/                    # DTOs
│       └── guards/                 # Guards de autenticação
├── shared/                         # Módulos compartilhados
│   ├── config/                     # Configuração e validação de env
│   ├── filters/                    # Exception filters globais
│   ├── logger/                     # Logger estruturado + correlation
│   ├── prisma/                     # Prisma service
│   └── redis/                      # Redis service
└── main.ts                         # Bootstrap da aplicação

prisma/
├── migrations/                     # Migrations versionadas
├── schema.prisma                   # Schema do banco
└── seed.ts                         # Script de seed
```

## Próximos Módulos (Roadmap)

De acordo com o PROJECT.md, os próximos módulos a serem implementados são:

1. **Módulo 2 - Credenciamento (Companies/Operators)**
2. **Módulo 3 - Orders (Core)**
3. **Módulo 4 - Allocation (RWA + seed público)**
4. **Módulo 5 - Payments + Split + Ledger Financeiro**
5. **Módulo 6 - Validation + Evidências**
6. **Módulo 7 - Completion + Gate do CRLV-e**
7. **Módulo 8 - Audit Ledger (imutável)**
8. **Módulo 9 - KPIs**

## Observações Importantes

- Logs estruturados em JSON para observabilidade
- Correlation ID em todas as requisições HTTP
- Guards globais de autenticação e escopo
- Validação automática de DTOs
- Exception filter global para tratamento de erros padronizado
- Seed automático para ambiente de desenvolvimento

## Ferramentas de Desenvolvimento

- **Prisma Studio**: `pnpm prisma:studio` (interface visual do banco)
- **MinIO Console**: http://localhost:9001 (usuário: minio, senha: minio123)
- **Arquivo test.http**: Requisições HTTP de teste no VS Code

## 📚 Documentação Técnica Completa

Acesse a **[documentação detalhada](./docs/)** para entender profundamente cada módulo:

### 🔐 [Módulo Auth - Documentação Completa](./docs/AUTH_MODULE_DOCUMENTATION.md)

Documentação técnica completa com:
- ✅ Explicação de cada função e método
- ✅ Diagramas de fluxo de autenticação
- ✅ Arquitetura DDD detalhada (Domain, Application, Infrastructure, Presentation)
- ✅ Exemplos práticos de uso
- ✅ Conceitos de segurança implementados
- ✅ Guia de testes

**Perfeito para:**
- Novos desenvolvedores entrando no projeto
- Code review e auditoria de código
- Entender padrões arquiteturais utilizados
- Aprender sobre OAuth2, JWT, Guards, Decorators, etc.

---

**Status**: ✅ Módulo Auth totalmente funcional e testado
**Próximo passo**: Aguardando aprovação para continuar com os demais módulos
