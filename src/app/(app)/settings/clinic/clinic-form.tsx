"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormSection } from "@/components/patterns/field";
import { cn } from "@/lib/utils";
import { ACCENTS, clinicSchema } from "@/features/settings/schema";
import { previewLetterhead, updateClinic } from "@/features/settings/actions";
import type { StoredFile } from "@/features/imaging/processing";
import { uploadFile } from "@/lib/upload-client";

type Initial = {
  name: string; tagline: string; address: string; phone: string; email: string; hfrId: string; footer: string; accentHex: string; logoUrl: string | null;
};

export function ClinicForm({ initial, canEdit }: { initial: Initial; canEdit: boolean }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [logo, setLogo] = useState<{ mode: "keep" | "remove" } | { mode: "new"; preview: string; upload?: { file: StoredFile; receipt: string } }>({ mode: "keep" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [html, setHtml] = useState("");
  const [saving, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Initial, v: string) => setF((p) => ({ ...p, [k]: v }));
  // Signed logo URLs change on every load, so compare everything except the URL.
  const comparable = (x: Initial) => JSON.stringify({ ...x, logoUrl: null });
  const dirty = comparable(f) !== comparable(initial) || logo.mode !== "keep";

  const logoUrl = logo.mode === "new" ? logo.preview : logo.mode === "remove" ? null : initial.logoUrl;

  // Live preview of a sample prescription with the draft letterhead (debounced).
  useEffect(() => {
    const t = setTimeout(async () => setHtml(await previewLetterhead({ ...f, logoUrl })), 300);
    return () => clearTimeout(t);
  }, [f, logoUrl]);

  const pickLogo = async (file?: File) => {
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setLogo({ mode: "new", preview });
    try {
      const upload = await uploadFile(file, "branding");
      setLogo({ mode: "new", preview, upload });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
      setLogo({ mode: "keep" });
    }
  };

  const save = () => {
    const input = {
      ...f,
      logo: logo.mode === "new" ? (logo.upload ?? "keep") : logo.mode,
    } as const;
    const parsed = clinicSchema.safeParse(input);
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const i of parsed.error.issues) e[String(i.path[0])] ??= i.message;
      return setErrors(e);
    }
    setErrors({});
    start(async () => {
      const res = await updateClinic(input);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Clinic details saved. New PDFs use this letterhead.");
      setLogo({ mode: "keep" });
      router.refresh();
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <fieldset disabled={!canEdit} className="m-0 grid min-w-0 grid-cols-1 gap-5 border-0 p-0">
        <legend className="sr-only">Clinic details</legend>
        <FormSection title="Clinic">
          <Field label="Clinic name" htmlFor="c-name" error={errors.name}><Input id="c-name" value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Tagline" htmlFor="c-tag" optional hint="Shown under the name, e.g. specialities."><Input id="c-tag" value={f.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Address" htmlFor="c-addr" error={errors.address}><Textarea id="c-addr" rows={2} value={f.address} onChange={(e) => set("address", e.target.value)} className="min-h-0" /></Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Phone" htmlFor="c-phone" optional><Input id="c-phone" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Email" htmlFor="c-email" optional error={errors.email}><Input id="c-email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="HFR ID (ABDM facility)" htmlFor="c-hfr" optional><Input id="c-hfr" value={f.hfrId} onChange={(e) => set("hfrId", e.target.value)} className="num" /></Field>
          </div>
        </FormSection>

        <FormSection title="Letterhead" description="Used on prescriptions, consent forms and op notes.">
          <Field label="Logo" optional hint="PNG with a transparent background works best.">
            <div className="flex flex-wrap items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed URL or local preview
                <img src={logoUrl} alt="Clinic logo" className="h-14 w-auto max-w-40 rounded-[10px] border bg-white object-contain p-1" />
              ) : (
                <span className="flex h-14 w-24 items-center justify-center rounded-[10px] border border-dashed bg-surface-sunken text-sm text-subtle-foreground">No logo</span>
              )}
              {canEdit && (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                    <ImagePlus strokeWidth={1.75} /> {logoUrl ? "Replace" : "Upload"}
                  </Button>
                  {logoUrl && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setLogo({ mode: "remove" })}><Trash2 strokeWidth={1.75} /> Remove</Button>
                  )}
                </>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          </Field>
          <Field label="Accent colour">
            <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-2">
              {ACCENTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={f.accentHex.toUpperCase() === c}
                  aria-label={c}
                  onClick={() => set("accentHex", c)}
                  className={cn("flex size-10 items-center justify-center rounded-full border border-black/10 ring-offset-2 ring-offset-card outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:size-11", f.accentHex.toUpperCase() === c && "ring-2 ring-foreground")}
                  style={{ background: c }}
                >
                  {f.accentHex.toUpperCase() === c && <Check className="size-4 text-white" />}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Footer" htmlFor="c-foot" optional hint="Timings, emergency number, website.">
            <Input id="c-foot" value={f.footer} onChange={(e) => set("footer", e.target.value)} />
          </Field>
        </FormSection>

        {canEdit && (
          <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-20 flex items-center justify-end gap-3 surface px-4 py-3 shadow-float md:bottom-0">
            <span className="mr-auto text-sm text-muted-foreground">{dirty ? "Unsaved changes" : "All changes saved"}</span>
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => { setF(initial); setLogo({ mode: "keep" }); setErrors({}); }}>Reset</Button>
            <Button onClick={save} disabled={!dirty || saving || (logo.mode === "new" && !logo.upload)}>
              {saving && <Loader2 className="animate-spin" />} Save
            </Button>
          </div>
        )}
      </fieldset>

      <section aria-label="Letterhead preview" className="surface-soft min-w-0 p-3 md:p-4 xl:sticky xl:top-24">
        <h2 className="eyebrow mb-2.5 px-1">Preview · sample prescription</h2>
        <PaperPreview html={html} />
      </section>
    </div>
  );
}

/** A4 page scaled to the column width. No scripts run inside the preview. */
function PaperPreview({ html }: { html: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / 794)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="overflow-hidden rounded-[10px] border bg-white" style={{ height: 1123 * scale * 0.62 }}>
      <iframe
        title="Letterhead preview"
        // Page margins as in the PDF (14 mm).
        srcDoc={html.replace("<body>", "<body style=\"margin:53px\">")}
        sandbox="allow-same-origin"
        className="pointer-events-none origin-top-left border-0"
        style={{ width: 794, height: 1123 * 0.62, transform: `scale(${scale})`, background: "white" }}
      />
    </div>
  );
}
