import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { ABDM_OFF, guarded, integrations } from "@/lib/integrations";

/**
 * ABDM Milestone 1 — ABHA create / verify / link.
 * The interface mirrors the ABDM v3 enrolment + login flows (OTP-based). `MockAbha` simulates the sandbox;
 * swap in a real implementation (gateway session token, encrypted payloads) without touching UI code.
 *
 * Aadhaar numbers pass through `startCreate` only and are never stored, logged or returned.
 */
export type AbhaProfile = {
  abhaNumber: string; // 91-XXXX-XXXX-XXXX
  abhaAddress: string | null; // name@abdm
  name: string;
  gender: "M" | "F" | "O";
  yearOfBirth: number | null;
  mobileMasked: string | null;
};

export type Demographics = { name: string; sex: "MALE" | "FEMALE" | "OTHER"; yearOfBirth: number | null; mobile: string };

export interface AbhaAdapter {
  /** Existing ABHA: send OTP to the ABHA-linked mobile. */
  startVerify(identifier: string): Promise<{ txnId: string; sentTo: string }>;
  finishVerify(txnId: string, otp: string): Promise<AbhaProfile>;
  /** New ABHA via Aadhaar OTP (eKYC). */
  startCreate(aadhaar: string): Promise<{ txnId: string; sentTo: string }>;
  finishCreate(txnId: string, otp: string, demographics: Demographics): Promise<{ profile: AbhaProfile; addressSuggestions: string[] }>;
  /** Reserve the chosen ABHA address for a newly created ABHA. */
  setAddress(abhaNumber: string, address: string): Promise<string>;
}

// ── Mock sandbox ─────────────────────────────────────────────

const MOCK_OTP = "123456";
type Txn = { kind: "verify" | "create"; identifierHash: string; expires: number; abhaAddress?: string; abhaNumber?: string };
const txns = new Map<string, Txn>();
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** 14 digits → 91-XXXX-XXXX-XXXX */
export function formatAbha(raw: string) {
  const d = raw.replace(/\D/g, "");
  return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}-${d.slice(10, 14)}`;
}

function abhaFromHash(h: string) {
  const d = BigInt(`0x${h.slice(0, 15)}`).toString().padStart(12, "0").slice(0, 12);
  return `91-${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8, 12)}`;
}

function suggestions(name: string, yob: number | null, h: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z ]/g, "").trim().split(/\s+/);
  const first = base[0] || "patient";
  const last = base.at(-1) && base.length > 1 ? base.at(-1)! : "";
  const n = parseInt(h.slice(0, 4), 16) % 100;
  return Array.from(new Set([`${first}${last}`, `${first}.${last || n}`, `${first}${yob ?? n}`, `${first}_${n}`]))
    .filter((s) => s.length >= 4)
    .map((s) => `${s}@abdm`);
}

class MockAbha implements AbhaAdapter {
  async startVerify(identifier: string) {
    const txnId = randomUUID();
    const id = identifier.trim().toLowerCase();
    const isAddress = id.includes("@");
    txns.set(txnId, {
      kind: "verify",
      identifierHash: sha(id),
      expires: Date.now() + 10 * 60_000,
      abhaAddress: isAddress ? id : undefined,
      abhaNumber: isAddress ? undefined : formatAbha(id),
    });
    return { txnId, sentTo: "ABHA-linked mobile ••••••" + identifier.replace(/\D/g, "").slice(-4).padStart(4, "7") };
  }

  async finishVerify(txnId: string, otp: string): Promise<AbhaProfile> {
    const t = this.take(txnId, "verify", otp);
    return {
      abhaNumber: t.abhaNumber ?? abhaFromHash(t.identifierHash),
      abhaAddress: t.abhaAddress ?? null,
      // The sandbox returns the ABHA-registered profile; the mock returns a generic one the UI compares against the form.
      name: "As per ABHA record",
      gender: "O",
      yearOfBirth: null,
      mobileMasked: "••••••" + t.identifierHash.slice(0, 4).replace(/[a-f]/g, "7"),
    };
  }

  async startCreate(aadhaar: string) {
    const txnId = randomUUID();
    txns.set(txnId, { kind: "create", identifierHash: sha(aadhaar), expires: Date.now() + 10 * 60_000 });
    return { txnId, sentTo: "Aadhaar-linked mobile" };
  }

  async finishCreate(txnId: string, otp: string, demographics: Demographics) {
    const t = this.take(txnId, "create", otp);
    const profile: AbhaProfile = {
      abhaNumber: abhaFromHash(t.identifierHash),
      abhaAddress: null,
      name: demographics.name,
      gender: demographics.sex === "MALE" ? "M" : demographics.sex === "FEMALE" ? "F" : "O",
      yearOfBirth: demographics.yearOfBirth,
      mobileMasked: "••••••" + demographics.mobile.slice(-4),
    };
    return { profile, addressSuggestions: suggestions(demographics.name, demographics.yearOfBirth, t.identifierHash) };
  }

  async setAddress(_abhaNumber: string, address: string) {
    return address.toLowerCase();
  }

  private take(txnId: string, kind: Txn["kind"], otp: string) {
    const t = txns.get(txnId);
    if (!t || t.kind !== kind || t.expires < Date.now()) throw new Error("This OTP session expired. Send a new OTP.");
    if (otp !== MOCK_OTP) throw new Error("Incorrect OTP");
    txns.delete(txnId);
    return t;
  }
}

// Off on a real deployment while it is only simulated: a mock would "verify" any ABHA number.
export const abha: AbhaAdapter = guarded(new MockAbha(), () => integrations().abdm, ABDM_OFF);
export const ABHA_MOCK_OTP = MOCK_OTP;

// ── Link tokens ──────────────────────────────────────────────
// After a successful verify/create, the server hands the client a short-lived signed token.
// Registration only accepts an ABHA that comes with a valid token, so the client can't attach arbitrary numbers.

const secret = () => process.env.SESSION_SECRET!;

export function signAbhaLink(clinicId: string, abhaNumber: string, abhaAddress: string | null) {
  const exp = Math.floor(Date.now() / 1000) + 30 * 60;
  const payload = `${clinicId}|${abhaNumber}|${abhaAddress ?? ""}|${exp}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${exp}.${sig}`;
}

export function verifyAbhaLink(token: string, clinicId: string, abhaNumber: string, abhaAddress: string | null) {
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!exp || exp < Date.now() / 1000 || !sig) return false;
  const expected = createHmac("sha256", secret()).update(`${clinicId}|${abhaNumber}|${abhaAddress ?? ""}|${exp}`).digest("base64url");
  return expected.length === sig.length && timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}
