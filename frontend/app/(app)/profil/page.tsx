"use client";

import { useRouter } from "next/navigation";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { Button } from "@/components/ui/button";
import { clearToken } from "@/lib/token";

// Stub so the new BottomNav tab resolves and logout (removed from the nav) stays reachable. S11 replaces it.
export default function ProfilPage() {
  const router = useRouter();
  const { setProfile } = useBusinessProfile();
  return (
    <div className="mx-auto w-full max-w-xl space-y-lg p-lg">
      <h1 className="text-h2 text-text-brand">Profil</h1>
      <Button
        variant="outline"
        onClick={() => {
          clearToken();
          setProfile(null);
          router.push("/login");
        }}
      >
        Keluar
      </Button>
    </div>
  );
}
