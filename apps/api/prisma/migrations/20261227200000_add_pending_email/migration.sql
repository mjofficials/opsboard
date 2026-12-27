-- AlterTable
ALTER TABLE "users" ADD COLUMN     "pending_email" TEXT;

-- Changing an email address used to leave the old one on the person's memberships.
-- Skipped where the organization already has a row for the new address.
UPDATE "organization_members" m SET "email" = u."email"
FROM "users" u
WHERE m."user_id" = u."id" AND m."email" <> u."email"
  AND NOT EXISTS (
    SELECT 1 FROM "organization_members" other
    WHERE other."organization_id" = m."organization_id" AND other."email" = u."email"
  );
