import "server-only";
import { basePrisma } from "./db";
import type { AuditAction, Prisma, Role } from "@/generated/prisma/client";

export type Ctx = {
  clinicId: string;
  userId: string;
  role: Role;
  ip?: string | null;
  ua?: string | null;
};

/** Models that carry `deletedAt` — never hard-deleted, filtered out of reads by default. */
const SOFT_DELETE = new Set([
  "User", "Patient", "Appointment", "Encounter", "Diagnosis", "Prescription", "DrugSet",
  "ImagingStudy", "SurgeryCase", "OpNote", "Implant", "OutcomeScore",
]);

const READ_OPS = new Set([
  "findMany", "findFirst", "findFirstOrThrow", "findUnique", "findUniqueOrThrow",
  "count", "aggregate", "groupBy",
]);
const WHERE_WRITE_OPS = new Set(["update", "updateMany", "updateManyAndReturn", "upsert"]);

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyArgs = any;

/**
 * Clinic-scoped, audited Prisma client.
 * - Injects `clinicId` into every where clause and verifies it on create.
 * - Filters soft-deleted rows unless the query names `deletedAt` explicitly.
 * - Blocks hard deletes (use `softDelete`).
 * - Writes CREATE / UPDATE rows to audit_log (VIEW is logged explicitly via `audit.view`).
 */
export function db(ctx: Ctx) {
  return basePrisma.$extends({
    name: "clinic-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const a = (args ?? {}) as AnyArgs;

          if (model === "AuditLog") {
            if (operation !== "create" && !READ_OPS.has(operation)) throw new Error("audit_log is append-only");
            if (READ_OPS.has(operation)) a.where = { ...a.where, clinicId: ctx.clinicId };
            return query(a);
          }

          if (model === "Clinic") {
            if (READ_OPS.has(operation) || WHERE_WRITE_OPS.has(operation)) a.where = { ...a.where, id: ctx.clinicId };
            else throw new Error(`Clinic.${operation} not allowed from app code`);
            if (operation === "update") {
              const result = await query(a);
              await writeAudit(ctx, "UPDATE", "Clinic", ctx.clinicId, null, diffKeys(a.data));
              return result;
            }
            return query(a);
          }

          if (operation === "delete" || operation === "deleteMany") {
            throw new Error(`Hard delete of ${model} is not allowed — use softDelete()`);
          }

          if (READ_OPS.has(operation)) {
            a.where = scopeWhere(model, a.where, ctx);
            return query(a);
          }

          if (operation === "create" || operation === "createManyAndReturn" || operation === "createMany") {
            const rows = Array.isArray(a.data) ? a.data : [a.data];
            for (const r of rows) {
              if (r.clinicId !== ctx.clinicId) throw new Error(`${model}.create: clinicId mismatch`);
            }
            const result = await query(a);
            if (operation === "create") {
              const r = result as AnyArgs;
              await writeAudit(ctx, "CREATE", model, r.id, await resolvePatientId(model, r), null);
            } else {
              await writeAudit(ctx, "CREATE", model, `bulk:${rows.length}`, null, null);
            }
            return result;
          }

          if (WHERE_WRITE_OPS.has(operation)) {
            a.where = { ...a.where, clinicId: ctx.clinicId };
            if (operation === "upsert" && a.create?.clinicId !== ctx.clinicId) {
              throw new Error(`${model}.upsert: clinicId mismatch`);
            }
            let before: AnyArgs = null;
            if (operation === "update") {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              before = await (basePrisma as any)[lowerFirst(model)].findFirst({ where: a.where });
              if (!before) throw new Error(`${model} not found`);
            }
            const result = (await query(a)) as AnyArgs;
            if (operation === "update" || operation === "upsert") {
              await writeAudit(
                ctx,
                before ? "UPDATE" : "CREATE",
                model,
                result.id,
                await resolvePatientId(model, result),
                diff(before, a.data ?? a.update),
              );
            } else {
              await writeAudit(ctx, "UPDATE", model, "bulk", null, diffKeys(a.data));
            }
            return result;
          }

          return query(a);
        },
      },
    },
  });
}

export type DB = ReturnType<typeof db>;

function scopeWhere(model: string, where: AnyArgs, ctx: Ctx) {
  const w = { ...(where ?? {}), clinicId: ctx.clinicId };
  if (SOFT_DELETE.has(model) && !("deletedAt" in (where ?? {}))) w.deletedAt = null;
  return w;
}

/** Fields stamped on every create. */
export function stamp(ctx: Ctx) {
  return { clinicId: ctx.clinicId, createdById: ctx.userId };
}

type SoftDeletable =
  | "patient" | "appointment" | "encounter" | "diagnosis" | "prescription" | "drugSet"
  | "imagingStudy" | "surgeryCase" | "opNote" | "implant" | "outcomeScore" | "user";

export async function softDelete(ctx: Ctx, model: SoftDeletable, id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const delegate = (basePrisma as any)[model];
  const row = await delegate.findFirst({ where: { id, clinicId: ctx.clinicId, deletedAt: null } });
  if (!row) throw new Error("Not found");
  await delegate.update({ where: { id }, data: { deletedAt: new Date() } });
  const modelName = model.charAt(0).toUpperCase() + model.slice(1);
  await writeAudit(ctx, "SOFT_DELETE", modelName, id, await resolvePatientId(modelName, row), null);
}

/** Restore a soft-deleted row (used by undo toasts). */
export async function restore(ctx: Ctx, model: SoftDeletable, id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const delegate = (basePrisma as any)[model];
  const row = await delegate.findFirst({ where: { id, clinicId: ctx.clinicId } });
  if (!row) throw new Error("Not found");
  await delegate.update({ where: { id }, data: { deletedAt: null } });
  const modelName = model.charAt(0).toUpperCase() + model.slice(1);
  await writeAudit(ctx, "UPDATE", modelName, id, await resolvePatientId(modelName, row), { deletedAt: ["(deleted)", null] });
}

async function resolvePatientId(model: string, row: AnyArgs): Promise<string | null> {
  if (!row) return null;
  if (model === "Patient") return row.id;
  if (row.patientId) return row.patientId;
  if (row.encounterId) {
    const e = await basePrisma.encounter.findUnique({ where: { id: row.encounterId }, select: { patientId: true } });
    return e?.patientId ?? null;
  }
  if (row.surgeryCaseId) {
    const s = await basePrisma.surgeryCase.findUnique({ where: { id: row.surgeryCaseId }, select: { patientId: true } });
    return s?.patientId ?? null;
  }
  return null;
}

const SKIP_DIFF = new Set(["updatedAt"]);

function diff(before: AnyArgs, data: AnyArgs): Record<string, unknown> | null {
  if (!data) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (SKIP_DIFF.has(k)) continue;
    const prev = before?.[k];
    const isObj = (x: unknown) => x !== null && typeof x === "object" && !(x instanceof Date);
    if (isObj(v) || isObj(prev)) {
      // Large JSON (template answers, checklists): record that it changed, not the contents.
      if (JSON.stringify(prev) !== JSON.stringify(v)) out[k] = "(json changed)";
    } else if (String(prev) !== String(v)) {
      out[k] = [prev ?? null, v ?? null];
    }
  }
  return Object.keys(out).length ? out : null;
}

function diffKeys(data: AnyArgs) {
  return data ? Object.fromEntries(Object.keys(data).map((k) => [k, "(changed)"])) : null;
}

export async function writeAudit(
  ctx: Ctx,
  action: AuditAction,
  entity: string,
  entityId: string,
  patientId: string | null,
  diffValue: Record<string, unknown> | null,
) {
  await basePrisma.auditLog.create({
    data: {
      clinicId: ctx.clinicId,
      actorId: ctx.userId,
      action,
      entity,
      entityId: String(entityId),
      patientId,
      diff: (diffValue ?? undefined) as Prisma.InputJsonValue | undefined,
      ip: ctx.ip ?? null,
      userAgent: ctx.ua?.slice(0, 255) ?? null,
    },
  });
}

const VIEW_DEDUPE_MS = 5 * 60_000;

export const audit = {
  /** Log a read of patient data. Repeat views by the same user within 5 minutes collapse into one row. */
  view: async (ctx: Ctx, entity: string, entityId: string, patientId: string | null) => {
    const recent = await basePrisma.auditLog.findFirst({
      where: {
        clinicId: ctx.clinicId, actorId: ctx.userId, action: "VIEW", entity, entityId,
        createdAt: { gte: new Date(Date.now() - VIEW_DEDUPE_MS) },
      },
      select: { id: true },
    });
    if (!recent) await writeAudit(ctx, "VIEW", entity, entityId, patientId, null);
  },
  log: writeAudit,
};
