import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { LoggerService } from '../logger/logger.service'
import { createHash } from 'crypto'

export interface AllocationCandidate {
  id: string
  legalName: string
  weight: number
}

export interface AllocationResult {
  companyId: string
  companyName: string
  allocationSeed: string
  allocationWeight: number
  totalCandidates: number
  totalWeight: number
}

@Injectable()
export class AllocatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService
  ) {}

  /**
   * Busca estampadores elegíveis para alocação
   */
  async getEligibleStampers(): Promise<AllocationCandidate[]> {
    const companies = await this.prisma.company.findMany({
      where: {
        type: 'STAMPER',
        status: 'ACTIVE',
        weight: { gt: 0 }
      },
      select: {
        id: true,
        legalName: true,
        weight: true
      },
      orderBy: {
        legalName: 'asc' // Ordem estável para determinismo
      }
    })

    return companies.map((c) => ({
      id: c.id,
      legalName: c.legalName,
      weight: c.weight || 1 // Fallback para 1 se null
    }))
  }

  /**
   * Gera seed público para auditabilidade
   * Formato: YYYY-MM-DD:{hash_do_dia}
   */
  generatePublicSeed(): string {
    const today = new Date()
    const dateStr = today.toISOString().split('T')[0] // YYYY-MM-DD

    // Hash do dia para garantir que seed muda diariamente
    const dayHash = createHash('sha256').update(`${dateStr}:siev:allocation`).digest('hex').substring(0, 16)

    return `${dateStr}:${dayHash}`
  }

  /**
   * Algoritmo RWA (Random Weighted Allocation)
   *
   * Dado um seed público e lista de candidatos com pesos,
   * seleciona um candidato de forma determinística mas proporcional ao peso.
   *
   * Exemplo:
   * - Empresa A: weight=10 (33.3% chance)
   * - Empresa B: weight=15 (50% chance)
   * - Empresa C: weight=5  (16.7% chance)
   *
   * @param candidates Lista de candidatos
   * @param seed Seed público (auditável)
   * @param orderId ID da ordem (para unicidade no seed)
   */
  selectByRWA(candidates: AllocationCandidate[], seed: string, orderId: string): AllocationCandidate {
    if (candidates.length === 0) {
      throw new Error('No eligible stampers found for allocation')
    }

    if (candidates.length === 1) {
      return candidates[0]
    }

    // 1. Calcular peso total
    const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0)

    // 2. Gerar número pseudo-aleatório determinístico
    // Hash(seed + orderId) para garantir unicidade por ordem
    const hash = createHash('sha256').update(`${seed}:${orderId}`).digest('hex')

    // Converter primeiros 8 caracteres do hash em número decimal
    const randomInt = parseInt(hash.substring(0, 8), 16)

    // Normalizar para [0, totalWeight)
    const randomValue = randomInt % totalWeight

    // 3. Weighted selection
    let cumulativeWeight = 0
    for (const candidate of candidates) {
      cumulativeWeight += candidate.weight
      if (randomValue < cumulativeWeight) {
        return candidate
      }
    }

    // Fallback (nunca deve acontecer matematicamente)
    return candidates[candidates.length - 1]
  }

  /**
   * Aloca ordem para estampador usando RWA
   */
  async allocateOrder(orderId: string): Promise<AllocationResult> {
    // 1. Buscar candidatos elegíveis
    const candidates = await this.getEligibleStampers()

    if (candidates.length === 0) {
      throw new Error('No eligible stampers available for allocation')
    }

    // 2. Gerar seed público
    const seed = this.generatePublicSeed()

    // 3. Selecionar usando RWA
    const selected = this.selectByRWA(candidates, seed, orderId)

    // 4. Calcular estatísticas
    const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0)

    this.logger.log(
      `Allocator: Order ${orderId} allocated to ${selected.legalName} ` +
        `(weight: ${selected.weight}/${totalWeight}, seed: ${seed})`
    )

    return {
      companyId: selected.id,
      companyName: selected.legalName,
      allocationSeed: seed,
      allocationWeight: selected.weight,
      totalCandidates: candidates.length,
      totalWeight
    }
  }

  /**
   * Verifica se alocação é válida (auditoria)
   * Recalcula a alocação com o seed original e verifica se bate
   */
  async verifyAllocation(
    orderId: string,
    expectedCompanyId: string,
    originalSeed: string
  ): Promise<{ valid: boolean; actualCompanyId?: string; reason?: string }> {
    try {
      // Buscar candidatos elegíveis (na data do seed)
      const candidates = await this.getEligibleStampers()

      if (candidates.length === 0) {
        return {
          valid: false,
          reason: 'No eligible stampers found for verification'
        }
      }

      // Reexecutar algoritmo RWA com seed original
      const selected = this.selectByRWA(candidates, originalSeed, orderId)

      if (selected.id === expectedCompanyId) {
        return { valid: true }
      }

      return {
        valid: false,
        actualCompanyId: selected.id,
        reason: `Expected ${expectedCompanyId} but RWA selected ${selected.id}`
      }
    } catch (error) {
      return {
        valid: false,
        reason: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Estatísticas de alocação (para métricas)
   */
  async getAllocationStats(startDate: Date, endDate: Date) {
    const orders = await this.prisma.order.findMany({
      where: {
        allocatedAt: {
          gte: startDate,
          lte: endDate
        },
        companyId: { not: null }
      },
      select: {
        companyId: true,
        company: {
          select: {
            legalName: true,
            weight: true
          }
        }
      }
    })

    // Agrupar por empresa
    const groupedByCompany = orders.reduce(
      (acc, order) => {
        if (!order.companyId) return acc

        if (!acc[order.companyId]) {
          acc[order.companyId] = {
            companyId: order.companyId,
            companyName: order.company?.legalName || 'Unknown',
            weight: order.company?.weight || 0,
            totalAllocated: 0
          }
        }

        acc[order.companyId].totalAllocated++
        return acc
      },
      {} as Record<
        string,
        {
          companyId: string
          companyName: string
          weight: number
          totalAllocated: number
        }
      >
    )

    const stats = Object.values(groupedByCompany)
    const totalOrders = orders.length
    const totalWeight = stats.reduce((sum, s) => sum + s.weight, 0)

    return {
      period: {
        start: startDate,
        end: endDate
      },
      totalOrders,
      companies: stats.map((s) => ({
        ...s,
        expectedPercentage: totalWeight > 0 ? (s.weight / totalWeight) * 100 : 0,
        actualPercentage: totalOrders > 0 ? (s.totalAllocated / totalOrders) * 100 : 0
      }))
    }
  }
}
