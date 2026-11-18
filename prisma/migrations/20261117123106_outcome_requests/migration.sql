-- CreateTable
CREATE TABLE "outcome_requests" (
    "id" TEXT NOT NULL,
    "clinic_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "surgery_case_id" TEXT,
    "follow_up_id" TEXT,
    "instrument" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "outcome_score_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "outcome_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "outcome_requests_token_hash_key" ON "outcome_requests"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "outcome_requests_outcome_score_id_key" ON "outcome_requests"("outcome_score_id");

-- CreateIndex
CREATE INDEX "outcome_requests_clinic_id_patient_id_idx" ON "outcome_requests"("clinic_id", "patient_id");

-- CreateIndex
CREATE INDEX "outcome_requests_clinic_id_follow_up_id_idx" ON "outcome_requests"("clinic_id", "follow_up_id");

-- AddForeignKey
ALTER TABLE "outcome_requests" ADD CONSTRAINT "outcome_requests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outcome_requests" ADD CONSTRAINT "outcome_requests_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outcome_requests" ADD CONSTRAINT "outcome_requests_surgery_case_id_fkey" FOREIGN KEY ("surgery_case_id") REFERENCES "surgery_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;
