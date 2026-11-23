"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, restore, softDelete, stamp } from "@/lib/scoped-db";
import { verifyReceipt } from "@/features/imaging/processing";
import { prescriptionHtml, type Letterhead as DocLetterhead } from "@/pdf-templates/prescription";
import { fontFaceCss, injectHeadStyle } from "@/pdf-templates/fonts";
import {
  clinicSchema, drugSetSchema, prefsSchema, templateOverrideSchema, userSchema,
  type ClinicInput, type DrugSetInput, type PrefsInput, type UserInput,
} from "./schema";
import type { ClinicSettings, Letterhead } from "./queries";

const id = z.string().cuid();
const DOCTOR = ["DOCTOR" as const];

// ── Clinic & letterhead ─────────────────────────────────────

export async function updateClinic(input: ClinicInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const v = clinicSchema.parse(input);
    const d = db(ctx);
    const clinic = await d.clinic.findFirstOrThrow({});
    const lh = (clinic.letterhead ?? {}) as Letterhead;
    let logoKey = lh.logoKey;
    if (v.logo === "remove") logoKey = undefined;
    else if (v.logo !== "keep") {
      if (!verifyReceipt(ctx.clinicId, v.logo.file, v.logo.receipt, "branding")) throw new Error("Logo upload expired. Add it again.");
      logoKey = v.logo.file.key;
    }
    await d.clinic.update({
      where: { id: ctx.clinicId },
      data: {
        name: v.name,
        address: v.address,
        phone: v.phone,
        email: v.email,
        hfrId: v.hfrId,
        letterhead: {
          ...lh,
          headerLines: [v.name, ...(v.tagline ? [v.tagline] : [])],
          footer: v.footer ?? undefined,
          accentHex: v.accentHex,
          logoKey,
        },
      },
    });
    revalidatePath("/", "layout");
    return null;
  });
}

/** Render the letterhead draft on a sample prescription for the live preview. */
export async function previewLetterhead(input: Omit<ClinicInput, "logo"> & { logoUrl: string | null }) {
  const { user } = await requireActionUser();
  const v = clinicSchema.omit({ logo: true }).safeParse(input);
  const data = v.success ? v.data : { name: input.name || "Clinic", tagline: null, address: input.address || "", phone: null, email: null, footer: null, accentHex: "#0F766E", hfrId: null };
  const lh: DocLetterhead = {
    clinicName: data.name,
    headerLines: [data.name, ...(data.tagline ? [data.tagline] : [])],
    address: data.address,
    phone: data.phone,
    email: data.email,
    footer: data.footer ?? undefined,
    accentHex: data.accentHex,
    // Only our own signed file URLs or a local preview blob may go into the preview HTML.
    logoDataUri:
      input.logoUrl && /^(\/api\/files\/[\w\-./]+\?exp=\d+&sig=[\w-]+|blob:https?:\/\/[\w.:-]+\/[\w-]+)$/.test(input.logoUrl)
        ? input.logoUrl.replace(/&/g, "&amp;")
        : null,
  };
  const html = prescriptionHtml({
    letterhead: lh,
    doctor: { name: user.name, qualifications: user.qualifications, registrationNo: null },
    patient: { name: "Sample Patient", ageSex: "54 / F", uhid: "RFO-000000", mobile: "" },
    date: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date()),
    lang: "en",
    complaint: "Knee pain",
    regionSide: "Knee · Right",
    findings: [{ label: "Pain (VAS)", value: "6/10" }, { label: "McMurray", value: "+ R" }],
    diagnoses: [{ code: "M17.1", label: "Other primary gonarthrosis (unilateral)" }],
    items: [
      { drug: "Etoricoxib", strength: "60 mg", form: "Tab", dose: "1", frequency: "0-0-1", timing: "After food", durationDays: 7 },
      { drug: "Pantoprazole", strength: "40 mg", form: "Tab", dose: "1", frequency: "1-0-0", timing: "Before breakfast", durationDays: 7 },
    ],
    investigations: ["X-ray knee AP + lateral (standing)"],
    advice: "Quadriceps strengthening exercises daily.",
    followUp: "in 2 weeks",
  });
  // Same bundled fonts as the PDF, served from our own origin (the page CSP allows no third-party fonts).
  return injectHeadStyle(html, fontFaceCss((file) => `/pdf-fonts/${file}`));
}

// ── Drug sets (favourites) ───────────────────────────────────

export async function saveDrugSet(setId: string | null, input: DrugSetInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const v = drugSetSchema.parse(input);
    const d = db(ctx);
    const data = {
      name: v.name, region: v.region, items: v.items, investigations: v.investigations, advice: v.advice || null,
      ownerId: v.shared ? null : ctx.userId,
    };
    if (setId) {
      const cur = await d.drugSet.findFirstOrThrow({ where: { id: id.parse(setId) } });
      if (cur.ownerId && cur.ownerId !== ctx.userId) throw new Error("This is another doctor’s personal set");
      await d.drugSet.update({ where: { id: cur.id }, data });
    } else {
      await d.drugSet.create({ data: { ...stamp(ctx), ...data } });
    }
    revalidatePath("/settings/favourites");
    return null;
  });
}

export async function deleteDrugSet(setId: string, undo = false) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const sid = id.parse(setId);
    if (undo) await restore(ctx, "drugSet", sid);
    else {
      const cur = await db(ctx).drugSet.findFirstOrThrow({ where: { id: sid } });
      if (cur.ownerId && cur.ownerId !== ctx.userId) throw new Error("This is another doctor’s personal set");
      await softDelete(ctx, "drugSet", sid);
    }
    revalidatePath("/settings/favourites");
    return null;
  });
}

export async function savePreferences(input: PrefsInput) {
  return run(async () => {
    const { ctx, user } = await requireActionUser(DOCTOR);
    const v = prefsSchema.parse(input);
    const cur = (user.preferences ?? {}) as Record<string, unknown>;
    await db(ctx).user.update({ where: { id: ctx.userId }, data: { preferences: { ...cur, ...v } } });
    return null;
  });
}

// ── Templates ────────────────────────────────────────────────

/** Hide template fields the clinic never uses (applies to everyone in the clinic). */
export async function saveTemplateOverride(input: z.input<typeof templateOverrideSchema>) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const v = templateOverrideSchema.parse(input);
    const d = db(ctx);
    const clinic = await d.clinic.findFirstOrThrow({});
    const settings = (clinic.settings ?? {}) as ClinicSettings;
    await d.clinic.update({
      where: { id: ctx.clinicId },
      data: { settings: { ...settings, templateOverrides: { ...(settings.templateOverrides ?? {}), [v.templateId]: { hiddenFields: v.hiddenFields } } } },
    });
    revalidatePath("/settings/templates");
    return null;
  });
}

// ── Users & roles ────────────────────────────────────────────

async function assertDoctorRemains(ctx: Parameters<typeof db>[0], excludingId: string) {
  const n = await db(ctx).user.count({ where: { role: "DOCTOR", active: true, id: { not: excludingId } } });
  if (n === 0) throw new Error("The clinic needs at least one active doctor");
}

export async function createUser(input: UserInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const v = userSchema.parse(input);
    try {
      await db(ctx).user.create({ data: { ...stamp(ctx), ...v } });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new Error("This mobile number, username or email is already used by another account");
      throw e;
    }
    revalidatePath("/settings/users");
    return null;
  });
}

export async function updateUser(userId: string, input: UserInput) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const v = userSchema.parse(input);
    const uid = id.parse(userId);
    const d = db(ctx);
    const cur = await d.user.findFirstOrThrow({ where: { id: uid } });
    if (cur.role === "DOCTOR" && v.role !== "DOCTOR") await assertDoctorRemains(ctx, uid);
    // A doctor's username (and so their sign-in) can only be changed by the platform team, never inside the clinic.
    if (cur.role === "DOCTOR" && cur.username && v.username !== cur.username) throw new Error("A doctor’s username can only be changed by the RF Health Ortho team");
    try {
      await d.user.update({ where: { id: uid }, data: v });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new Error("This mobile number, username or email is already used by another account");
      throw e;
    }
    revalidatePath("/settings/users");
    return null;
  });
}

/** Deactivate instead of deleting: their name stays on past records and the audit trail. */
export async function setUserActive(userId: string, active: boolean) {
  return run(async () => {
    const { ctx } = await requireActionUser(DOCTOR);
    const uid = id.parse(userId);
    if (uid === ctx.userId && !active) throw new Error("You can’t deactivate yourself");
    const d = db(ctx);
    const cur = await d.user.findFirstOrThrow({ where: { id: uid } });
    if (!active && cur.role === "DOCTOR") await assertDoctorRemains(ctx, uid);
    await d.user.update({ where: { id: uid }, data: { active } });
    revalidatePath("/settings/users");
    return null;
  });
}


// ── Voice dictation (P1) ─────────────────────────────────────

/**
 * Clinic-wide dictation policy. "device" (default): on-device recognition only; audio never leaves the computer.
 * "cloud": also allow the browser's cloud speech service (audio goes to the browser vendor, outside India).
 * "off": no microphone buttons. Doctors only; the change is audited with the clinic update.
 */
export async function saveDictationMode(mode: "device" | "cloud" | "off") {
  return run(async () => {
    const { ctx, user } = await requireActionUser();
    if (user.role !== "DOCTOR") throw new Error("Only doctors can change this");
    const m = z.enum(["device", "cloud", "off"]).parse(mode);
    const d = db(ctx);
    const clinic = await d.clinic.findFirstOrThrow({ select: { settings: true } });
    await d.clinic.update({ where: { id: ctx.clinicId }, data: { settings: { ...((clinic.settings ?? {}) as object), dictation: m } } });
    revalidatePath("/", "layout");
    return null;
  });
}
