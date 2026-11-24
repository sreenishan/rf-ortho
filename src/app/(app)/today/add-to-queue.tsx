"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, UserPlus, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { searchPatients, type PatientHit } from "@/features/patients/search";
import { addToQueue } from "@/features/appointments/actions";
import { ageSex } from "@/components/patterns/misc";
import { cn } from "@/lib/utils";

const KINDS = [
  { value: "WALK_IN", label: "Walk-in" },
  { value: "SCHEDULED", label: "Appointment" },
  { value: "FOLLOW_UP", label: "Follow-up" },
] as const;

export function AddToQueueButton({
  doctors,
  defaultDoctorId,
  className,
}: {
  doctors: { id: string; name: string }[];
  defaultDoctorId?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} className={className}>
        <Plus /> Add to queue
      </Button>
      <AddToQueueDialog open={open} onOpenChange={setOpen} doctors={doctors} defaultDoctorId={defaultDoctorId} />
    </>
  );
}

export function AddToQueueDialog({
  open, onOpenChange, doctors, defaultDoctorId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  doctors: { id: string; name: string }[];
  defaultDoctorId?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PatientHit[]>([]);
  const [selected, setSelected] = useState<PatientHit | null>(null);
  const [doctorId, setDoctorId] = useState(defaultDoctorId ?? doctors[0]?.id ?? "");
  const [kind, setKind] = useState<string>("WALK_IN");
  const [searching, startSearch] = useTransition();
  const [saving, startSave] = useTransition();

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(() => startSearch(async () => setHits(await searchPatients(query))), 150);
    return () => clearTimeout(t);
  }, [query]);

  const reset = () => {
    setQuery("");
    setHits([]);
    setSelected(null);
    setKind("WALK_IN");
  };

  const submit = () =>
    startSave(async () => {
      if (!selected) return;
      const res = await addToQueue({ patientId: selected.id, doctorId, kind: kind as "WALK_IN" });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Token ${res.data!.tokenNo} · ${selected.name}`);
      onOpenChange(false);
      reset();
      router.refresh();
    });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
      title="Add to today’s queue"
      description="Find the patient by name, mobile or UHID."
      footer={
        <Button size="lg" className="w-full md:w-auto" disabled={!selected || !doctorId || saving} onClick={submit}>
          {saving && <Loader2 className="animate-spin" />} Give token
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <div className="grid gap-2">
          <Label htmlFor="queue-search">Patient</Label>
          <Input
            id="queue-search"
            placeholder="Name, mobile or UHID"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
            autoComplete="off"
            autoFocus
          />
          {query.trim().length >= 2 && !selected && (
            <ul className="max-h-64 divide-y overflow-y-auto rounded-md border bg-card">
              {hits.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(p);
                      setQuery(p.name);
                    }}
                    className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
                  >
                    <span className="flex-1 truncate font-medium">{p.name}</span>
                    <span className="num text-sm text-muted-foreground">
                      {ageSex(p.age, p.sex)} · {p.uhid} · ••{p.mobileLast4}
                    </span>
                  </button>
                </li>
              ))}
              {!searching && hits.length === 0 && (
                <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm text-muted-foreground">
                  No match.
                  <Button asChild size="sm" variant="outline">
                    <Link href="/patients/new" onClick={() => onOpenChange(false)}>
                      <UserPlus /> Register new patient
                    </Link>
                  </Button>
                </li>
              )}
              {searching && hits.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">Searching…</li>}
            </ul>
          )}
          {selected && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand/40 bg-brand-subtle px-3 py-2.5 text-sm">
              <Check className="size-4 text-brand" />
              <span className="font-medium">{selected.name}</span>
              <span className="num text-muted-foreground">{ageSex(selected.age, selected.sex)} · {selected.uhid}</span>
            </div>
          )}
        </div>
        <div className="grid gap-2">
          <Label>Doctor</Label>
          <ChipGroup
            options={doctors.map((d) => ({ value: d.id, label: d.name }))}
            value={doctorId}
            onChange={(v) => v && setDoctorId(v as string)}
          />
        </div>
        <div className="grid gap-2">
          <Label>Visit type</Label>
          <ChipGroup options={KINDS.map((k) => ({ value: k.value, label: k.label }))} value={kind} onChange={(v) => v && setKind(v as string)} />
        </div>
      </div>
      <span className={cn("sr-only")} aria-live="polite">{searching ? "Searching" : `${hits.length} results`}</span>
    </ResponsiveDialog>
  );
}
