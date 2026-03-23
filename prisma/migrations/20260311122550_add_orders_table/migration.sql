-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_PAYMENT', 'PAID', 'VALIDATING', 'VALIDATION_FAILED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('NEW', 'REPLACEMENT', 'SECOND_COPY', 'TRANSFER');

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "externalRequestId" VARCHAR(255),
    "idempotencyKey" VARCHAR(255),
    "dedupKey" VARCHAR(255),
    "type" "OrderType" NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "chassisNumber" VARCHAR(17) NOT NULL,
    "renavam" VARCHAR(11),
    "vehicleBrand" VARCHAR(100),
    "vehicleModel" VARCHAR(100),
    "vehicleYear" INTEGER,
    "vehicleColor" VARCHAR(50),
    "currentPlate" VARCHAR(7),
    "ownerName" VARCHAR(255) NOT NULL,
    "ownerDocument" VARCHAR(14) NOT NULL,
    "ownerEmail" VARCHAR(255),
    "ownerPhone" VARCHAR(20),
    "companyId" TEXT,
    "allocationSeed" VARCHAR(255),
    "allocationWeight" INTEGER,
    "allocatedAt" TIMESTAMP(3),
    "paymentIntentId" VARCHAR(255),
    "paymentAmount" DECIMAL(10,2),
    "paidAt" TIMESTAMP(3),
    "validatedAt" TIMESTAMP(3),
    "validationNotes" TEXT,
    "crlveDocumentId" VARCHAR(255),
    "crlveIssuedAt" TIMESTAMP(3),
    "stateHistory" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" VARCHAR(100),
    "updatedBy" VARCHAR(100),
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" VARCHAR(100),
    "cancellationReason" TEXT,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "orders_externalRequestId_key" ON "orders"("externalRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotencyKey_key" ON "orders"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "orders_paymentIntentId_key" ON "orders"("paymentIntentId");

-- CreateIndex
CREATE INDEX "orders_externalRequestId_idx" ON "orders"("externalRequestId");

-- CreateIndex
CREATE INDEX "orders_idempotencyKey_idx" ON "orders"("idempotencyKey");

-- CreateIndex
CREATE INDEX "orders_dedupKey_idx" ON "orders"("dedupKey");

-- CreateIndex
CREATE INDEX "orders_chassisNumber_idx" ON "orders"("chassisNumber");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "orders_type_idx" ON "orders"("type");

-- CreateIndex
CREATE INDEX "orders_companyId_idx" ON "orders"("companyId");

-- CreateIndex
CREATE INDEX "orders_createdAt_idx" ON "orders"("createdAt");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
