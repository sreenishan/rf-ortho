-- Every table needs row-level security so the Supabase Data API exposes nothing.
ALTER TABLE "patient_insurance" ENABLE ROW LEVEL SECURITY;
