-- CreateEnum
CREATE TYPE "policy_type" AS ENUM ('INDIVIDUAL', 'FLOATER', 'CORPORATE', 'GOVERNMENT');

-- CreateTable
CREATE TABLE "patient_insurance" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "insurer" TEXT NOT NULL,
    "tpa" TEXT,
    "policy_number" TEXT NOT NULL,
    "member_id_no" TEXT,
    "policy_holder_name" TEXT NOT NULL,
    "policy_type" "policy_type" NOT NULL DEFAULT 'INDIVIDUAL',
    "valid_from" DATE NOT NULL,
    "valid_to" DATE NOT NULL,
    "sum_insured" INTEGER NOT NULL,
    "room_rent_limit" INTEGER,
    "copay_pct" INTEGER,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "patient_insurance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_insurance_clinic_id_patient_id_idx" ON "patient_insurance"("clinic_id", "patient_id");

-- AddForeignKey
ALTER TABLE "patient_insurance" ADD CONSTRAINT "patient_insurance_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_insurance" ADD CONSTRAINT "patient_insurance_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
