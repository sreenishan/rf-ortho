import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { ExerciseLibrary } from "./exercise-library";

export const metadata: Metadata = { title: "Exercise handouts" };

/** Read-only view of the handout library, so the doctor or physio can review wording, doses and pictures. */
export default async function ExercisesPage() {
  await requireUser();
  return <ExerciseLibrary />;
}
