import { RequireAuth } from "@/components/auth-guard";
import { BottomNav } from "@/components/bottom-nav";
import { BusinessProfileProvider } from "@/components/business-profile-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <BusinessProfileProvider>
      <div className="flex min-h-screen flex-col bg-bg-page">
        <main className="flex-1">
          <RequireAuth>{children}</RequireAuth>
        </main>
        <BottomNav />
      </div>
    </BusinessProfileProvider>
  );
}
