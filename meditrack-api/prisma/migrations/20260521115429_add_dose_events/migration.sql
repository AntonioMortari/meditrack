-- CreateTable
CREATE TABLE "DoseEvent" (
    "id" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "administeredAt" TIMESTAMP(3),
    "prescriptionId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoseEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DoseEvent_residentId_idx" ON "DoseEvent"("residentId");

-- CreateIndex
CREATE INDEX "DoseEvent_prescriptionId_idx" ON "DoseEvent"("prescriptionId");

-- CreateIndex
CREATE INDEX "DoseEvent_scheduledFor_idx" ON "DoseEvent"("scheduledFor");

-- AddForeignKey
ALTER TABLE "DoseEvent" ADD CONSTRAINT "DoseEvent_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseEvent" ADD CONSTRAINT "DoseEvent_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE CASCADE ON UPDATE CASCADE;
