-- AlterTable
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- Accounts created through the admin screen used a shared default password ("changeme123"):
-- force their owners to choose a new one.
UPDATE "User" SET "mustChangePassword" = true WHERE "email" NOT IN ('superadmin@meditrack.com', 'admin@meditrack.com') AND "role" IN ('ADMIN', 'SUPER_ADMIN');
