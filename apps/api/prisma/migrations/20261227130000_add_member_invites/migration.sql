-- Adds the invitation columns to organization_members.
--
-- Some databases already have these changes from `prisma db push`, so every step
-- is skipped when it has already been applied.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "MemberStatus" AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Members that predate the status column had already joined, so they are ACCEPTED.
-- The default for new rows is PENDING. Existing statuses are left alone.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'organization_members' AND column_name = 'status'
  ) THEN
    ALTER TABLE "organization_members" ADD COLUMN "status" "MemberStatus" NOT NULL DEFAULT 'ACCEPTED';
    ALTER TABLE "organization_members" ALTER COLUMN "status" SET DEFAULT 'PENDING';
  END IF;
END $$;

-- AlterTable: email is required, so fill it from the linked user first
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "email" TEXT;
UPDATE "organization_members" m SET "email" = u."email" FROM "users" u WHERE m."user_id" = u."id" AND m."email" IS NULL;
ALTER TABLE "organization_members" ALTER COLUMN "email" SET NOT NULL;

ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "invite_token" TEXT;

-- Pending invitations are not linked to a user yet
ALTER TABLE "organization_members" ALTER COLUMN "user_id" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "organization_members_invite_token_key" ON "organization_members"("invite_token");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "organization_members_email_organization_id_key" ON "organization_members"("email", "organization_id");
