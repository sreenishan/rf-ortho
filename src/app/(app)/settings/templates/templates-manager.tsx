"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FormSection } from "@/components/patterns/field";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Pill } from "@/components/patterns/misc";
import { TEMPLATES } from "@/clinical/templates";
import { OP_NOTE_TEMPLATES } from "@/clinical/op-notes";
import { saveTemplateOverride } from "@/features/settings/actions";
import type { Field } from "@/clinical/types";

const KIND_LABEL: Record<Field["kind"], string> = { chips: "Chips", grid: "Grid", rom: "Range of motion", scale: "0–10 scale", text: "Text" };

export function TemplatesManager({ overrides }: { overrides: Record<string, string[]> }) {
  const ids = Object.keys(TEMPLATES);
  const [active, setActive] = useState(ids[0]);
  const [hidden, setHidden] = useState<Record<string, string[]>>(overrides);
  const [pending, start] = useTransition();
  const tmpl = TEMPLATES[active];
  const cur = hidden[active] ?? [];
  const dirty = JSON.stringify(cur) !== JSON.stringify(overrides[active] ?? []);

  const toggle = (fieldId: string, show: boolean) =>
    setHidden((h) => ({ ...h, [active]: show ? cur.filter((x) => x !== fieldId) : [...cur, fieldId] }));

  const save = () =>
    start(async () => {
      const res = await saveTemplateOverride({ templateId: active, hiddenFields: cur });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${tmpl.title} template updated for the clinic`);
    });

  return (
    <div className="grid grid-cols-1 gap-5">
      <FormSection
        title="Exam templates"
        description={<>Hide fields your clinic never uses; they disappear from the consult for everyone. Templates are versioned (this one is v{tmpl.version}), so past visits always display as recorded. New fields or tests are added through a product update.</>}
      >
        <ChipGroup size="sm" options={ids.map((id) => ({ value: id, label: TEMPLATES[id].title }))} value={active} onChange={(v) => v && setActive(v)} aria-label="Template" />
        <div className="grid grid-cols-1 gap-4">
          {tmpl.sections.map((s) => (
            <div key={s.id} className="min-w-0 overflow-hidden rounded-[10px] border">
              <h3 className="eyebrow border-b bg-surface-sunken px-3 py-2">{s.title}</h3>
              <ul className="divide-y">
                {s.fields.map((f) => {
                  const shown = !cur.includes(f.id);
                  const detail =
                    f.kind === "chips" ? f.options.slice(0, 5).join(", ") + (f.options.length > 5 ? ` +${f.options.length - 5}` : "")
                    : f.kind === "grid" ? f.rows.map((r) => r.label).slice(0, 5).join(", ") + (f.rows.length > 5 ? ` +${f.rows.length - 5}` : "")
                    : f.kind === "rom" ? f.movements.map((m) => m.label).join(", ")
                    : "";
                  return (
                    <li key={f.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      {shown ? <Eye className="size-4 shrink-0 text-brand" strokeWidth={1.75} /> : <EyeOff className="size-4 shrink-0 text-subtle-foreground" strokeWidth={1.75} />}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={shown ? "text-sm font-medium" : "text-sm font-medium text-subtle-foreground line-through"}>{f.label}</span>
                          <Pill>{KIND_LABEL[f.kind]}</Pill>
                        </div>
                        {detail && <p className="truncate text-sm text-muted-foreground">{detail}</p>}
                      </div>
                      <Switch checked={shown} onCheckedChange={(v) => toggle(f.id, v)} aria-label={`Show ${f.label} in consult`} />
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={!dirty || pending}>{pending && <Loader2 className="animate-spin" />} Save {tmpl.title} template</Button>
        </div>
      </FormSection>

      <FormSection title="Op-note templates" description="Pre-written steps are a starting point; surgeons edit them per case.">
        <ul className="grid gap-2">
          {Object.values(OP_NOTE_TEMPLATES).map((t) => (
            <li key={t.id} className="rounded-[10px] border bg-card p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{t.title}</span>
                <Pill className="num">{t.fields.length} fields</Pill>
                <Pill className="num">v{t.version}</Pill>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.steps}</p>
            </li>
          ))}
        </ul>
      </FormSection>
    </div>
  );
}
