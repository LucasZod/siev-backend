# 📚 Documentação Completa do Módulo Auth

## 📋 Índice

1. [Visão Geral](#visão-geral)
2. [Estrutura de Pastas](#estrutura-de-pastas)
3. [Domain Layer](#domain-layer)
4. [Application Layer](#application-layer)
5. [Infrastructure Layer](#infrastructure-layer)
6. [Presentation Layer](#presentation-layer)
7. [Fluxo de Autenticação](#fluxo-de-autenticação)

---

## 🎯 Visão Geral

O módulo Auth implementa **OAuth2 Client Credentials** seguindo princípios de **Clean Architecture** e **DDD (Domain-Driven Design)**. Ele é responsável por:

- ✅ Emitir tokens JWT para clientes autenticados
- ✅ Validar credenciais (client_id + client_secret)
- ✅ Proteger rotas com guards de autenticação
- ✅ Controlar acesso por escopos (scopes)
- ✅ Registrar última utilização do cliente

---

## 📁 Estrutura de Pastas

```
src/auth/
├── domain/                    # Camada de Domínio (regras de negócio puras)
│   └── entities/
│       └── client.entity.ts   # Entidade Client + Enums
│
├── application/               # Camada de Aplicação (casos de uso)
│   ├── ports/                 # Interfaces (contratos)
│   │   └── client.repository.port.ts
│   ├── strategies/            # Estratégias Passport
│   │   └── jwt.strategy.ts
│   └── use-cases/             # Casos de uso
│       └── issue-token.use-case.ts
│
├── infra/                     # Camada de Infraestrutura (implementações)
│   └── repositories/
│       └── client.repository.ts
│
├── presentation/              # Camada de Apresentação (controllers, DTOs, guards)
│   ├── controllers/
│   │   └── auth.controller.ts
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   ├── public.decorator.ts
│   │   └── scopes.decorator.ts
│   ├── dto/
│   │   ├── token-request.dto.ts
│   │   └── token-response.dto.ts
│   └── guards/
│       ├── jwt-auth.guard.ts
│       └── scopes.guard.ts
│
└── auth.module.ts             # Módulo principal
```

---

## 🏛️ Domain Layer

### 📄 `client.entity.ts`

Define a entidade de domínio `Client` e os enums relacionados.

#### **Enum: ClientStatus**

```typescript
export enum ClientStatus {
  ACTIVE = 'ACTIVE',       // Cliente ativo, pode autenticar
  SUSPENDED = 'SUSPENDED', // Cliente suspenso temporariamente
  REVOKED = 'REVOKED'      // Cliente revogado permanentemente
}
```

**Finalidade**: Controlar o status de acesso do cliente ao sistema.

---

#### **Enum: ClientType**

```typescript
export enum ClientType {
  GOVERNMENT = 'GOVERNMENT',       // Portal/App Detran (cliente do governo)
  CREDENTIALED = 'CREDENTIALED',   // Estampadores credenciados
  ADMIN = 'ADMIN'                  // Painel administrativo
}
```

**Finalidade**: Classificar o tipo de cliente para diferentes níveis de acesso e escopos.

---

#### **Interface: Client**

```typescript
export interface Client {
  id: string              // ID único do cliente (UUID)
  clientId: string        // Identificador público do cliente
  secretHash: string      // Hash bcrypt do client_secret
  name: string            // Nome do cliente/empresa
  description?: string    // Descrição opcional
  type: ClientType        // Tipo do cliente (GOVERNMENT, CREDENTIALED, ADMIN)
  status: ClientStatus    // Status atual (ACTIVE, SUSPENDED, REVOKED)
  scopes: string[]        // Lista de permissões (ex: ['orders:create', 'orders:read'])
  createdAt: Date         // Data de criação
  updatedAt: Date         // Data de atualização
  createdBy?: string      // Quem criou
  updatedBy?: string      // Quem atualizou
  lastUsedAt?: Date       // Última vez que o cliente autenticou
}
```

**Finalidade**: Representar a entidade de domínio Client com todas suas propriedades e relacionamentos.

---

## 🎯 Application Layer

### 📄 `ports/client.repository.port.ts`

Define o **contrato (interface)** que o repositório de clientes deve implementar.

#### **Interface: IClientRepository**

```typescript
export interface IClientRepository {
  findByClientId(clientId: string): Promise<Client | null>
  updateLastUsedAt(id: string): Promise<void>
}
```

**Métodos:**

1. **`findByClientId(clientId: string)`**
   - **O que faz**: Busca um cliente pelo seu `clientId`
   - **Retorno**: `Client | null` (cliente encontrado ou null)
   - **Uso**: Usado na validação de credenciais

2. **`updateLastUsedAt(id: string)`**
   - **O que faz**: Atualiza o campo `lastUsedAt` do cliente
   - **Retorno**: `void` (não retorna nada)
   - **Uso**: Registra quando o cliente fez login

#### **Constante: CLIENT_REPOSITORY**

```typescript
export const CLIENT_REPOSITORY = Symbol('CLIENT_REPOSITORY')
```

**Finalidade**: Token de injeção de dependência do NestJS. Permite trocar a implementação sem modificar o código.

---

### 📄 `strategies/jwt.strategy.ts`

Implementa a **estratégia Passport JWT** para validação de tokens.

#### **Interface: JwtPayload**

```typescript
export interface JwtPayload {
  sub: string        // Subject (ID do cliente)
  clientId: string   // ID público do cliente
  type: string       // Tipo do cliente
  scopes: string[]   // Escopos de permissão
}
```

**Finalidade**: Define a estrutura do payload dentro do token JWT.

---

#### **Classe: JwtStrategy**

```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy)
```

**Herda de**: `PassportStrategy(Strategy)` do passport-jwt

**Construtor:**

```typescript
constructor(private readonly configService: ConfigService) {
  const secret = configService.get<string>('JWT_SECRET')
  if (!secret) {
    throw new Error('JWT_SECRET is not configured')
  }

  super({
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    ignoreExpiration: false,
    secretOrKey: secret
  })
}
```

**O que faz:**
1. Pega o `JWT_SECRET` do ConfigService
2. Valida se existe, senão lança erro
3. Configura a estratégia JWT:
   - **`jwtFromRequest`**: Extrai o token do header `Authorization: Bearer <token>`
   - **`ignoreExpiration: false`**: Rejeita tokens expirados
   - **`secretOrKey`**: Chave secreta para validar a assinatura do token

---

**Método: validate()**

```typescript
async validate(payload: JwtPayload) {
  return {
    id: payload.sub,
    clientId: payload.clientId,
    type: payload.type,
    scopes: payload.scopes
  }
}
```

**O que faz:**
- Chamado automaticamente pelo Passport após validar o token
- Recebe o payload decodificado do JWT
- Retorna o objeto `user` que será anexado ao `request.user`
- **Importante**: Se retornar `null` ou lançar exceção, a requisição é rejeitada com 401

---

### 📄 `use-cases/issue-token.use-case.ts`

Implementa o **caso de uso principal**: emitir um token JWT.

#### **Interface: IssueTokenInput**

```typescript
export interface IssueTokenInput {
  clientId: string
  clientSecret: string
}
```

**Finalidade**: Define os dados de entrada necessários para emitir um token.

---

#### **Interface: IssueTokenOutput**

```typescript
export interface IssueTokenOutput {
  accessToken: string
  tokenType: string
  expiresIn: number
  scope: string
}
```

**Finalidade**: Define o formato da resposta ao emitir um token.

---

#### **Classe: IssueTokenUseCase**

```typescript
@Injectable()
export class IssueTokenUseCase
```

**Construtor:**

```typescript
constructor(
  @Inject(CLIENT_REPOSITORY)
  private readonly clientRepository: IClientRepository,
  private readonly jwtService: JwtService,
  private readonly configService: ConfigService,
  private readonly logger: LoggerService
) {
  this.logger.setContext(IssueTokenUseCase.name)
}
```

**Dependências injetadas:**
1. **`clientRepository`**: Para buscar o cliente no banco
2. **`jwtService`**: Para criar o token JWT
3. **`configService`**: Para pegar configurações (tempo de expiração)
4. **`logger`**: Para registrar logs estruturados

---

**Método Principal: execute()**

```typescript
async execute(input: IssueTokenInput): Promise<IssueTokenOutput> {
  const client = await this.validateClient(input.clientId, input.clientSecret)
  const token = await this.generateToken(client)
  await this.updateLastUsed(client.id)

  this.logger.log('Token issued successfully', {
    clientId: input.clientId,
    clientType: client.type
  })

  return token
}
```

**Fluxo:**
1. **Valida as credenciais** do cliente
2. **Gera o token JWT** com os dados do cliente
3. **Atualiza `lastUsedAt`** no banco
4. **Registra log** de sucesso
5. **Retorna o token** gerado

---

**Método Privado: validateClient()**

```typescript
private async validateClient(clientId: string, clientSecret: string) {
  const client = await this.clientRepository.findByClientId(clientId)

  if (!client) {
    this.logger.warn('Client not found', { clientId })
    throw new UnauthorizedException('Invalid client credentials')
  }

  if (client.status !== ClientStatus.ACTIVE) {
    this.logger.warn('Client is not active', {
      clientId,
      status: client.status
    })
    throw new UnauthorizedException('Client is not active')
  }

  const isValidSecret = await bcrypt.compare(clientSecret, client.secretHash)

  if (!isValidSecret) {
    this.logger.warn('Invalid client secret', { clientId })
    throw new UnauthorizedException('Invalid client credentials')
  }

  return client
}
```

**O que faz:**
1. **Busca o cliente** no repositório pelo `clientId`
2. **Valida se existe**: Se não, lança `UnauthorizedException`
3. **Valida se está ativo**: Se não (SUSPENDED/REVOKED), lança erro
4. **Compara o secret**: Usa bcrypt para verificar a senha
5. **Retorna o cliente** validado

**Segurança:**
- Usa `bcrypt.compare()` para comparar hashes de forma segura
- Registra warnings em logs para auditoria de tentativas inválidas
- Mensagem de erro genérica "Invalid client credentials" para evitar information disclosure

---

**Método Privado: generateToken()**

```typescript
private async generateToken(client: any): Promise<IssueTokenOutput> {
  const expiresIn = parseInt(this.configService.get<string>('JWT_EXPIRES_IN', '3600'))

  const payload = {
    sub: client.id,
    clientId: client.clientId,
    type: client.type,
    scopes: client.scopes
  }

  const accessToken = await this.jwtService.signAsync(payload, {
    expiresIn
  })

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn,
    scope: client.scopes.join(' ')
  }
}
```

**O que faz:**
1. **Pega o tempo de expiração** da configuração (padrão: 3600s = 1h)
2. **Cria o payload JWT** com:
   - `sub`: ID único do cliente
   - `clientId`: Identificador público
   - `type`: Tipo do cliente
   - `scopes`: Lista de permissões
3. **Assina o token** usando `jwtService.signAsync()`
4. **Retorna o objeto** no formato OAuth2

---

**Método Privado: updateLastUsed()**

```typescript
private async updateLastUsed(clientId: string): Promise<void> {
  try {
    await this.clientRepository.updateLastUsedAt(clientId)
  } catch (error) {
    this.logger.error('Failed to update last used at', error.stack, {
      clientId
    })
  }
}
```

**O que faz:**
- Atualiza o campo `lastUsedAt` do cliente
- **Não falha o login** se der erro (wrapped em try/catch)
- Apenas registra o erro no log para investigação posterior

---

## 🏗️ Infrastructure Layer

### 📄 `repositories/client.repository.ts`

Implementa o repositório concreto que se conecta ao banco de dados via Prisma.

#### **Classe: ClientRepository**

```typescript
@Injectable()
export class ClientRepository implements IClientRepository
```

**Implementa**: `IClientRepository` (porta definida na camada de aplicação)

**Construtor:**

```typescript
constructor(private readonly prisma: PrismaService) {}
```

**Dependência:** `PrismaService` para acessar o banco de dados.

---

**Método: findByClientId()**

```typescript
async findByClientId(clientId: string): Promise<Client | null> {
  const client = await this.prisma.client.findUnique({
    where: { clientId }
  })

  if (!client) return null

  return {
    id: client.id,
    clientId: client.clientId,
    secretHash: client.secretHash,
    name: client.name,
    description: client.description || undefined,
    type: client.type as ClientType,
    status: client.status as ClientStatus,
    scopes: client.scopes,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt,
    createdBy: client.createdBy || undefined,
    updatedBy: client.updatedBy || undefined,
    lastUsedAt: client.lastUsedAt || undefined
  }
}
```

**O que faz:**
1. **Busca no banco** usando `prisma.client.findUnique()`
2. **Retorna null** se não encontrar
3. **Mapeia os dados** do Prisma para a entidade de domínio
4. **Converte tipos** (Prisma → Domain)
5. **Trata campos opcionais** (`|| undefined`)

**Por que o mapeamento?**
- Desacopla o domínio da infraestrutura
- Permite trocar o ORM sem afetar o domínio
- Garante que os tipos do domínio sejam respeitados

---

**Método: updateLastUsedAt()**

```typescript
async updateLastUsedAt(id: string): Promise<void> {
  await this.prisma.client.update({
    where: { id },
    data: { lastUsedAt: new Date() }
  })
}
```

**O que faz:**
- Atualiza o campo `lastUsedAt` do cliente com a data/hora atual
- Usado para registrar quando o cliente fez login

---

## 🎨 Presentation Layer

### 📄 `controllers/auth.controller.ts`

Expõe os endpoints HTTP da API.

#### **Classe: AuthController**

```typescript
@Controller('oauth')
export class AuthController
```

**Rota base**: `/oauth`

**Construtor:**

```typescript
constructor(private readonly issueTokenUseCase: IssueTokenUseCase) {}
```

**Dependência:** `IssueTokenUseCase` para executar a lógica de negócio.

---

**Endpoint: POST /oauth/token**

```typescript
@Public()
@Post('token')
@HttpCode(HttpStatus.OK)
async token(@Body() dto: TokenRequestDto): Promise<TokenResponseDto> {
  const result = await this.issueTokenUseCase.execute({
    clientId: dto.client_id,
    clientSecret: dto.client_secret
  })

  return {
    access_token: result.accessToken,
    token_type: result.tokenType,
    expires_in: result.expiresIn,
    scope: result.scope
  }
}
```

**Decorators:**
- **`@Public()`**: Marca o endpoint como público (não requer autenticação)
- **`@Post('token')`**: Define como POST em `/oauth/token`
- **`@HttpCode(HttpStatus.OK)`**: Retorna 200 OK (não 201 Created)

**Fluxo:**
1. Recebe o DTO validado com `client_id` e `client_secret`
2. Chama o caso de uso `IssueTokenUseCase`
3. Mapeia a resposta para o formato OAuth2
4. Retorna o token JWT

**Formato OAuth2:**
```json
{
  "access_token": "eyJhbGci...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "orders:create orders:read"
}
```

---

### 📄 `dto/token-request.dto.ts`

Define e valida o corpo da requisição.

#### **Classe: TokenRequestDto**

```typescript
export class TokenRequestDto {
  @IsEnum(['client_credentials'])
  grant_type: string

  @IsString()
  client_id: string

  @IsString()
  client_secret: string
}
```

**Validações:**
- **`grant_type`**: Deve ser exatamente `'client_credentials'` (OAuth2 spec)
- **`client_id`**: Deve ser uma string não vazia
- **`client_secret`**: Deve ser uma string não vazia

**Executado por**: `ValidationPipe` global no `main.ts`

---

### 📄 `dto/token-response.dto.ts`

Define o formato da resposta.

#### **Classe: TokenResponseDto**

```typescript
export class TokenResponseDto {
  access_token: string
  token_type: string
  expires_in: number
  scope: string
}
```

**Finalidade**: Garante que a resposta segue o padrão OAuth2.

---

### 📄 `decorators/public.decorator.ts`

Marca endpoints que não requerem autenticação.

#### **Constante: IS_PUBLIC_KEY**

```typescript
export const IS_PUBLIC_KEY = 'isPublic'
```

**Finalidade**: Chave de metadata usada pelo guard.

---

#### **Decorator: @Public()**

```typescript
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)
```

**Como funciona:**
1. Usa `SetMetadata()` do NestJS
2. Anexa metadata `isPublic: true` ao handler
3. O `JwtAuthGuard` lê essa metadata e pula a autenticação

**Exemplo de uso:**
```typescript
@Public()
@Post('token')
async token() { ... }
```

---

### 📄 `decorators/scopes.decorator.ts`

Define quais escopos são necessários para acessar um endpoint.

#### **Constante: SCOPES_KEY**

```typescript
export const SCOPES_KEY = 'scopes'
```

**Finalidade**: Chave de metadata usada pelo `ScopesGuard`.

---

#### **Decorator: @Scopes()**

```typescript
export const Scopes = (...scopes: string[]) => SetMetadata(SCOPES_KEY, scopes)
```

**Como funciona:**
1. Aceita uma lista de escopos necessários
2. Anexa metadata `scopes: ['order:create', 'orders:read']`
3. O `ScopesGuard` valida se o usuário tem ao menos um dos escopos

**Exemplo de uso:**
```typescript
@Scopes('orders:create', 'orders:update')
@Post('orders')
async createOrder() { ... }
```

---

### 📄 `decorators/current-user.decorator.ts`

Extrai o usuário autenticado da requisição.

#### **Decorator: @CurrentUser()**

```typescript
export const CurrentUser = createParamDecorator((data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest()
  return request.user
})
```

**Como funciona:**
1. Usa `createParamDecorator()` do NestJS
2. Acessa o contexto de execução HTTP
3. Retorna `request.user` (injetado pelo `JwtAuthGuard`)

**Exemplo de uso:**
```typescript
@Get('profile')
async getProfile(@CurrentUser() user: any) {
  return { id: user.id, clientId: user.clientId }
}
```

---

### 📄 `guards/jwt-auth.guard.ts`

Protege as rotas verificando se há um token JWT válido.

#### **Classe: JwtAuthGuard**

```typescript
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt')
```

**Herda de**: `AuthGuard('jwt')` do `@nestjs/passport`

**Construtor:**

```typescript
constructor(private reflector: Reflector) {
  super()
}
```

**Dependência:** `Reflector` para ler metadata dos endpoints.

---

**Método: canActivate()**

```typescript
canActivate(context: ExecutionContext) {
  const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
    context.getHandler(),
    context.getClass()
  ])

  if (isPublic) {
    return true
  }

  return super.canActivate(context)
}
```

**Fluxo:**
1. **Lê a metadata `IS_PUBLIC_KEY`** do endpoint
2. **Se for público** (`@Public()`), permite acesso imediato
3. **Se não for público**, chama `super.canActivate()` que:
   - Extrai o token do header `Authorization`
   - Valida a assinatura do JWT
   - Decodifica o payload
   - Chama `JwtStrategy.validate()`
   - Anexa o resultado em `request.user`

**Quando rejeita:**
- Token ausente → 401 Unauthorized
- Token inválido ou expirado → 401 Unauthorized
- Assinatura incorreta → 401 Unauthorized

---

### 📄 `guards/scopes.guard.ts`

Valida se o usuário tem os escopos necessários.

#### **Classe: ScopesGuard**

```typescript
@Injectable()
export class ScopesGuard implements CanActivate
```

**Construtor:**

```typescript
constructor(private reflector: Reflector) {}
```

**Dependência:** `Reflector` para ler metadata.

---

**Método: canActivate()**

```typescript
canActivate(context: ExecutionContext): boolean {
  const requiredScopes = this.reflector.getAllAndOverride<string[]>(
    SCOPES_KEY,
    [context.getHandler(), context.getClass()]
  )

  if (!requiredScopes || requiredScopes.length === 0) {
    return true
  }

  const { user } = context.switchToHttp().getRequest()

  if (!user || !user.scopes) {
    throw new ForbiddenException('Insufficient permissions')
  }

  const hasScope = requiredScopes.some((scope) => user.scopes.includes(scope))

  if (!hasScope) {
    throw new ForbiddenException('Insufficient permissions')
  }

  return true
}
```

**Fluxo:**
1. **Lê os escopos requeridos** da metadata (`@Scopes()`)
2. **Se não houver escopos**, permite acesso (sem restrição)
3. **Pega o usuário** de `request.user` (já injetado pelo `JwtAuthGuard`)
4. **Valida se o usuário existe** e tem escopos
5. **Verifica se tem ao menos um escopo** necessário (`some()`)
6. **Se não tiver**, lança `ForbiddenException` (403)

**Diferença entre 401 e 403:**
- **401 Unauthorized**: Não autenticado (sem token ou token inválido)
- **403 Forbidden**: Autenticado mas sem permissão (escopo insuficiente)

---

### 📄 `auth.module.ts`

Configura e registra todos os componentes do módulo Auth.

#### **Classe: AuthModule**

```typescript
@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: parseInt(configService.get<string>('JWT_EXPIRES_IN', '3600'))
        }
      })
    })
  ],
  controllers: [AuthController],
  providers: [
    IssueTokenUseCase,
    JwtStrategy,
    {
      provide: CLIENT_REPOSITORY,
      useClass: ClientRepository
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard
    },
    {
      provide: APP_GUARD,
      useClass: ScopesGuard
    }
  ],
  exports: [JwtStrategy]
})
export class AuthModule {}
```

**Imports:**
1. **`PassportModule`**: Habilita estratégias Passport no NestJS
2. **`JwtModule.registerAsync()`**: Configura JWT de forma assíncrona
   - Pega `JWT_SECRET` do ConfigService
   - Define tempo de expiração (padrão: 3600s)

**Controllers:**
- **`AuthController`**: Expõe o endpoint `/oauth/token`

**Providers:**
1. **`IssueTokenUseCase`**: Caso de uso de emissão de token
2. **`JwtStrategy`**: Estratégia de validação de JWT
3. **`CLIENT_REPOSITORY`**: Token de DI que aponta para `ClientRepository`
4. **`APP_GUARD` (JwtAuthGuard)**: Guard global de autenticação
5. **`APP_GUARD` (ScopesGuard)**: Guard global de escopos

**Exports:**
- **`JwtStrategy`**: Exportado para outros módulos usarem

**Ordem de execução dos Guards:**
1. `JwtAuthGuard` executa primeiro (valida token)
2. `ScopesGuard` executa depois (valida permissões)

---

## 🔄 Fluxo de Autenticação

### 1️⃣ **Obter Token (POST /oauth/token)**

```
Cliente                  Controller              Use Case              Repository
  │                         │                       │                      │
  │  POST /oauth/token      │                       │                      │
  │─────────────────────────>                       │                      │
  │  { client_id,           │                       │                      │
  │    client_secret }      │                       │                      │
  │                         │                       │                      │
  │                         │  execute(input)       │                      │
  │                         │──────────────────────>│                      │
  │                         │                       │                      │
  │                         │                       │ findByClientId()     │
  │                         │                       │─────────────────────>│
  │                         │                       │                      │
  │                         │                       │<─────────────────────│
  │                         │                       │  Client              │
  │                         │                       │                      │
  │                         │                       │ (valida credenciais) │
  │                         │                       │ (gera JWT)           │
  │                         │                       │                      │
  │                         │                       │ updateLastUsedAt()   │
  │                         │                       │─────────────────────>│
  │                         │                       │                      │
  │                         │<──────────────────────│                      │
  │                         │  { accessToken, ... } │                      │
  │                         │                       │                      │
  │<─────────────────────────                       │                      │
  │  200 OK                 │                       │                      │
  │  { access_token, ... }  │                       │                      │
```

---

### 2️⃣ **Acessar Rota Protegida**

```
Cliente              JwtAuthGuard          JwtStrategy          ScopesGuard
  │                      │                       │                    │
  │  GET /orders         │                       │                    │
  │  Authorization:      │                       │                    │
  │  Bearer <token>      │                       │                    │
  │──────────────────────>                       │                    │
  │                      │                       │                    │
  │                      │ canActivate()         │                    │
  │                      │ (extrai token)        │                    │
  │                      │                       │                    │
  │                      │ validate(payload)     │                    │
  │                      │──────────────────────>│                    │
  │                      │                       │                    │
  │                      │<──────────────────────│                    │
  │                      │ { id, clientId,       │                    │
  │                      │   type, scopes }      │                    │
  │                      │                       │                    │
  │                      │ (anexa em request.user)                    │
  │                      │                       │                    │
  │                      │                       │ canActivate()      │
  │                      │                       │ (valida escopos)   │
  │                      │                       │───────────────────>│
  │                      │                       │                    │
  │                      │                       │<───────────────────│
  │                      │                       │ true               │
  │                      │                       │                    │
  │<─────────────────────────────────────────────────────────────────│
  │  200 OK              │                       │                    │
  │  { data }            │                       │                    │
```

---

## 🔐 Segurança Implementada

### ✅ Proteções

1. **Bcrypt para senhas**: `client_secret` armazenado com hash bcrypt (salt=10)
2. **JWT com assinatura**: Tokens assinados com `HS256` e `JWT_SECRET`
3. **Expiração de tokens**: Tokens expiram após 1 hora (configurável)
4. **Status de clientes**: Clientes SUSPENDED/REVOKED não podem autenticar
5. **Guards globais**: Todas as rotas protegidas por padrão (exceto `@Public()`)
6. **Logs de auditoria**: Tentativas de login inválidas são registradas
7. **Mensagens genéricas**: Não revela se o `client_id` existe ou não
8. **Validação de DTO**: Entrada validada antes de chegar no controller

### 🚫 O que NÃO está implementado (para produção)

1. **Rate limiting**: Sem proteção contra brute force
2. **Refresh tokens**: Sem renovação de tokens
3. **Token blacklist**: Tokens revogados não são invalidados
4. **2FA/MFA**: Sem autenticação de dois fatores
5. **IP whitelist**: Sem restrição por IP

---

## 📊 Exemplo Completo de Uso

### **1. Obter Token**

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "client_credentials",
    "client_id": "detran-portal",
    "client_secret": "secret123"
  }'
```

**Resposta:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "orders:create orders:read vehicles:read"
}
```

---

### **2. Usar Token em Requisição Protegida**

```bash
curl http://localhost:3000/orders \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Headers da requisição:**
```
GET /orders HTTP/1.1
Authorization: Bearer eyJhbGci...
```

**Request object dentro do controller:**
```typescript
{
  user: {
    id: "129e8b69-fc1c-4e7d-8fb4-fd86d8f688ea",
    clientId: "detran-portal",
    type: "GOVERNMENT",
    scopes: ["orders:create", "orders:read", "vehicles:read"]
  },
  correlationId: "abc123..."
}
```

---

## 🎓 Conceitos Importantes

### **Ports & Adapters (Hexagonal Architecture)**

```
Use Case ────> IClientRepository (Port/Interface)
                       ↑
                       │ implementa
                       │
               ClientRepository (Adapter/Implementação)
```

**Vantagens:**
- Desacoplamento: Domínio não depende de infraestrutura
- Testabilidade: Mock da interface nos testes
- Flexibilidade: Troca de ORM sem afetar domínio

---

### **Dependency Injection (DI)**

```typescript
// Token de injeção
export const CLIENT_REPOSITORY = Symbol('CLIENT_REPOSITORY')

// Registro no módulo
{
  provide: CLIENT_REPOSITORY,
  useClass: ClientRepository
}

// Uso no use case
constructor(
  @Inject(CLIENT_REPOSITORY)
  private readonly clientRepository: IClientRepository
) {}
```

**Vantagens:**
- Inversão de controle
- Facilita testes (mock do token)
- Single Responsibility Principle

---

### **Guards vs Interceptors**

| Tipo | Quando executa | Finalidade |
|------|----------------|------------|
| **Guard** | Antes do handler | Autorização/Autenticação |
| **Interceptor** | Antes e depois | Transformação, logging |

**Ordem de execução:**
```
Request → Middleware → Guard → Interceptor → Handler → Interceptor → Response
```

---

## 🧪 Testando o Módulo

### **Teste Unitário do Use Case**

```typescript
describe('IssueTokenUseCase', () => {
  let useCase: IssueTokenUseCase
  let mockRepository: jest.Mocked<IClientRepository>

  beforeEach(() => {
    mockRepository = {
      findByClientId: jest.fn(),
      updateLastUsedAt: jest.fn()
    }

    useCase = new IssueTokenUseCase(
      mockRepository,
      mockJwtService,
      mockConfig,
      mockLogger
    )
  })

  it('deve emitir token para credenciais válidas', async () => {
    mockRepository.findByClientId.mockResolvedValue({
      id: '123',
      clientId: 'test',
      status: ClientStatus.ACTIVE,
      secretHash: await bcrypt.hash('secret', 10),
      // ...
    })

    const result = await useCase.execute({
      clientId: 'test',
      clientSecret: 'secret'
    })

    expect(result.accessToken).toBeDefined()
    expect(mockRepository.updateLastUsedAt).toHaveBeenCalled()
  })
})
```

---

## 🎯 Conclusão

O módulo Auth implementa:

✅ **OAuth2 Client Credentials Flow** completo
✅ **Clean Architecture** com separação clara de camadas
✅ **Segurança robusta** com bcrypt + JWT
✅ **Autorização granular** com escopos
✅ **Auditoria** com logs estruturados
✅ **Testabilidade** com DI e ports/adapters

**Próximos módulos** reutilizarão esses guards e decorators para proteger suas rotas! 🚀
