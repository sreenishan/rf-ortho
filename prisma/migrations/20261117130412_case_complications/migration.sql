-- AlterTable
ALTER TABLE "surgery_cases" ADD COLUMN     "complications" JSONB NOT NULL DEFAULT '[]';
