-- CreateEnum
CREATE TYPE "Role" AS ENUM ('DOCTOR', 'ASSISTANT', 'FRONT_DESK');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "Side" AS ENUM ('LEFT', 'RIGHT', 'BILATERAL', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "Region" AS ENUM ('KNEE', 'HIP', 'SHOULDER', 'SPINE', 'HAND_WRIST', 'FOOT_ANKLE', 'TRAUMA');

-- CreateEnum
CREATE TYPE "AppointmentKind" AS ENUM ('WALK_IN', 'SCHEDULED', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('BOOKED', 'WAITING', 'IN_CONSULT', 'DONE', 'NO_SHOW', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EncounterStatus" AS ENUM ('DRAFT', 'SIGNED');

-- CreateEnum
CREATE TYPE "Modality" AS ENUM ('XRAY', 'MRI', 'CT', 'USG', 'REPORT', 'PHOTO', 'OTHER');

-- CreateEnum
CREATE TYPE "ImagingPhase" AS ENUM ('PRE_OP', 'POST_OP', 'WEEK_6', 'MONTH_3', 'MONTH_6', 'YEAR_1', 'OTHER');

-- CreateEnum
CREATE TYPE "SurgeryStatus" AS ENUM ('ADVISED', 'PRE_OP', 'SCHEDULED', 'DONE', 'FOLLOW_UP', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FollowUpKind" AS ENUM ('SUTURE_REMOVAL', 'WEEK_6', 'MONTH_3', 'MONTH_6', 'YEAR_1');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('DUE', 'REMINDED', 'DONE', 'MISSED');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'VIEW', 'SOFT_DELETE', 'PRINT', 'SHARE', 'EXPORT', 'LOGIN');

-- CreateTable
CREATE TABLE "clinics" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "hfr_id" TEXT,
    "letterhead" JSONB NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "role" "Role" NOT NULL,
    "hpr_id" TEXT,
    "registration_no" TEXT,
    "qualifications" TEXT,
    "signature_key" TEXT,
    "preferences" JSONB NOT NULL DEFAULT '{}',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "uhid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dob" DATE,
    "dob_is_estimated" BOOLEAN NOT NULL DEFAULT false,
    "sex" "Sex" NOT NULL,
    "mobile" TEXT NOT NULL,
    "alt_mobile" TEXT,
    "address" TEXT,
    "city" TEXT,
    "pincode" TEXT,
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "abha_number" TEXT,
    "abha_address" TEXT,
    "abha_linked_at" TIMESTAMP(3),
    "consent_notice_version" TEXT,
    "consent_treatment" BOOLEAN NOT NULL DEFAULT false,
    "consent_data_processing" BOOLEAN NOT NULL DEFAULT false,
    "consent_whatsapp" BOOLEAN NOT NULL DEFAULT false,
    "consent_abdm_sharing" BOOLEAN NOT NULL DEFAULT false,
    "consent_captured_at" TIMESTAMP(3),
    "consent_captured_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "slot_at" TIMESTAMP(3),
    "token_no" INTEGER NOT NULL,
    "kind" "AppointmentKind" NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'BOOKED',
    "reason" TEXT,
    "checked_in_at" TIMESTAMP(3),
    "called_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encounters" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "appointment_id" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "chief_complaint" TEXT,
    "region" "Region",
    "side" "Side",
    "template_id" TEXT NOT NULL,
    "template_version" INTEGER NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "body_marks" JSONB NOT NULL DEFAULT '[]',
    "vitals" JSONB,
    "notes" TEXT,
    "status" "EncounterStatus" NOT NULL DEFAULT 'DRAFT',
    "signed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "encounters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnoses" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "icd10_code" TEXT NOT NULL,
    "icd10_label" TEXT NOT NULL,
    "side" "Side",
    "classification_system" TEXT,
    "classification_code" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "diagnoses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescriptions" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "items" JSONB NOT NULL DEFAULT '[]',
    "investigations" JSONB NOT NULL DEFAULT '[]',
    "advice" TEXT,
    "follow_up_on" DATE,
    "drug_set_ids" TEXT[],
    "printed_at" TIMESTAMP(3),
    "shared_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drug_sets" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "owner_id" TEXT,
    "name" TEXT NOT NULL,
    "region" "Region",
    "items" JSONB NOT NULL,
    "investigations" JSONB NOT NULL DEFAULT '[]',
    "advice" TEXT,
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "drug_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imaging_studies" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "encounter_id" TEXT,
    "surgery_case_id" TEXT,
    "modality" "Modality" NOT NULL DEFAULT 'XRAY',
    "region" "Region" NOT NULL,
    "side" "Side" NOT NULL,
    "taken_on" DATE NOT NULL,
    "phase" "ImagingPhase" NOT NULL DEFAULT 'OTHER',
    "view" TEXT,
    "files" JSONB NOT NULL,
    "annotations" JSONB NOT NULL DEFAULT '[]',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "imaging_studies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surgery_cases" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "surgeon_id" TEXT NOT NULL,
    "advised_encounter_id" TEXT,
    "procedure_code" TEXT NOT NULL,
    "procedure_name" TEXT NOT NULL,
    "side" "Side" NOT NULL,
    "indication" TEXT,
    "hospital" TEXT NOT NULL,
    "planned_date" DATE,
    "actual_date" DATE,
    "estimate_inr" INTEGER,
    "status" "SurgeryStatus" NOT NULL DEFAULT 'ADVISED',
    "status_changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "board_order" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "checklist" JSONB NOT NULL,
    "consent_language" TEXT,
    "consent_signed_at" TIMESTAMP(3),
    "consent_file_key" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "surgery_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "op_notes" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "surgery_case_id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "template_version" INTEGER NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "findings" TEXT,
    "steps" TEXT,
    "complications" TEXT,
    "post_op_plan" TEXT,
    "signed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "op_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "implants" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "surgery_case_id" TEXT NOT NULL,
    "component" TEXT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "lot_number" TEXT NOT NULL,
    "serial_number" TEXT,
    "sticker_photo_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "implants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "surgery_case_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "kind" "FollowUpKind" NOT NULL,
    "due_on" DATE NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'DUE',
    "reminder_sent_at" TIMESTAMP(3),
    "appointment_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outcome_scores" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "surgery_case_id" TEXT,
    "instrument" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "answers" JSONB NOT NULL,
    "recorded_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "outcome_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" BIGSERIAL NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" "AuditAction" NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "patient_id" TEXT,
    "diff" JSONB,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");

-- CreateIndex
CREATE INDEX "users_clinic_id_idx" ON "users"("clinic_id");

-- CreateIndex
CREATE INDEX "patients_clinic_id_mobile_idx" ON "patients"("clinic_id", "mobile");

-- CreateIndex
CREATE INDEX "patients_clinic_id_name_idx" ON "patients"("clinic_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "patients_clinic_id_uhid_key" ON "patients"("clinic_id", "uhid");

-- CreateIndex
CREATE UNIQUE INDEX "patients_clinic_id_abha_number_key" ON "patients"("clinic_id", "abha_number");

-- CreateIndex
CREATE INDEX "appointments_clinic_id_date_status_idx" ON "appointments"("clinic_id", "date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "appointments_clinic_id_doctor_id_date_token_no_key" ON "appointments"("clinic_id", "doctor_id", "date", "token_no");

-- CreateIndex
CREATE UNIQUE INDEX "encounters_appointment_id_key" ON "encounters"("appointment_id");

-- CreateIndex
CREATE INDEX "encounters_clinic_id_patient_id_date_idx" ON "encounters"("clinic_id", "patient_id", "date");

-- CreateIndex
CREATE INDEX "diagnoses_clinic_id_encounter_id_idx" ON "diagnoses"("clinic_id", "encounter_id");

-- CreateIndex
CREATE UNIQUE INDEX "prescriptions_encounter_id_key" ON "prescriptions"("encounter_id");

-- CreateIndex
CREATE INDEX "drug_sets_clinic_id_owner_id_idx" ON "drug_sets"("clinic_id", "owner_id");

-- CreateIndex
CREATE INDEX "imaging_studies_clinic_id_patient_id_region_taken_on_idx" ON "imaging_studies"("clinic_id", "patient_id", "region", "taken_on");

-- CreateIndex
CREATE INDEX "surgery_cases_clinic_id_status_idx" ON "surgery_cases"("clinic_id", "status");

-- CreateIndex
CREATE INDEX "surgery_cases_clinic_id_planned_date_idx" ON "surgery_cases"("clinic_id", "planned_date");

-- CreateIndex
CREATE UNIQUE INDEX "op_notes_surgery_case_id_key" ON "op_notes"("surgery_case_id");

-- CreateIndex
CREATE INDEX "implants_clinic_id_brand_model_idx" ON "implants"("clinic_id", "brand", "model");

-- CreateIndex
CREATE INDEX "implants_clinic_id_lot_number_idx" ON "implants"("clinic_id", "lot_number");

-- CreateIndex
CREATE UNIQUE INDEX "follow_ups_appointment_id_key" ON "follow_ups"("appointment_id");

-- CreateIndex
CREATE INDEX "follow_ups_clinic_id_due_on_status_idx" ON "follow_ups"("clinic_id", "due_on", "status");

-- CreateIndex
CREATE UNIQUE INDEX "follow_ups_surgery_case_id_kind_key" ON "follow_ups"("surgery_case_id", "kind");

-- CreateIndex
CREATE INDEX "outcome_scores_clinic_id_patient_id_idx" ON "outcome_scores"("clinic_id", "patient_id");

-- CreateIndex
CREATE INDEX "audit_log_clinic_id_patient_id_created_at_idx" ON "audit_log"("clinic_id", "patient_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_clinic_id_entity_entity_id_idx" ON "audit_log"("clinic_id", "entity", "entity_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drug_sets" ADD CONSTRAINT "drug_sets_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imaging_studies" ADD CONSTRAINT "imaging_studies_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imaging_studies" ADD CONSTRAINT "imaging_studies_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imaging_studies" ADD CONSTRAINT "imaging_studies_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imaging_studies" ADD CONSTRAINT "imaging_studies_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surgery_cases" ADD CONSTRAINT "surgery_cases_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surgery_cases" ADD CONSTRAINT "surgery_cases_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surgery_cases" ADD CONSTRAINT "surgery_cases_advised_encounter_id_fkey" FOREIGN KEY ("advised_encounter_id") REFERENCES "encounters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "op_notes" ADD CONSTRAINT "op_notes_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "op_notes" ADD CONSTRAINT "op_notes_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "implants" ADD CONSTRAINT "implants_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "implants" ADD CONSTRAINT "implants_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outcome_scores" ADD CONSTRAINT "outcome_scores_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outcome_scores" ADD CONSTRAINT "outcome_scores_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outcome_scores" ADD CONSTRAINT "outcome_scores_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Audit log is append-only: block UPDATE and DELETE at the database level.
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
