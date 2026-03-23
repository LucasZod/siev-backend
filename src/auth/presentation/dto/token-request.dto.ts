import { IsString, IsEnum } from 'class-validator'

export class TokenRequestDto {
  @IsEnum(['client_credentials'])
  grant_type: string

  @IsString()
  client_id: string

  @IsString()
  client_secret: string
}
