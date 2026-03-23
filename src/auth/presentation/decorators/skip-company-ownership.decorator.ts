import { SetMetadata } from '@nestjs/common'

export const SKIP_COMPANY_OWNERSHIP_KEY = 'skipCompanyOwnership'
export const SkipCompanyOwnership = () => SetMetadata(SKIP_COMPANY_OWNERSHIP_KEY, true)
