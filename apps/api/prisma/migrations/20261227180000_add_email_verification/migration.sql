-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_verification_expires_at" TIMESTAMP(3),
ADD COLUMN     "email_verification_hash" TEXT,
ADD COLUMN     "email_verified_at" TIMESTAMP(3);

-- Accounts from before this check existed count as confirmed, so nobody is locked out
UPDATE "users" SET "email_verified_at" = "created_at";

-- CreateIndex
CREATE UNIQUE INDEX "users_email_verification_hash_key" ON "users"("email_verification_hash");
