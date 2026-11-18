"use client";

import { createContext, useContext } from "react";
import type { Integrations } from "@/lib/integrations";

/** Which external integrations are live on this server (from lib/integrations, decided on the server). */
const Ctx = createContext<Integrations>({ whatsapp: true, abdm: true });

export function IntegrationsProvider({ value, children }: { value: Integrations; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useIntegrations = () => useContext(Ctx);
