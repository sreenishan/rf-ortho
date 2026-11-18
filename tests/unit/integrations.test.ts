import { describe, expect, it } from "vitest";
import { guarded, integrations, IntegrationOffError, isDeployed } from "@/lib/integrations";

describe("integration switches", () => {
  it("allows simulated integrations on localhost", () => {
    expect(integrations({ APP_URL: "http://localhost:3000" })).toEqual({ whatsapp: true, abdm: true });
  });

  it("turns simulated WhatsApp and ABDM off on a real deployment", () => {
    expect(integrations({ APP_URL: "https://ortho.clinic.in" })).toEqual({ whatsapp: false, abdm: false });
  });

  it("keeps real providers on, and mocks only when explicitly allowed (staging demo)", () => {
    expect(integrations({ APP_URL: "https://x.in", WHATSAPP_PROVIDER: "meta" }).whatsapp).toBe(true);
    expect(integrations({ APP_URL: "https://x.in", ALLOW_MOCK_ABDM: "yes" }).abdm).toBe(true);
    expect(integrations({ APP_URL: "https://x.in", ALLOW_MOCK_WHATSAPP: "no" }).whatsapp).toBe(false);
  });

  it("recognises local hosts", () => {
    expect(isDeployed({ APP_URL: "http://127.0.0.1:3000" })).toBe(false);
    expect(isDeployed({ APP_URL: "http://app.localhost" })).toBe(false);
    expect(isDeployed({ APP_URL: "https://staging.rfortho.in" })).toBe(true);
  });
});

describe("guarded adapters", () => {
  const impl = { n: 0, async send() { this.n++; return "sent"; } };
  it("passes calls through while on, refuses while off, without calling the adapter", async () => {
    let on = true;
    const g = guarded(impl, () => on, "WhatsApp isn’t connected yet.");
    expect(await g.send()).toBe("sent");
    on = false;
    expect(() => g.send()).toThrow(IntegrationOffError);
    expect(impl.n).toBe(1);
  });
});
