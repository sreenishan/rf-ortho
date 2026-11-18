import type { Bundle, Resource } from "./builders";

/**
 * Structural checks for our document bundles — the rules that would make an HIU reject a bundle outright.
 * Not a substitute for the official HL7 validator with the NRCeS IG (run that before sandbox certification),
 * but cheap enough to run on every share and in unit tests.
 */
const DATE_TIME = /^\d{4}(-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/;
const UUID_URN = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const REQUIRED: Record<string, string[]> = {
  Composition: ["status", "type", "subject", "date", "author", "title"],
  Patient: ["identifier", "name"],
  Practitioner: ["name"],
  Organization: ["name"],
  Condition: ["code", "subject"],
  Observation: ["status", "code", "subject"],
  MedicationRequest: ["status", "intent", "medicationCodeableConcept", "subject"],
  ServiceRequest: ["status", "intent", "code", "subject"],
  Appointment: ["status", "participant"],
  Procedure: ["status", "code", "subject"],
  Device: [],
};

const DATE_FIELDS = ["date", "recordedDate", "authoredOn", "effectiveDateTime", "performedDateTime", "start", "end", "birthDate"];

function* references(node: unknown, path: string): Generator<[string, string]> {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) yield* references(node[i], `${path}[${i}]`);
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "reference" && typeof v === "string") yield [path, v];
      else yield* references(v, `${path}.${k}`);
    }
  }
}

export function validateBundle(b: Bundle): string[] {
  const errors: string[] = [];
  if (b.resourceType !== "Bundle") errors.push("resourceType must be Bundle");
  if (b.type !== "document") errors.push("Bundle.type must be document");
  if (!b.identifier?.value) errors.push("Bundle.identifier is required for documents");
  if (!b.timestamp || !DATE_TIME.test(b.timestamp)) errors.push("Bundle.timestamp must be a FHIR dateTime");
  if (!b.entry?.length) return [...errors, "Bundle has no entries"];
  if (b.entry[0].resource.resourceType !== "Composition") errors.push("First entry must be the Composition");

  const fullUrls = new Set<string>();
  for (const [i, en] of b.entry.entries()) {
    const r = en.resource as Resource;
    const where = `entry[${i}] ${r?.resourceType ?? "?"}`;
    if (!UUID_URN.test(en.fullUrl)) errors.push(`${where}: fullUrl must be urn:uuid`);
    if (fullUrls.has(en.fullUrl)) errors.push(`${where}: duplicate fullUrl`);
    fullUrls.add(en.fullUrl);
    if (en.fullUrl !== `urn:uuid:${r.id}`) errors.push(`${where}: id does not match fullUrl`);
    const req = REQUIRED[r.resourceType];
    if (!req) errors.push(`${where}: unexpected resource type`);
    for (const f of req ?? []) {
      const v = r[f];
      if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) errors.push(`${where}: missing ${f}`);
    }
    for (const f of DATE_FIELDS) {
      if (typeof r[f] === "string" && !DATE_TIME.test(r[f] as string)) errors.push(`${where}: ${f} is not a FHIR date/dateTime`);
    }
  }

  for (const [i, en] of b.entry.entries()) {
    for (const [path, target] of references(en.resource, "")) {
      if (!fullUrls.has(target)) errors.push(`entry[${i}] ${en.resource.resourceType}${path}: unresolved reference ${target}`);
    }
  }

  // Every clinical entry must be reachable from a Composition section (shared identity resources are exempt).
  const comp = b.entry[0].resource as Resource & { section?: { entry?: { reference: string }[] }[] };
  const inSections = new Set((comp.section ?? []).flatMap((s) => (s.entry ?? []).map((e) => e.reference)));
  for (const en of b.entry.slice(1)) {
    if (["Patient", "Practitioner", "Organization"].includes(en.resource.resourceType)) continue;
    if (!inSections.has(en.fullUrl)) errors.push(`${en.resource.resourceType} ${en.fullUrl} is not listed in any Composition section`);
  }
  return errors;
}
