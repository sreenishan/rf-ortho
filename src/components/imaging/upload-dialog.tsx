"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, CheckCircle2, FileText, ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { cn } from "@/lib/utils";
import { REGIONS, REGION_LABEL } from "@/clinical/templates";
import { createImagingStudy } from "@/features/imaging/actions";
import { MODALITY_LABEL, PHASE_LABEL, VIEWS } from "@/features/imaging/schema";
import type { StoredFile } from "@/features/imaging/processing";
import { uploadFile } from "@/lib/upload-client";

type Region = keyof typeof VIEWS;
type Item = {
  id: string;
  file: File;
  preview?: string;
  progress: number;
  state: "queued" | "uploading" | "done" | "error";
  error?: string;
  result?: { file: StoredFile; receipt: string };
};

const SIDES = [
  { value: "RIGHT", label: "Right" },
  { value: "LEFT", label: "Left" },
  { value: "BILATERAL", label: "Both" },
  { value: "NOT_APPLICABLE", label: "N/A" },
];
const MODALITIES = (["XRAY", "MRI", "CT", "USG", "REPORT", "PHOTO"] as const).map((m) => ({ value: m, label: MODALITY_LABEL[m] }));
const PHASES = (["OTHER", "PRE_OP", "POST_OP", "WEEK_6", "MONTH_3", "MONTH_6", "YEAR_1"] as const).map((p) => ({
  value: p,
  label: p === "OTHER" ? "Not surgical" : PHASE_LABEL[p],
}));
const MAX = 15 * 1024 * 1024;

/** Upload one file with progress (direct to storage when configured; see lib/upload-client). */
function uploadOne(file: File, onProgress: (p: number) => void) {
  return uploadFile(file, "imaging", onProgress);
}

export function UploadDialog({
  open,
  onOpenChange,
  patientId,
  encounterId = null,
  defaults,
  cases,
  onUploaded,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patientId: string;
  encounterId?: string | null;
  defaults: { region: Region | null; side: string | null };
  cases: { id: string; label: string }[];
  onUploaded?: (studyId: string) => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [modality, setModality] = useState("XRAY");
  const [region, setRegion] = useState<Region>(defaults.region ?? "KNEE");
  const [side, setSide] = useState(defaults.side && defaults.side !== "NOT_APPLICABLE" ? defaults.side : "RIGHT");
  const [phase, setPhase] = useState("OTHER");
  const [view, setView] = useState<string | null>(null);
  const [takenOn, setTakenOn] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [caseId, setCaseId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  // Revoke object URLs when an item is removed, the dialog resets, or it unmounts.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  const drop = (list: Item[]) => list.forEach((i) => {
    if (i.preview) {
      URL.revokeObjectURL(i.preview);
      previews.current.delete(i.preview);
    }
  });

  const add = (list: FileList | null) => {
    if (!list) return;
    const next: Item[] = [...list].slice(0, 8 - items.length).map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      preview: file.type.startsWith("image/") && !/heic|heif/i.test(file.type) ? URL.createObjectURL(file) : undefined,
      progress: 0,
      state: file.size > MAX ? "error" : "queued",
      error: file.size > MAX ? "Larger than 15 MB" : undefined,
    }));
    next.forEach((i) => i.preview && previews.current.add(i.preview));
    setItems((cur) => [...cur, ...next]);
    if (next.some((i) => i.file.type === "application/pdf")) setModality((m) => (m === "XRAY" ? "REPORT" : m));
  };

  const patch = (id: string, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const reset = () => {
    drop(items);
    setItems([]);
    setPhase("OTHER");
    setView(null);
    setCaseId(null);
    setNote("");
  };

  const submit = async () => {
    const pending = items.filter((i) => i.state !== "error");
    if (!pending.length) return void toast.error("Add at least one photo or PDF");
    setSaving(true);
    const results: { file: StoredFile; receipt: string }[] = [];
    for (const it of pending) {
      if (it.result) {
        results.push(it.result);
        continue;
      }
      patch(it.id, { state: "uploading", progress: 0 });
      try {
        const r = await uploadOne(it.file, (p) => patch(it.id, { progress: p }));
        patch(it.id, { state: "done", progress: 1, result: r });
        results.push(r);
      } catch (e) {
        patch(it.id, { state: "error", error: (e as Error).message });
      }
    }
    if (!results.length) {
      setSaving(false);
      return void toast.error("No files uploaded");
    }
    const res = await createImagingStudy({
      patientId, encounterId, surgeryCaseId: caseId, modality: modality as "XRAY", region, side: side as "RIGHT",
      takenOn, phase: phase as "OTHER", view: view ?? undefined, note, files: results,
    });
    setSaving(false);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${results.length} file${results.length > 1 ? "s" : ""} added`);
    onUploaded?.(res.data.studyId);
    onOpenChange(false);
    reset();
    router.refresh();
  };

  const failed = items.filter((i) => i.state === "error").length;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (saving) return;
        onOpenChange(o);
        if (!o) reset();
      }}
      title="Add imaging"
      description="Photograph the film on a light box, or pick JPEG / PDF files. Location data is removed from photos."
      className="sm:max-w-2xl"
      footer={
        <Button size="lg" className="w-full md:w-auto" onClick={submit} disabled={saving || !items.some((i) => i.state !== "error")}>
          {saving && <Loader2 className="animate-spin" />} Save {items.length > 0 && `${items.length - failed} file${items.length - failed === 1 ? "" : "s"}`}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-14! flex-col gap-0.5 md:hidden" onClick={() => camRef.current?.click()}>
            <Camera className="size-5" strokeWidth={1.75} /> Take photo
          </Button>
          <Button type="button" variant="outline" className="h-14! flex-col gap-0.5 border-dashed border-border-strong max-md:col-span-1 md:col-span-2" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="size-5" strokeWidth={1.75} /> Choose files
          </Button>
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </div>

        {items.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {items.map((it) => (
              <li key={it.id} className="relative overflow-hidden rounded-[10px] border bg-black shadow-card">
                {it.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
                  <img src={it.preview} alt={it.file.name} className="aspect-[3/4] w-full object-cover" />
                ) : (
                  <div className="flex aspect-[3/4] flex-col items-center justify-center gap-1 bg-surface-sunken p-2 text-center text-caption text-muted-foreground">
                    <FileText className="size-6" strokeWidth={1.75} aria-hidden />
                    <span className="line-clamp-2 break-all">{it.file.name}</span>
                  </div>
                )}
                {it.state === "uploading" && (
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40">
                    <div className="h-full bg-brand transition-[width]" style={{ width: `${Math.round(it.progress * 100)}%` }} />
                  </div>
                )}
                {it.state === "done" && <CheckCircle2 className="absolute right-1.5 bottom-1.5 size-5 text-success drop-shadow" />}
                {it.state === "error" && (
                  <div className="absolute inset-x-0 bottom-0 bg-danger px-1.5 py-1 text-caption text-status-foreground">{it.error}</div>
                )}
                {!saving && (
                  <button
                    type="button"
                    onClick={() => {
                      drop([it]);
                      setItems((cur) => cur.filter((x) => x.id !== it.id));
                    }}
                    className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/75 coarse:size-10"
                    aria-label={`Remove ${it.file.name}`}
                  >
                    <X className="size-4" strokeWidth={1.75} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <Field label="Type"><ChipGroup options={MODALITIES} value={modality} onChange={(v) => v && setModality(v)} size="sm" /></Field>
        <Field label="Region">
          <ChipGroup
            options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))}
            value={region}
            onChange={(v) => { if (v) { setRegion(v as Region); setView(null); } }}
            size="sm"
          />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Side"><ChipGroup options={SIDES} value={side} onChange={(v) => v && setSide(v)} size="sm" /></Field>
          <Field label="Date taken" htmlFor="img-date">
            <Input id="img-date" type="date" value={takenOn} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setTakenOn(e.target.value)} className="num" />
          </Field>
        </div>
        <Field label="View" optional><ChipGroup options={VIEWS[region]} value={view} onChange={setView} size="sm" /></Field>
        <Field label="Stage" hint="Used to line up pre-op, post-op and follow-up films for comparison.">
          <ChipGroup options={PHASES} value={phase} onChange={(v) => v && setPhase(v)} size="sm" />
        </Field>
        {cases.length > 0 && phase !== "OTHER" && (
          <Field label="Surgical case">
            <ChipGroup options={cases.map((c) => ({ value: c.id, label: c.label }))} value={caseId} onChange={setCaseId} size="sm" />
          </Field>
        )}
        <Field label="Note" htmlFor="img-note" optional>
          <Input id="img-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. outside film, CD from hospital" />
        </Field>
      </div>
      <span className={cn("sr-only")} aria-live="polite">{saving ? "Uploading" : ""}</span>
    </ResponsiveDialog>
  );
}
