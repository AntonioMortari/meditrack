-- AlterTable
ALTER TABLE "DoseEvent"
  ADD COLUMN "administeredById" TEXT,
  ADD COLUMN "note" TEXT,
  ADD COLUMN "skipReason" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "DoseEvent_prescriptionId_scheduledFor_key" ON "DoseEvent"("prescriptionId", "scheduledFor");

-- AddForeignKey
ALTER TABLE "DoseEvent" ADD CONSTRAINT "DoseEvent_administeredById_fkey" FOREIGN KEY ("administeredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
