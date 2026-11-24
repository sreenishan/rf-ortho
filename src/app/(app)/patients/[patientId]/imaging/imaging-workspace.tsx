"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronLeft, Contrast, DraftingCompass, Eye, EyeOff, FileText, Images, Link2, Link2Off, MoreVertical, Pencil, Plus, RotateCcw, Ruler, Scaling,
  Spline, SunMedium, Trash2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ResponsiveDialog } from "@/components/patterns/responsive-dialog";
import { ChipGroup } from "@/components/patterns/chip-group";
import { Field } from "@/components/patterns/field";
import { EmptyState, SEX_SHORT } from "@/components/patterns/misc";
import { PatientBanner } from "@/components/patient/patient-banner";
import { ZoomPane, IDENTITY, type Transform } from "@/components/imaging/zoom-pane";
import { UploadDialog } from "@/components/imaging/upload-dialog";
import { AnnotationLayer } from "@/components/imaging/annotation-layer";
import { saveAnnotations } from "@/features/imaging/actions";
import { KIND_NAME, TOOL_HINT, TOOL_LABEL, measureLabel, mmPerPx, type Annotation, type AnnotationKind, type Pt } from "@/features/imaging/annotations";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { REGIONS, REGION_LABEL } from "@/clinical/templates";
import { MODALITY_LABEL, PHASE_LABEL, VIEWS } from "@/features/imaging/schema";
import { deleteImagingStudy, restoreImagingStudy, updateImagingStudy } from "@/features/imaging/actions";
import type { PatientImaging, StudyView } from "@/features/imaging/queries";

const SIDE_SHORT: Record<string, string> = { LEFT: "L", RIGHT: "R", BILATERAL: "Both", NOT_APPLICABLE: "" };
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

type Slot = { studyId: string; fileIdx: number };

const isImage = (s: StudyView) => s.files.some((f) => f.mime.startsWith("image/"));

/** Default compare: the requested study (or the latest image) next to the previous film of the same region & side. */
function defaultSlots(studies: StudyView[], focusId?: string): Slot[] {
  const imgs = studies.filter(isImage);
  const first = imgs.find((s) => s.id === focusId) ?? imgs[0];
  if (!first) return [];
  const prev = imgs.find((s) => s.id !== first.id && s.region === first.region && s.side === first.side && s.takenOn <= first.takenOn);
  return [prev, first].filter(Boolean).map((s) => ({ studyId: s!.id, fileIdx: 0 }));
}

export function ImagingWorkspace({
  data, canEdit, focusStudyId, openUpload,
}: {
  data: PatientImaging;
  canEdit: boolean;
  focusStudyId?: string;
  openUpload?: boolean;
}) {
  const router = useRouter();
  const big = useMedia("(min-width: 1600px)");
  const maxSlots = big ? 4 : 2;
  const [region, setRegion] = useState<string>("ALL");
  const [slots, setSlots] = useState<Slot[]>(() => defaultSlots(data.studies, focusStudyId));
  const [linked, setLinked] = useState(true);
  const [shared, setShared] = useState<Transform>(IDENTITY);
  const [own, setOwn] = useState<Record<string, Transform>>({});
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(1);
  const [brightness, setBrightness] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(!!openUpload && canEdit);
  const [editing, setEditing] = useState<StudyView | null>(null);
  const [, start] = useTransition();
  // ── Measurements ──
  const [ann, setAnn] = useState<Record<string, Annotation[]>>(() => Object.fromEntries(data.studies.map((s) => [s.id, s.annotations])));
  const [tool, setTool] = useState<AnnotationKind | null>(null);
  const [showAnn, setShowAnn] = useState(true);
  const [selected, setSelected] = useState<{ studyId: string; id: string } | null>(null);
  const [natural, setNatural] = useState<Record<string, [number, number]>>({});
  const [calPending, setCalPending] = useState<{ studyId: string; a: Annotation } | null>(null);

  const persist = (studyId: string, list: Annotation[]) => {
    setAnn((m) => ({ ...m, [studyId]: list }));
    start(async () => {
      const res = await saveAnnotations(studyId, list);
      if (!res.ok) toast.error(`Measurement not saved: ${res.error}`);
    });
  };
  const addAnnotation = (studyId: string, fileIdx: number, kind: AnnotationKind, pts: Pt[]) => {
    const a: Annotation = { id: crypto.randomUUID().slice(0, 12), fileIdx, kind, pts: pts.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]) };
    if (kind === "calibration") return setCalPending({ studyId, a });
    persist(studyId, [...(ann[studyId] ?? []), a]);
    toast.success(`${TOOL_LABEL[kind]}: ${measureLabel(a, mmPerPx(ann[studyId] ?? [], fileIdx))}`);
  };
  const removeAnnotation = (studyId: string, id: string) => {
    const before = ann[studyId] ?? [];
    persist(studyId, before.filter((a) => a.id !== id));
    setSelected(null);
    toast("Measurement deleted", { action: { label: "Undo", onClick: () => persist(studyId, before) } });
  };
  const movePoint = (studyId: string, id: string, idx: number, p: Pt) =>
    setAnn((m) => ({ ...m, [studyId]: (m[studyId] ?? []).map((a) => (a.id === id ? { ...a, pts: a.pts.map((q, i) => (i === idx ? p : q)) } : a)) }));

  const byId = useMemo(() => new Map(data.studies.map((s) => [s.id, s])), [data.studies]);
  const regionsPresent = REGIONS.filter((r) => data.studies.some((s) => s.region === r));
  const visible = data.studies.filter((s) => region === "ALL" || s.region === region);
  const groups = useMemo(() => {
    const m = new Map<string, StudyView[]>();
    for (const s of visible) m.set(s.takenOn, [...(m.get(s.takenOn) ?? []), s]);
    return [...m.entries()];
  }, [visible]);
  const activeSlots = slots.filter((s) => byId.has(s.studyId)).slice(-maxSlots);

  const toggle = (s: StudyView) => {
    if (!isImage(s)) {
      const pdf = s.files.find((f) => f.mime === "application/pdf");
      if (pdf) window.open(pdf.url, "_blank", "noopener");
      return;
    }
    setSlots((cur) => {
      if (cur.some((x) => x.studyId === s.id)) return cur.filter((x) => x.studyId !== s.id);
      return [...cur, { studyId: s.id, fileIdx: 0 }].slice(-maxSlots);
    });
  };

  const zoomAll = (factor: number) => {
    if (linked) setShared((t) => ({ ...t, scale: Math.min(8, Math.max(1, t.scale * factor)), ...(t.scale * factor <= 1 ? { x: 0, y: 0 } : {}) }));
    else setOwn((o) => Object.fromEntries(activeSlots.map((s) => {
      const t = o[s.studyId] ?? IDENTITY;
      const scale = Math.min(8, Math.max(1, t.scale * factor));
      return [s.studyId, scale === 1 ? IDENTITY : { ...t, scale }];
    })));
  };
  const resetAll = () => {
    setShared(IDENTITY);
    setOwn({});
    setInvert(false);
    setContrast(1);
    setBrightness(1);
  };

  const remove = (s: StudyView) =>
    start(async () => {
      const res = await deleteImagingStudy(s.id);
      if (!res.ok) return void toast.error(res.error);
      setSlots((cur) => cur.filter((x) => x.studyId !== s.id));
      toast("Image removed", {
        action: { label: "Undo", onClick: async () => { await restoreImagingStudy(s.id); router.refresh(); } },
      });
      router.refresh();
    });

  /** Quick compare: earliest pre-op vs the latest film of the same region and side. */
  const prePost = useMemo(() => {
    const imgs = data.studies.filter(isImage);
    const pre = [...imgs].reverse().find((s) => s.phase === "PRE_OP");
    if (!pre) return null;
    const latest = imgs.find((s) => s.region === pre.region && s.side === pre.side && s.id !== pre.id);
    return latest ? [pre, latest] : null;
  }, [data.studies]);

  return (
    <div className="pb-20 md:pb-0">
      <div className="mb-4 flex items-center gap-2">
        <Link
          href={`/patients/${data.patient.id}`}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground coarse:size-11"
        >
          <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{data.patient.name}, back to profile</span>
        </Link>
        <PatientBanner
          compact
          className="min-w-0 flex-1"
          name={data.patient.name}
          ageSex={`${data.patient.age ?? "—"} ${SEX_SHORT[data.patient.sex] ?? ""}`.trim()}
          uhid={data.patient.uhid}
          meta={data.studies.length ? [`${data.studies.length} ${data.studies.length === 1 ? "study" : "studies"}`] : undefined}
          actions={
            prePost || canEdit ? (
              <>
                {prePost && (
                  <Button variant="outline" size="sm" onClick={() => setSlots(prePost.map((s) => ({ studyId: s.id, fileIdx: 0 })))}>
                    Pre-op vs latest
                  </Button>
                )}
                {canEdit && (
                  <Button size="sm" onClick={() => setUploadOpen(true)}>
                    <Plus strokeWidth={1.75} /> Add imaging
                  </Button>
                )}
              </>
            ) : undefined
          }
        />
      </div>

      {data.studies.length === 0 ? (
        <div className="surface">
          <EmptyState icon={Images} title="No imaging yet">
            Photograph an X-ray film or upload JPEG / PDF reports. {canEdit && <Button size="sm" className="mt-3" onClick={() => setUploadOpen(true)}><Plus strokeWidth={1.75} /> Add imaging</Button>}
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-5">
          {/* Viewer (first on phones and tablets) */}
          <section className="min-w-0 lg:col-start-2 lg:row-start-1" aria-label="Viewer">
            <Toolbar
              count={activeSlots.length}
              linked={linked}
              onLinked={() => {
                setLinked((l) => !l);
                setOwn({});
                setShared(IDENTITY);
              }}
              onZoom={zoomAll}
              onReset={resetAll}
              invert={invert}
              onInvert={() => setInvert((v) => !v)}
              contrast={contrast}
              onContrast={setContrast}
              brightness={brightness}
              onBrightness={setBrightness}
              canMeasure={canEdit}
              tool={tool}
              onTool={(t) => {
                setTool((cur) => (cur === t ? null : t));
                setSelected(null);
                if (t) setShowAnn(true);
              }}
              showAnn={showAnn}
              onShowAnn={() => setShowAnn((v) => !v)}
            />
            {tool && (
              <p className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-brand/30 bg-brand-subtle px-3 py-1.5 text-sm text-brand" role="status">
                <b>{TOOL_LABEL[tool]}:</b> {TOOL_HINT[tool]} Pinch or use the zoom buttons to zoom.
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setTool(null)}>Done</Button>
              </p>
            )}
            {activeSlots.length === 0 ? (
              <div className="surface flex h-64 items-center justify-center px-4 text-center text-sm text-muted-foreground">
                Tap images below to view and compare
              </div>
            ) : (
              <div className={cn("grid grid-cols-1 gap-2 md:gap-3", activeSlots.length >= 2 && "md:grid-cols-2", activeSlots.length >= 3 && "xl:grid-cols-4")}>
                {activeSlots.map((slot) => {
                  const s = byId.get(slot.studyId)!;
                  const imgs = s.files.filter((f) => f.mime.startsWith("image/"));
                  const f = imgs[slot.fileIdx] ?? imgs[0];
                  return (
                    <figure key={slot.studyId} className="m-0 min-w-0 overflow-hidden rounded-lg border bg-black">
                      <figcaption className="flex min-h-11 items-center gap-2 border-b bg-card px-3 py-1.5 text-sm">
                        <span className="num shrink-0 font-semibold">{dayFmt.format(new Date(`${s.takenOn}T00:00:00Z`))}</span>
                        <span className="min-w-0 truncate text-muted-foreground">
                          {REGION_LABEL[s.region]} {SIDE_SHORT[s.side]}{s.view ? ` · ${s.view}` : ""}
                        </span>
                        {s.phase !== "OTHER" && <PhaseTag>{PHASE_LABEL[s.phase]}</PhaseTag>}
                        <button
                          type="button"
                          onClick={() => setSlots((cur) => cur.filter((x) => x.studyId !== s.id))}
                          className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground coarse:size-11"
                          aria-label="Close this image"
                        >
                          <X className="size-4" strokeWidth={1.75} />
                        </button>
                      </figcaption>
                      <ZoomPane
                        drawing={!!tool}
                        onNaturalSize={(w, h) => setNatural((n) => (n[f.url] ? n : { ...n, [f.url]: [w, h] }))}
                        overlay={(zoom) => {
                          const fileIdx = s.files.indexOf(f);
                          const size = f.width && f.height ? [f.width, f.height] : natural[f.url];
                          const list = (ann[s.id] ?? []).filter((a) => a.fileIdx === fileIdx);
                          if (!size || (!showAnn && !tool)) return null;
                          return (
                            <AnnotationLayer
                              width={size[0]}
                              height={size[1]}
                              zoom={zoom}
                              annotations={showAnn ? list : []}
                              allForScale={ann[s.id] ?? []}
                              fileIdx={fileIdx}
                              tool={tool}
                              editable={canEdit}
                              selectedId={selected?.studyId === s.id ? selected.id : null}
                              onSelect={(id) => setSelected(id ? { studyId: s.id, id } : null)}
                              onAdd={(kind, pts) => addAnnotation(s.id, fileIdx, kind, pts)}
                              onMove={(id, idx, p) => movePoint(s.id, id, idx, p)}
                              onMoveEnd={() => persist(s.id, ann[s.id] ?? [])}
                            />
                          );
                        }}
                        src={f.url}
                        alt={`${REGION_LABEL[s.region]} ${s.view ?? ""} ${dayFmt.format(new Date(`${s.takenOn}T00:00:00Z`))}`}
                        transform={linked ? shared : own[s.id] ?? IDENTITY}
                        onTransform={(t) => (linked ? setShared(t) : setOwn((o) => ({ ...o, [s.id]: t })))}
                        invert={invert}
                        contrast={contrast}
                        brightness={brightness}
                        className={cn(
                          // Tablet+: a portrait film-shaped frame (3:4) capped at the window height, so a narrow
                          // side-by-side column isn't mostly black letterbox above and below the film.
                          "h-[56dvh] md:aspect-[3/4] md:h-auto md:max-h-[calc(100dvh-260px)] md:min-h-[420px]",
                          activeSlots.length > 2 && "xl:max-h-[calc(100dvh-240px)]",
                        )}
                      />
                      <MeasurementList
                        list={(ann[s.id] ?? []).filter((a) => a.fileIdx === s.files.indexOf(f))}
                        scale={mmPerPx(ann[s.id] ?? [], s.files.indexOf(f))}
                        selectedId={selected?.studyId === s.id ? selected.id : null}
                        onSelect={(id) => {
                          setTool(null);
                          setShowAnn(true);
                          setSelected(id ? { studyId: s.id, id } : null);
                        }}
                        onDelete={canEdit ? (id) => removeAnnotation(s.id, id) : undefined}
                      />
                      {imgs.length > 1 && (
                        <div className="flex gap-1 border-t bg-card p-1.5">
                          {imgs.map((_, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setSlots((cur) => cur.map((x) => (x.studyId === s.id ? { ...x, fileIdx: i } : x)))}
                              className={cn("num h-8 min-w-8 rounded-md px-2 text-sm font-medium coarse:h-10 coarse:min-w-10", i === slot.fileIdx ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                            >
                              {i + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </figure>
                  );
                })}
              </div>
            )}
          </section>

          {/* Gallery */}
          <aside className="min-w-0 lg:sticky lg:top-[88px] lg:col-start-1 lg:row-start-1 lg:max-h-[calc(100dvh-104px)] lg:overflow-y-auto" aria-label="All imaging">
            <div className="mb-3 flex flex-wrap gap-1.5">
              <ChipGroup
                size="sm"
                options={[{ value: "ALL", label: `All · ${data.studies.length}` }, ...regionsPresent.map((r) => ({ value: r, label: REGION_LABEL[r] }))]}
                value={region}
                onChange={(v) => setRegion(v ?? "ALL")}
                aria-label="Filter by region"
              />
            </div>
            <p className="mb-3 text-caption text-muted-foreground">Tap to compare up to {maxSlots}. Pinch or scroll to zoom; double-tap to reset.</p>
            <ol className="grid gap-4">
              {groups.map(([date, items]) => (
                <li key={date}>
                  <h3 className="eyebrow mb-2">{dayFmt.format(new Date(`${date}T00:00:00Z`))}</h3>
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-2">
                    {items.map((s) => {
                      const sel = activeSlots.findIndex((x) => x.studyId === s.id);
                      const img = s.files.find((f) => f.mime.startsWith("image/"));
                      return (
                        <li key={s.id} className="relative">
                          <button
                            type="button"
                            onClick={() => toggle(s)}
                            aria-pressed={sel >= 0}
                            className={cn(
                              "block w-full overflow-hidden rounded-lg border bg-card text-left transition-colors duration-150",
                              sel >= 0 ? "border-brand ring-2 ring-brand" : "border-border hover:border-border-strong",
                            )}
                          >
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element -- private signed thumbnail
                              <img src={img.thumbUrl} alt="" loading="lazy" className="aspect-[3/4] w-full bg-black object-cover" />
                            ) : (
                              <span className="flex aspect-[3/4] flex-col items-center justify-center gap-1 bg-surface-sunken text-caption font-medium text-muted-foreground">
                                <FileText className="size-6" strokeWidth={1.75} aria-hidden /> PDF
                              </span>
                            )}
                            <span className="block border-t px-2 py-1.5 leading-tight">
                              <span className="block truncate text-caption font-medium text-foreground">
                                {SIDE_SHORT[s.side] && <b className="font-semibold text-ink">{SIDE_SHORT[s.side]} </b>}
                                {s.phase !== "OTHER" ? PHASE_LABEL[s.phase] : s.view ?? MODALITY_LABEL[s.modality]}
                                <span className="sr-only">{`, ${MODALITY_LABEL[s.modality]} ${REGION_LABEL[s.region]}${s.view ? ` ${s.view}` : ""}`}</span>
                              </span>
                              <span aria-hidden className="mt-0.5 block truncate text-caption text-subtle-foreground">
                                {REGION_LABEL[s.region]}{s.phase !== "OTHER" && s.view ? ` · ${s.view}` : ""}
                              </span>
                            </span>
                          </button>
                          {sel >= 0 && (
                            <span className="num pointer-events-none absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-brand text-caption font-bold text-brand-foreground">
                              {sel + 1}
                            </span>
                          )}
                          {canEdit && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/75 coarse:size-10"
                                  aria-label="Image options"
                                >
                                  <MoreVertical className="size-4" strokeWidth={1.75} />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setEditing(s)}><Pencil /> Edit tags</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => remove(s)} className="text-danger"><Trash2 /> Remove</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}

      {canEdit && (
        <UploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          patientId={data.patient.id}
          defaults={{ region: data.defaults.region, side: data.defaults.side }}
          cases={data.cases}
          onUploaded={(id) => setSlots((cur) => [...cur, { studyId: id, fileIdx: 0 }].slice(-maxSlots))}
        />
      )}
      {editing && <EditTagsDialog study={editing} cases={data.cases} onClose={() => setEditing(null)} />}
      {calPending && (
        <CalibrationDialog
          onCancel={() => setCalPending(null)}
          onSave={(mm) => {
            const { studyId, a: cal } = calPending;
            // One calibration per image: a new one replaces the old.
            persist(studyId, [...(ann[studyId] ?? []).filter((x) => !(x.kind === "calibration" && x.fileIdx === cal.fileIdx)), { ...cal, mm }]);
            setCalPending(null);
            setTool(null);
            toast.success(`Calibrated: lines on this image now show mm`);
          }}
        />
      )}
    </div>
  );
}

function Tool({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClick}
          aria-label={label}
          aria-pressed={active}
          className={cn(
            "text-muted-foreground hover:bg-card hover:text-foreground [&_svg]:stroke-[1.75]",
            active && "bg-brand-subtle text-brand shadow-pressed hover:bg-brand-subtle hover:text-brand",
          )}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

const TOOL_ICON: Record<AnnotationKind, React.ReactNode> = { line: <Ruler />, angle: <DraftingCompass />, cobb: <Spline />, calibration: <Scaling /> };

/** The measurements on one image, as text: readable by screen readers, and the easy way to select or delete on touch. */
function MeasurementList({ list, scale, selectedId, onSelect, onDelete }: {
  list: Annotation[]; scale: number | null; selectedId: string | null;
  onSelect: (id: string | null) => void; onDelete?: (id: string) => void;
}) {
  if (!list.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5 border-t bg-card px-2 py-1.5" aria-label="Measurements">
      {list.map((a) => (
        <li key={a.id} className={cn("flex items-center rounded-full border text-sm", a.id === selectedId ? "border-brand/50 bg-brand-subtle text-brand" : "border-border bg-card")}>
          <button type="button" className="num flex min-h-8 items-center gap-1 px-2.5 coarse:min-h-11" onClick={() => onSelect(a.id === selectedId ? null : a.id)} aria-pressed={a.id === selectedId}>
            <span className="text-muted-foreground">{KIND_NAME[a.kind]}</span> {measureLabel(a, scale)}
          </button>
          {onDelete && (
            <button type="button" className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground coarse:size-11" aria-label={`Delete ${KIND_NAME[a.kind].toLowerCase()} ${measureLabel(a, scale)}`} onClick={() => onDelete(a.id)}>
              <X className="size-3.5" strokeWidth={1.75} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function Toolbar(p: {
  count: number; linked: boolean; onLinked: () => void; onZoom: (f: number) => void; onReset: () => void;
  invert: boolean; onInvert: () => void; contrast: number; onContrast: (v: number) => void; brightness: number; onBrightness: (v: number) => void;
  canMeasure: boolean; tool: AnnotationKind | null; onTool: (t: AnnotationKind | null) => void; showAnn: boolean; onShowAnn: () => void;
}) {
  return (
    <div className="surface mb-2 flex items-center gap-1.5 p-1.5 max-md:scrollbar-none max-md:overflow-x-auto md:flex-wrap">
      <ToolGroup label="View">
        <Tool label="Zoom in" onClick={() => p.onZoom(1.25)}><ZoomIn /></Tool>
        <Tool label="Zoom out" onClick={() => p.onZoom(0.8)}><ZoomOut /></Tool>
        <Tool label="Reset view" onClick={p.onReset}><RotateCcw /></Tool>
        {p.count > 1 && (
          <Tool label={p.linked ? "Zoom linked across images" : "Zoom each image separately"} onClick={p.onLinked} active={p.linked}>
            {p.linked ? <Link2 /> : <Link2Off />}
          </Tool>
        )}
      </ToolGroup>
      <ToolGroup label="Image adjustments">
        <Tool label="Invert" onClick={p.onInvert} active={p.invert}><Contrast /></Tool>
        <label className="flex items-center gap-1.5 px-1.5 text-sm text-muted-foreground">
          <Contrast className="size-4" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">Contrast</span>
          <input type="range" min={0.6} max={2.2} step={0.05} value={p.contrast} onChange={(e) => p.onContrast(Number(e.target.value))} className="h-9 w-20 accent-brand coarse:h-11 md:w-28" aria-label="Contrast" />
        </label>
        <label className="flex items-center gap-1.5 px-1.5 text-sm text-muted-foreground">
          <SunMedium className="size-4" strokeWidth={1.75} aria-hidden />
          <input type="range" min={0.5} max={1.8} step={0.05} value={p.brightness} onChange={(e) => p.onBrightness(Number(e.target.value))} className="h-9 w-20 accent-brand coarse:h-11 md:w-28" aria-label="Brightness" />
        </label>
      </ToolGroup>
      <ToolGroup label="Measure">
        {p.canMeasure && (["line", "angle", "cobb", "calibration"] as const).map((k) => (
          <Tool key={k} label={`Measure: ${TOOL_LABEL[k]}`} onClick={() => p.onTool(k)} active={p.tool === k}>{TOOL_ICON[k]}</Tool>
        ))}
        <Tool label={p.showAnn ? "Hide measurements" : "Show measurements"} onClick={p.onShowAnn} active={!p.showAnn}>{p.showAnn ? <Eye /> : <EyeOff />}</Tool>
      </ToolGroup>
    </div>
  );
}

/** A cluster of related toolbar buttons in a sunken well, so each group reads as one control. */
function ToolGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-0.5 rounded-lg bg-surface-sunken p-0.5 md:flex-wrap">
      {children}
    </div>
  );
}

/** Surgical stage of a film (Pre-op, Post-op, 6 weeks...): an identity label, not a status. */
function PhaseTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-ink-subtle px-2.5 text-caption font-medium whitespace-nowrap text-ink">{children}</span>;
}

const PHASES = (["OTHER", "PRE_OP", "POST_OP", "WEEK_6", "MONTH_3", "MONTH_6", "YEAR_1"] as const).map((v) => ({
  value: v, label: v === "OTHER" ? "Not surgical" : PHASE_LABEL[v],
}));
const SIDES = [
  { value: "RIGHT", label: "Right" }, { value: "LEFT", label: "Left" },
  { value: "BILATERAL", label: "Both" }, { value: "NOT_APPLICABLE", label: "N/A" },
];

/** Ask for the real length of the calibration object (default: the common 25 mm marker ball). */
function CalibrationDialog({ onSave, onCancel }: { onSave: (mm: number) => void; onCancel: () => void }) {
  const [mm, setMm] = useState("25");
  const n = Number(mm);
  const ok = Number.isFinite(n) && n > 0 && n <= 2000;
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onCancel()}
      title="Calibrate this image"
      description="How long is the object you just measured? Lines on this image will then show millimetres."
      footer={<Button size="lg" className="w-full md:w-auto" disabled={!ok} onClick={() => onSave(n)}>Save calibration</Button>}
    >
      <Field label="Real length (mm)" htmlFor="cal-mm" hint="Marker balls are usually 25 mm. Measure on the same plane as the bone for accuracy.">
        <Input id="cal-mm" inputMode="decimal" value={mm} onChange={(e) => setMm(e.target.value.replace(/[^\d.]/g, ""))} className="num w-32" autoFocus />
      </Field>
    </ResponsiveDialog>
  );
}

function EditTagsDialog({ study, cases, onClose }: { study: StudyView; cases: { id: string; label: string }[]; onClose: () => void }) {
  const router = useRouter();
  const [region, setRegion] = useState(study.region);
  const [side, setSide] = useState<string>(study.side);
  const [phase, setPhase] = useState<string>(study.phase);
  const [view, setView] = useState<string | null>(study.view);
  const [takenOn, setTakenOn] = useState(study.takenOn);
  const [caseId, setCaseId] = useState<string | null>(study.surgeryCaseId);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await updateImagingStudy(study.id, {
        modality: study.modality, region, side: side as "RIGHT", phase: phase as "OTHER", view: view ?? undefined,
        takenOn, note: study.note ?? undefined, surgeryCaseId: caseId,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Tags updated");
      onClose();
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Edit tags"
      footer={<Button size="lg" className="w-full md:w-auto" onClick={save} disabled={pending}>Save</Button>}
    >
      <div className="grid grid-cols-1 gap-5">
        <Field label="Region"><ChipGroup size="sm" options={REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} value={region} onChange={(v) => v && setRegion(v as typeof region)} /></Field>
        <Field label="Side"><ChipGroup size="sm" options={SIDES} value={side} onChange={(v) => v && setSide(v)} /></Field>
        <Field label="View"><ChipGroup size="sm" options={VIEWS[region]} value={view} onChange={setView} /></Field>
        <Field label="Stage"><ChipGroup size="sm" options={PHASES} value={phase} onChange={(v) => v && setPhase(v)} /></Field>
        {cases.length > 0 && <Field label="Surgical case"><ChipGroup size="sm" options={cases.map((c) => ({ value: c.id, label: c.label }))} value={caseId} onChange={setCaseId} /></Field>}
        <Field label="Date taken" htmlFor="edit-date">
          <Input id="edit-date" type="date" value={takenOn} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setTakenOn(e.target.value)} className="num w-48" />
        </Field>
      </div>
    </ResponsiveDialog>
  );
}
