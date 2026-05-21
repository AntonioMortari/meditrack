-- CreateTable
CREATE TABLE "Prescription" (
    "id" TEXT NOT NULL,
    "drug" TEXT NOT NULL,
    "drugIcon" TEXT NOT NULL DEFAULT 'pill',
    "dose" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "times" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'Ativa',
    "notes" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "residentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Prescription_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "Resident"("id") ON DELETE CASCADE ON UPDATE CASCADE;
