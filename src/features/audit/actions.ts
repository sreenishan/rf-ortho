"use server";

import { z } from "zod";
import { requireActionUser } from "@/lib/auth/session";
import { run } from "@/lib/action";
import { db, writeAudit } from "@/lib/scoped-db";
import { roleLabel } from "@/lib/rbac";

export type AccessEntry = {
  id: string;
  at: string;
  actor: string;
  role: string | null;
  what: string;
  fields: string[];
};

const ENTITY: Record<string, string> = {
  Patient: "profile",
  Encounter: "consult",
  Diagnosis: "diagnosis",
  Prescription: "prescription",
  ImagingStudy: "imaging",
  SurgeryCase: "surgery case",
  OpNote: "op note",
  Implant: "implant",
  FollowUp: "follow-up",
  OutcomeScore: "outcome score",
  OutboundMessage: "WhatsApp message",
  Appointment: "appointment",
  AccessLog: "access log",
  Receipt: "receipt",
  Consent: "consent form",
};
const VERB: Record<string, string> = {
  VIEW: "Viewed",
  CREATE: "Created",
  UPDATE: "Changed",
  SOFT_DELETE: "Removed",
  PRINT: "Printed",
  SHARE: "Shared",
  EXPORT: "Exported",
  LOGIN: "Signed in",
};

/**
 * "Who accessed this patient's record?" — the DPDP access/breach question, answered from audit_log.
 * Doctors only. Shows who, when and what kind of record, plus the names of changed fields; never the values
 * (the diff can hold clinical text). Opening the log is itself logged.
 */
export async function getAccessLog(patientId: string, before?: string) {
  return run(async () => {
    const { ctx } = await requireActionUser(["DOCTOR"]);
    const id = z.string().cuid().parse(patientId);
    const cursor = before ? z.string().regex(/^\d+$/).parse(before) : null;
    const d = db(ctx);
    await d.patient.findFirstOrThrow({ where: { id }, select: { id: true } });
    const rows = await d.auditLog.findMany({
      where: { patientId: id, ...(cursor ? { id: { lt: BigInt(cursor) } } : {}) },
      orderBy: { id: "desc" },
      take: 101,
      select: { id: true, createdAt: true, actorId: true, action: true, entity: true, diff: true },
    });
    const more = rows.length > 100;
    const page = rows.slice(0, 100);
    const actorIds = [...new Set(page.map((r) => r.actorId).filter((a): a is string => !!a && !a.startsWith("system:")))];
    const users = await d.user.findMany({ where: { id: { in: actorIds }, deletedAt: undefined }, select: { id: true, name: true, role: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    const entries: AccessEntry[] = page.map((r) => {
      const u = r.actorId ? byId.get(r.actorId) : undefined;
      const system = r.actorId?.startsWith("system:");
      const diff = (r.diff ?? {}) as Record<string, unknown>;
      return {
        id: r.id.toString(),
        at: r.createdAt.toISOString(),
        actor: u?.name ?? (system ? "Automatic reminders" : "Unknown user"),
        role: u ? roleLabel[u.role] : system ? "System" : null,
        what: `${VERB[r.action] ?? r.action} ${ENTITY[r.entity] ?? r.entity.toLowerCase()}`,
        // Field names only, in words ("statusChangedAt" → "status changed at"); never the values.
        fields: r.action === "UPDATE"
          ? Object.keys(diff).filter((k) => k !== "updatedAt").slice(0, 6).map((k) => k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())
          : [],
      };
    });
    if (!cursor) await writeAudit(ctx, "VIEW", "AccessLog", id, id, null);
    return { entries, nextCursor: more ? page.at(-1)!.id.toString() : null };
  });
}
