-- CreateEnum
CREATE TYPE "NotificationLevel" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- AlterTable
ALTER TABLE "app_accounts" ADD COLUMN     "advisor" VARCHAR(160),
ADD COLUMN     "countryOfResidence" VARCHAR(80),
ADD COLUMN     "dateOfBirth" VARCHAR(20),
ADD COLUMN     "kycStatus" "KycStatus" NOT NULL DEFAULT 'NOT_STARTED',
ADD COLUMN     "mobile" VARCHAR(40),
ADD COLUMN     "nationality" VARCHAR(80),
ADD COLUMN     "preferredLanguage" VARCHAR(40) NOT NULL DEFAULT 'English',
ADD COLUMN     "riskProfile" VARCHAR(60);

-- CreateTable
CREATE TABLE "app_notifications" (
    "id" UUID NOT NULL,
    "ownerId" UUID,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "level" "NotificationLevel" NOT NULL DEFAULT 'INFO',
    "createdBy" VARCHAR(160),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(6),

    CONSTRAINT "app_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "app_notifications_ownerId_readAt_idx" ON "app_notifications"("ownerId", "readAt");

-- CreateIndex
CREATE INDEX "app_notifications_createdAt_idx" ON "app_notifications"("createdAt");

-- AddForeignKey
ALTER TABLE "app_notifications" ADD CONSTRAINT "app_notifications_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "app_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
