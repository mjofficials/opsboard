-- AlterTable
ALTER TABLE "organization_members" ADD COLUMN     "invite_expires_at" TIMESTAMP(3);

-- Invites that are already waiting get a full week from now, instead of expiring at once
UPDATE "organization_members" SET "invite_expires_at" = (now() AT TIME ZONE 'UTC') + INTERVAL '7 days' WHERE "status" = 'PENDING';
