import { RequireAuth } from "@/components/auth-guard";
import { AppShell } from "@/components/app-shell";
import { BusinessProfileProvider } from "@/components/business-profile-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <BusinessProfileProvider>
      <AppShell>
        <RequireAuth>{children}</RequireAuth>
      </AppShell>
    </BusinessProfileProvider>
  );
}
