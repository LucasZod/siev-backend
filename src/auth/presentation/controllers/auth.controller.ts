import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common'
import { TokenRequestDto } from '../dto/token-request.dto'
import { TokenResponseDto } from '../dto/token-response.dto'
import { IssueTokenUseCase } from '../../application/use-cases/issue-token.use-case'
import { Public } from '../decorators/public.decorator'

@Controller('oauth')
export class AuthController {
  constructor(private readonly issueTokenUseCase: IssueTokenUseCase) {}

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
}
