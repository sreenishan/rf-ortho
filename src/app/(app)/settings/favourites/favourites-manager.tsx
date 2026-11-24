"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Loader2, Pencil, Plus, Search, Star, Trash2, Users, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormSection, Field } from "@/components/patterns/field";
import { ChipGroup } from "@/components/patterns/chip-group";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { EmptyState, Pill } from "@/components/patterns/misc";
import { RxEditor } from "@/components/clinical/rx-editor";
import { REGIONS, REGION_LABEL, TEMPLATE_BY_REGION } from "@/clinical/templates";
import { ICD_BY_CODE, searchIcd } from "@/clinical/icd10";
import { deleteDrugSet, saveDrugSet, savePreferences } from "@/features/settings/actions";
import type { DrugSetRow } from "@/features/settings/queries";
import type { ConsultDraft } from "@/features/encounters/schema";
import type { Region } from "@/generated/prisma/enums";

type Prefs = { defaultRegion: Region | null; pinnedDx: string[] };

export function FavouritesManager({ sets, prefs }: { sets: DrugSetRow[]; prefs: Prefs }) {
  const router = useRouter();
  const [editing, setEditing] = useState<DrugSetRow | "new" | null>(null);
  const [filter, setFilter] = useState<string>("ALL");
  const [, start] = useTransition();
  const shown = sets.filter((s) => filter === "ALL" || s.region === filter || (filter === "NONE" && !s.region));

  const remove = (s: DrugSetRow) =>
    start(async () => {
      const res = await deleteDrugSet(s.id);
      if (!res.ok) return void toast.error(res.error);
      toast(`Deleted “${s.name}”`, { action: { label: "Undo", onClick: async () => { await deleteDrugSet(s.id, true); router.refresh(); } } });
      router.refresh();
    });

  return (
    <div className="grid grid-cols-1 gap-5">
      <PreferencesCard prefs={prefs} />

      <FormSection
        title="Favourite drug sets"
        description="One tap in the consult adds the medicines, investigations and advice. Most-used sets appear first."
        aside={<Button size="sm" onClick={() => setEditing("new")}><Plus strokeWidth={1.75} /> New set</Button>}
      >
        <ChipGroup
          size="sm"
          options={[{ value: "ALL", label: `All · ${sets.length}` }, ...REGIONS.filter((r) => sets.some((s) => s.region === r)).map((r) => ({ value: r, label: REGION_LABEL[r] }))]}
          value={filter}
          onChange={(v) => setFilter(v ?? "ALL")}
          aria-label="Filter by region"
        />
        {shown.length === 0 ? (
          <EmptyState icon={Zap} title="No sets yet" />
        ) : (
          <ul className="grid gap-2">
            {shown.map((s) => (
              <li key={s.id} className="rounded-lg border p-3 transition-colors hover:border-border-strong">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{s.name}</span>
                  {s.region && <Pill>{REGION_LABEL[s.region]}</Pill>}
                  {s.shared ? <Pill tone="brand"><Users className="size-3" strokeWidth={1.75} /> Clinic</Pill> : <Pill><Star className="size-3" strokeWidth={1.75} /> Mine</Pill>}
                  <span className="num text-caption text-subtle-foreground">used {s.usageCount}×</span>
                  <span className="ml-auto flex gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}><Pencil strokeWidth={1.75} /></Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => setEditing({ ...s, id: "", name: `${s.name} (copy)`, shared: false })}
                      aria-label={`Duplicate ${s.name}`}
                    >
                      <Copy strokeWidth={1.75} />
                    </Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 strokeWidth={1.75} /></Button>
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-caption text-muted-foreground">{s.items.map((i) => `${i.drug} ${i.strength ?? ""} ${i.frequency}`).join(" · ")}</p>
              </li>
            ))}
          </ul>
        )}
      </FormSection>

      {editing && <SetEditor set={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PreferencesCard({ prefs }: { prefs: Prefs }) {
  const [region, setRegion] = useState<Region | null>(prefs.defaultRegion);
  const [pinned, setPinned] = useState<string[]>(prefs.pinnedDx);
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const hits = useMemo(() => (q.trim() ? searchIcd(q, [], 6).filter((i) => !pinned.includes(i.code)) : []), [q, pinned]);
  const dirty = region !== prefs.defaultRegion || JSON.stringify(pinned) !== JSON.stringify(prefs.pinnedDx);

  const save = () =>
    start(async () => {
      const res = await savePreferences({ defaultRegion: region, pinnedDx: pinned });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Preferences saved");
    });

  return (
    <FormSection title="Consult defaults" description="Only for you.">
      <Field label="Default region for new consults" hint="Used when the patient has no earlier visit.">
        <ChipGroup size="sm" options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} value={region} onChange={(v) => setRegion(v as Region | null)} />
      </Field>
      <Field label="Pinned diagnoses" hint="Shown first as quick chips in every consult, ahead of your most-used ones.">
        {pinned.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {pinned.map((c) => (
              <li key={c}>
                <span className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-subtle pr-1 pl-3 text-sm text-brand">
                  <span className="font-mono">{c}</span> {ICD_BY_CODE[c]?.label}
                  <button type="button" onClick={() => setPinned(pinned.filter((x) => x !== c))} className="flex size-6 items-center justify-center rounded-full hover:bg-brand/15" aria-label={`Unpin ${c}`}>
                    <X className="size-3.5" strokeWidth={1.75} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a diagnosis: code or name" className="pl-9" aria-label="Search diagnosis to pin" />
          {hits.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 rounded-md border bg-popover p-1 shadow-float">
              {hits.map((h) => (
                <li key={h.code}>
                  <button type="button" onClick={() => { setPinned([...pinned, h.code]); setQ(""); }} className="flex min-h-11 w-full items-baseline gap-2 rounded-md px-3 py-2 text-left hover:bg-muted">
                    <span className="w-14 shrink-0 font-mono text-sm text-brand">{h.code}</span> {h.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Field>
      <div className="flex justify-end">
        <Button onClick={save} disabled={!dirty || pending}>{pending && <Loader2 className="animate-spin" />} Save defaults</Button>
      </div>
    </FormSection>
  );
}

function SetEditor({ set, onClose }: { set: DrugSetRow | null; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(set?.name ?? "");
  const [region, setRegion] = useState<Region | null>((set?.region as Region) ?? null);
  const [shared, setShared] = useState(set?.shared ?? false);
  const [rx, setRx] = useState<ConsultDraft["rx"]>({
    items: set?.items ?? [],
    investigations: (set?.investigations ?? []).map((n) => ({ name: n })),
    advice: set?.advice ?? "",
    followUpDays: null,
    drugSetIds: [],
    handouts: [],
  });
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await saveDrugSet(set?.id || null, {
        name, region, shared, items: rx.items, investigations: rx.investigations.map((i) => i.name), advice: rx.advice,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Saved “${name}”`);
      onClose();
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={set?.id ? "Edit set" : "New favourite set"}
      className="sm:max-w-2xl"
      footer={<Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save set</Button>}
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Name" htmlFor="set-name"><Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Post-op ACL week 1" /></Field>
        <Field label="Region" optional>
          <ChipGroup size="sm" options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} value={region} onChange={(v) => setRegion(v as Region | null)} />
        </Field>
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-medium">Share with the clinic</span>
            <span className="block text-caption text-muted-foreground">Other doctors can use it; only you can change your own sets.</span>
          </span>
          <Switch checked={shared} onCheckedChange={setShared} aria-label="Share with the clinic" />
        </label>
        <RxEditor
          mode="set"
          rx={rx}
          onChange={setRx}
          drugSets={[]}
          region={region ?? "KNEE"}
          templateInvestigations={region ? TEMPLATE_BY_REGION[region].investigations : []}
        />
      </div>
    </ResponsiveDialog>
  );
}
