-- CreateTable
CREATE TABLE "audit_ledger" (
    "id" TEXT NOT NULL,
    "eventId" VARCHAR(255) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "aggregateId" VARCHAR(255) NOT NULL,
    "aggregateType" VARCHAR(100) NOT NULL,
    "eventData" JSONB NOT NULL,
    "eventHash" VARCHAR(64) NOT NULL,
    "previousHash" VARCHAR(64),
    "blockHash" VARCHAR(64) NOT NULL,
    "blockNumber" BIGINT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_checkpoints" (
    "id" TEXT NOT NULL,
    "checkpointDate" TIMESTAMP(3) NOT NULL,
    "startBlockNumber" BIGINT NOT NULL,
    "endBlockNumber" BIGINT NOT NULL,
    "totalBlocks" INTEGER NOT NULL,
    "rootHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_checkpoints_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audit_ledger_eventId_key" ON "audit_ledger"("eventId");

-- CreateIndex
CREATE INDEX "audit_ledger_eventId_idx" ON "audit_ledger"("eventId");

-- CreateIndex
CREATE INDEX "audit_ledger_eventType_idx" ON "audit_ledger"("eventType");

-- CreateIndex
CREATE INDEX "audit_ledger_aggregateId_idx" ON "audit_ledger"("aggregateId");

-- CreateIndex
CREATE INDEX "audit_ledger_blockNumber_idx" ON "audit_ledger"("blockNumber");

-- CreateIndex
CREATE INDEX "audit_ledger_occurredAt_idx" ON "audit_ledger"("occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "audit_checkpoints_checkpointDate_key" ON "audit_checkpoints"("checkpointDate");

-- CreateIndex
CREATE INDEX "audit_checkpoints_checkpointDate_idx" ON "audit_checkpoints"("checkpointDate");
