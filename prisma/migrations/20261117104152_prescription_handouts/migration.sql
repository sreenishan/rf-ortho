-- AlterTable
ALTER TABLE "prescriptions" ADD COLUMN     "handouts" JSONB NOT NULL DEFAULT '[]';
