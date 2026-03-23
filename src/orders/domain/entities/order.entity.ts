export enum ORDER_STATUS {
  PENDING = 'PENDING',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  AWAITING_PAYMENT = 'AWAITING_PAYMENT',
  PAID = 'PAID',
  VALIDATING = 'VALIDATING',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum ORDER_TYPE {
  NEW = 'NEW',
  REPLACEMENT = 'REPLACEMENT',
  SECOND_COPY = 'SECOND_COPY',
  TRANSFER = 'TRANSFER'
}

export interface OrderStateHistoryEntry {
  status: ORDER_STATUS
  timestamp: Date
  changedBy?: string
  notes?: string
}

export interface Order {
  id: string

  externalRequestId?: string
  idempotencyKey?: string
  dedupKey?: string

  type: ORDER_TYPE
  status: ORDER_STATUS

  chassisNumber: string
  renavam?: string
  vehicleBrand?: string
  vehicleModel?: string
  vehicleYear?: number
  vehicleColor?: string

  currentPlate?: string

  ownerName: string
  ownerDocument: string
  ownerEmail?: string
  ownerPhone?: string

  companyId?: string
  allocationSeed?: string
  allocationWeight?: number
  allocatedAt?: Date

  paymentIntentId?: string
  paymentAmount?: number
  paidAt?: Date

  validatedAt?: Date
  validationNotes?: string

  crlveDocumentId?: string
  crlveIssuedAt?: Date

  stateHistory?: OrderStateHistoryEntry[]

  createdAt: Date
  updatedAt: Date
  createdBy?: string
  updatedBy?: string

  cancelledAt?: Date
  cancelledBy?: string
  cancellationReason?: string
}
