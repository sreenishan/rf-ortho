"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Loader2, Package, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SectionCard } from "@/components/patterns/section-card";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { EmptyState } from "@/components/patterns/misc";
import { PROCEDURE_BY_CODE } from "@/clinical/procedures";
import { addImplant, removeImplant } from "@/features/surgery/actions";
import type { CaseData } from "@/features/surgery/queries";
import type { StoredFile } from "@/features/imaging/processing";
import { uploadFile } from "@/lib/upload-client";

export function ImplantsCard({ data, canEdit }: { data: CaseData; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [, start] = useTransition();
  const remove = (id: string, label: string) =>
    start(async () => {
      const res = await removeImplant(id);
      if (!res.ok) return void toast.error(res.error);
      toast(`Removed ${label}`, { action: { label: "Undo", onClick: async () => { await removeImplant(id, true); router.refresh(); } } });
      router.refresh();
    });

  return (
    <SectionCard
      title="Implant log"
      count={data.implants.length || undefined}
      action={canEdit ? <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Plus strokeWidth={1.75} /> Add implant</Button> : undefined}
    >
      {data.implants.length === 0 ? (
        <EmptyState icon={Package} title="No implants logged">Photograph each sticker in theatre; brand, size and lot are kept for recalls.</EmptyState>
      ) : (
        <ul className="divide-y">
          {data.implants.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
              {i.stickerUrl ? (
                <button type="button" onClick={() => setZoom(i.stickerUrl)} className="shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`View sticker for ${i.brand} ${i.model}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                  <img src={i.stickerUrl} alt="" className="h-12 w-20 rounded-md border object-cover" loading="lazy" />
                </button>
              ) : (
                <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/50 text-subtle-foreground"><Camera className="size-4" strokeWidth={1.75} /></span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{i.component ? `${i.component} · ` : ""}{i.brand} {i.model}</p>
                <p className="num mt-0.5 truncate text-caption text-muted-foreground">
                  Size {i.size} · Lot <span className="font-mono">{i.lotNumber}</span>{i.serialNumber ? ` · SN ${i.serialNumber}` : ""}
                </p>
              </div>
              {canEdit && (
                <Button variant="ghost" size="icon-sm" onClick={() => remove(i.id, `${i.brand} ${i.model}`)} aria-label={`Remove ${i.brand} ${i.model}`}>
                  <Trash2 strokeWidth={1.75} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && <AddImplantDialog open={open} onOpenChange={setOpen} data={data} />}
      <Dialog open={!!zoom} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="p-2 sm:max-w-2xl">
          <DialogTitle className="sr-only">Implant sticker</DialogTitle>
          {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
          {zoom && <img src={zoom} alt="Implant sticker" className="w-full rounded-md" />}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}

function AddImplantDialog({ open, onOpenChange, data }: { open: boolean; onOpenChange: (o: boolean) => void; data: CaseData }) {
  const router = useRouter();
  const components = PROCEDURE_BY_CODE[data.procedureCode]?.implantComponents ?? [];
  const blank = { component: components.find((c) => !data.implants.some((i) => i.component === c)) ?? null, brand: data.implants.at(-1)?.brand ?? "", model: "", size: "", lotNumber: "", serialNumber: "" };
  const [f, setF] = useState(blank);
  const [sticker, setSticker] = useState<{ preview: string; result?: { file: StoredFile; receipt: string }; uploading: boolean } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const cam = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof blank, v: string | null) => setF((p) => ({ ...p, [k]: v }));

  const pickSticker = async (file?: File) => {
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setSticker({ preview, uploading: true });
    try {
      const result = await uploadFile(file, "implants");
      setSticker({ preview, result, uploading: false });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
      URL.revokeObjectURL(preview);
      setSticker(null);
    }
  };

  const save = (another: boolean) =>
    start(async () => {
      const res = await addImplant(data.id, { ...f, component: f.component ?? undefined, sticker: sticker?.result ?? null });
      if (!res.ok) {
        const e: Record<string, string> = {};
        if (!f.brand) e.brand = "Required";
        if (!f.model) e.model = "Required";
        if (!f.size) e.size = "Required";
        if (!f.lotNumber) e.lotNumber = "Required";
        setErrors(e);
        return void toast.error(res.error);
      }
      toast.success(`${f.brand} ${f.model} logged`);
      if (sticker) URL.revokeObjectURL(sticker.preview);
      setSticker(null);
      setErrors({});
      router.refresh();
      if (another) {
        const nextComp = components[components.indexOf(f.component ?? "") + 1] ?? null;
        setF({ ...blank, brand: f.brand, component: nextComp });
      } else {
        onOpenChange(false);
        setF(blank);
      }
    });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add implant"
      description="Snap the sticker first, then confirm the details from it."
      className="sm:max-w-xl"
      footer={
        <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row">
          <Button variant="outline" size="lg" onClick={() => save(true)} disabled={pending || !!sticker?.uploading}>Save &amp; add next</Button>
          <Button size="lg" onClick={() => save(false)} disabled={pending || !!sticker?.uploading}>
            {pending && <Loader2 className="animate-spin" />} Save
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <div>
          {sticker ? (
            <div className="relative w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={sticker.preview} alt="Sticker preview" className="max-h-44 rounded-md border" />
              {sticker.uploading && <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/40 text-white"><Loader2 className="animate-spin" /></span>}
              <button type="button" onClick={() => { URL.revokeObjectURL(sticker.preview); setSticker(null); }} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white" aria-label="Remove sticker photo">
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <Button type="button" variant="outline" className="h-14! w-full" onClick={() => cam.current?.click()}>
              <Camera /> Photograph sticker
            </Button>
          )}
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void pickSticker(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {components.length > 0 && (
          <Field label="Component"><ChipGroup size="sm" options={components} value={f.component} onChange={(v) => set("component", v)} /></Field>
        )}
        <Field label="Brand" htmlFor="imp-brand" error={errors.brand}>
          {data.recentBrands.length > 0 && <ChipGroup size="sm" options={data.recentBrands} value={f.brand} onChange={(v) => set("brand", v ?? "")} />}
          <Input id="imp-brand" value={f.brand} onChange={(e) => set("brand", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Model" htmlFor="imp-model" error={errors.model}><Input id="imp-model" value={f.model} onChange={(e) => set("model", e.target.value)} /></Field>
          <Field label="Size" htmlFor="imp-size" error={errors.size}><Input id="imp-size" value={f.size} onChange={(e) => set("size", e.target.value)} /></Field>
          <Field label="Lot / batch" htmlFor="imp-lot" error={errors.lotNumber}>
            <Input id="imp-lot" value={f.lotNumber} onChange={(e) => set("lotNumber", e.target.value.toUpperCase())} className="font-mono" autoCapitalize="characters" />
          </Field>
          <Field label="Serial" htmlFor="imp-sn" optional>
            <Input id="imp-sn" value={f.serialNumber} onChange={(e) => set("serialNumber", e.target.value.toUpperCase())} className="font-mono" />
          </Field>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
