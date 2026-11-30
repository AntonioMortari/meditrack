-- AlterTable
ALTER TABLE "Resident"
  ADD COLUMN "birthDate" TIMESTAMP(3),
  ADD COLUMN "gender" TEXT,
  ADD COLUMN "allergies" TEXT,
  ADD COLUMN "caregiver" TEXT,
  ADD COLUMN "emergencyContact" TEXT,
  ADD COLUMN "emergencyPhone" TEXT,
  ADD COLUMN "notes" TEXT;

-- CreateTable
CREATE TABLE "RevokedToken" (
    "jti" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE INDEX "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");
