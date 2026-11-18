import { requireUser } from "@/lib/auth/session";
import { roleLabel } from "@/lib/rbac";
import { AppShell } from "@/components/shell/app-shell";
import { DictationProvider } from "@/components/dictation/dictation";
import type { DictationMode } from "@/lib/dictation/engine";
import { IntegrationsProvider } from "@/components/integrations";
import { integrations } from "@/lib/integrations";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const dictation = ((user.clinic.settings ?? {}) as { dictation?: DictationMode }).dictation ?? "device";
  return (
    <AppShell user={{ name: user.name, roleLabel: roleLabel[user.role], clinicName: user.clinic.name, isDoctor: user.role === "DOCTOR" }}>
      <IntegrationsProvider value={integrations()}>
        <DictationProvider mode={dictation}>{children}</DictationProvider>
      </IntegrationsProvider>
    </AppShell>
  );
}
