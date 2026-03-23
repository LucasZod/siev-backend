# 📚 Documentação do SIEV Backend

Bem-vindo à documentação técnica completa do SIEV Backend.

## 📖 Índice de Documentações

### 🔐 Módulo Auth
**[AUTH_MODULE_DOCUMENTATION.md](./AUTH_MODULE_DOCUMENTATION.md)**

Documentação completa do módulo de autenticação OAuth2, incluindo:
- Visão geral da arquitetura
- Explicação detalhada de cada camada (Domain, Application, Infrastructure, Presentation)
- Descrição de cada função e método
- Fluxos de autenticação com diagramas
- Conceitos de segurança implementados
- Exemplos de uso e testes

---

## 🏗️ Estrutura do Projeto

```
siev-backend/
├── src/
│   ├── auth/              # Módulo de autenticação OAuth2
│   ├── shared/            # Módulos compartilhados (Config, Logger, Prisma, Redis)
│   ├── app.module.ts
│   └── main.ts
├── prisma/
│   ├── schema.prisma      # Schema do banco de dados
│   ├── migrations/        # Migrations versionadas
│   └── seed.ts            # Script de seed
├── docs/                  # Documentação técnica (VOCÊ ESTÁ AQUI)
├── test/                  # Testes E2E
└── README.md              # Guia de início rápido

```

## 🎯 Status de Implementação

- ✅ **Módulo Auth (OAuth2)** - Completo e documentado
- ⏳ **Módulo Credenciamento** - Aguardando aprovação
- ⏳ **Módulo Orders** - Aguardando aprovação
- ⏳ **Módulo Allocation** - Aguardando aprovação
- ⏳ **Módulo Payments** - Aguardando aprovação
- ⏳ **Módulo Validation** - Aguardando aprovação
- ⏳ **Módulo Completion** - Aguardando aprovação
- ⏳ **Módulo Audit Ledger** - Aguardando aprovação
- ⏳ **Módulo KPIs** - Aguardando aprovação

## 📝 Convenções de Código

### Arquitetura

O projeto segue **Clean Architecture** e **DDD (Domain-Driven Design)**:

```
module/
├── domain/           # Entidades, Value Objects, Regras de Negócio
├── application/      # Casos de Uso, Ports (Interfaces)
├── infra/           # Implementações (Repositórios, APIs Externas)
└── presentation/    # Controllers, DTOs, Guards, Decorators
```

### Nomenclatura

- **Entities**: `Client`, `Order`, `Payment`
- **Use Cases**: `IssueTokenUseCase`, `CreateOrderUseCase`
- **Repositories**: `ClientRepository`, `OrderRepository`
- **Controllers**: `AuthController`, `OrdersController`
- **DTOs**: `TokenRequestDto`, `CreateOrderDto`
- **Guards**: `JwtAuthGuard`, `ScopesGuard`
- **Decorators**: `@Public()`, `@Scopes()`, `@CurrentUser()`

### Estilo de Código

- ✅ Sem ponto e vírgula (semi: false)
- ✅ Aspas simples (singleQuote: true)
- ✅ 120 caracteres por linha
- ✅ 2 espaços de indentação
- ✅ Prettier + ESLint configurados

## 🧪 Testes

### Estrutura de Testes

```
src/
└── auth/
    ├── __tests__/
    │   ├── unit/
    │   │   ├── issue-token.use-case.spec.ts
    │   │   └── client.repository.spec.ts
    │   └── integration/
    │       └── auth.controller.spec.ts
    └── ...
```

### Rodar Testes

```bash
# Testes unitários
pnpm test

# Testes E2E
pnpm test:e2e

# Coverage
pnpm test:cov
```

## 🔍 Debugging

### Logs Estruturados

Todos os logs seguem o formato JSON estruturado:

```json
{
  "timestamp": "2026-03-04T17:49:52.922Z",
  "level": "info",
  "context": "IssueTokenUseCase",
  "message": "Token issued successfully",
  "correlationId": "abc123",
  "clientId": "detran-portal",
  "clientType": "GOVERNMENT"
}
```

### Correlation ID

Toda requisição HTTP recebe um `correlationId` único para rastreamento:

```bash
curl -H "x-correlation-id: my-custom-id" http://localhost:3000/...
```

## 📚 Recursos Adicionais

- [NestJS Documentation](https://docs.nestjs.com)
- [Prisma Documentation](https://www.prisma.io/docs)
- [OAuth2 RFC 6749](https://tools.ietf.org/html/rfc6749)
- [Clean Architecture by Uncle Bob](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Domain-Driven Design](https://martinfowler.com/bliki/DomainDrivenDesign.html)

## 🤝 Contribuindo

Ao adicionar novos módulos, siga o padrão:

1. Criar estrutura DDD (domain/application/infra/presentation)
2. Implementar ports & adapters
3. Adicionar testes unitários e de integração
4. Documentar no diretório `docs/`
5. Atualizar este README com o novo módulo

---

**Última atualização**: 2026-03-04
**Versão do projeto**: 0.0.1
