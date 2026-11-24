"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarPlus, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ageSex } from "@/components/patterns/misc";
import { searchPatients, type PatientHit } from "@/features/patients/search";
import { bookingPatient } from "@/features/appointments/calendar-actions";
import { BookDialog } from "@/app/(app)/patients/[patientId]/book-dialog";

type Picked = { id: string; name: string; consentWhatsApp: boolean };

/** "Book appointment" on the calendar: find the patient, then the same booking dialog as on the patient record. */
export function BookFromCalendar({ doctors, defaultDoctorId }: { doctors: { id: string; name: string }[]; defaultDoctorId?: string }) {
  const [finding, setFinding] = useState(false);
  const [patient, setPatient] = useState<Picked | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PatientHit[]>([]);
  const [searching, startSearch] = useTransition();
  const [loading, startLoad] = useTransition();

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(() => startSearch(async () => setHits(await searchPatients(query))), 150);
    return () => clearTimeout(t);
  }, [query]);

  const pick = (p: PatientHit) =>
    startLoad(async () => {
      const res = await bookingPatient(p.id);
      if (!res.ok) return void toast.error(res.error);
      setFinding(false);
      setQuery("");
      setHits([]);
      setPatient(res.data);
    });

  return (
    <>
      <Button onClick={() => setFinding(true)} disabled={doctors.length === 0}>
        <CalendarPlus /> Book appointment
      </Button>

      <ResponsiveDialog
        open={finding}
        onOpenChange={(o) => {
          setFinding(o);
          if (!o) {
            setQuery("");
            setHits([]);
          }
        }}
        title="Book appointment"
        description="Find the patient by name, mobile or UHID."
      >
        <div className="grid gap-2">
          <Label htmlFor="book-search">Patient</Label>
          <Input id="book-search" placeholder="Name, mobile or UHID" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" autoFocus />
          {query.trim().length >= 2 && (
            <ul className="max-h-72 divide-y overflow-y-auto rounded-md border bg-card" aria-busy={searching || loading}>
              {hits.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => pick(p)}
                    disabled={loading}
                    className="flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-left hover:bg-muted disabled:opacity-60"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    <span className="num text-sm text-muted-foreground">
                      {ageSex(p.age, p.sex)} · {p.uhid} · ••{p.mobileLast4}
                    </span>
                  </button>
                </li>
              ))}
              {(searching || loading) && (
                <li className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> {loading ? "Opening…" : "Searching…"}
                </li>
              )}
              {!searching && !loading && hits.length === 0 && (
                <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm text-muted-foreground">
                  No match.
                  <Button asChild size="sm" variant="outline">
                    <Link href="/patients/new" onClick={() => setFinding(false)}>
                      <UserPlus /> Register new patient
                    </Link>
                  </Button>
                </li>
              )}
            </ul>
          )}
        </div>
      </ResponsiveDialog>

      {patient && (
        <BookDialog
          open
          onOpenChange={(o) => !o && setPatient(null)}
          patient={patient}
          doctors={doctors}
          defaultDoctorId={defaultDoctorId}
          suggestedFollowUp={null}
        />
      )}
    </>
  );
}
