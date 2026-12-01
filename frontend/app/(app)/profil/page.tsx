"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import { fetchHealth } from "@/lib/health";
import { clearToken } from "@/lib/token";
import { useCurrentUser } from "@/lib/use-current-user";

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="space-y-xs py-md">
      <dt className="text-label uppercase text-text-secondary">{label}</dt>
      <dd className="break-words text-body-1">{value || "-"}</dd>
    </div>
  );
}

export default function ProfilPage() {
  const router = useRouter();
  const { profile, setProfile } = useBusinessProfile();
  const { email } = useCurrentUser();
  const [server, setServer] = useState<boolean | null>(null);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_API_BASE_URL) fetchHealth().then(setServer);
  }, []);

  return (
    <Screen>
      <TopBar variant="brand" />
      <div className="space-y-sm">
        <h1 className="text-h2">Profil</h1>
        <p className="text-body-1 text-text-secondary">Data usaha dan akun Anda.</p>
      </div>

      <div className="space-y-xl lg:grid lg:grid-cols-2 lg:items-start lg:gap-xl lg:space-y-0">
      <section className="space-y-md lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet">
        <h2 className="text-h3">Usaha Anda</h2>
        <dl className="divide-y divide-border-subtle">
          <Row label="Nama usaha" value={profile?.businessName} />
          <Row label="Kode jenis usaha (KBLI)" value={profile && `${profile.kbli.code} · ${profile.kbli.title}`} />
          <Row label="Skala dan lokasi" value={profile && `Mikro${profile.location ? ` · ${profile.location}` : ""}`} />
        </dl>
        <Link href="/onboarding" className={buttonVariants({ variant: "outline", className: "w-full lg:w-fit lg:px-2xl" })}>
          Ubah profil usaha
        </Link>
      </section>

      <section className="space-y-md lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet">
        <h2 className="text-h3">Akun</h2>
        <dl>
          <Row label="Email" value={email} />
          <Row label="Status server" value={server === null ? null : server ? "Terhubung" : "Tidak terhubung"} />
        </dl>
        <Button
          variant="outline"
          className="w-full lg:w-fit lg:px-2xl"
          onClick={() => {
            clearToken();
            setProfile(null);
            router.push("/login");
          }}
        >
          Keluar
        </Button>
      </section>
      </div>
    </Screen>
  );
}
