"use client";

import Link from "next/link";
import { ArrowRight, CheckSquare, FileText, ShieldCheck, Store } from "lucide-react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { buttonVariants } from "@/components/ui/button";

const STEPS = [
  {
    step: "1",
    title: "Profil Usaha & KBLI",
    desc: "Ceritakan usaha Anda dengan bahasa sehari-hari untuk mencocokkan kode KBLI 2025.",
    icon: Store,
  },
  {
    step: "2",
    title: "Checklist Kepatuhan",
    desc: "Lihat daftar izin dan kewajiban hukum lengkap dengan rujukan pasal resmi.",
    icon: CheckSquare,
  },
  {
    step: "3",
    title: "Draft Dokumen Siap Unduh",
    desc: "Buat draf dokumen kepatuhan otomatis dalam format PDF atau paket ZIP.",
    icon: FileText,
  },
];

export default function Home() {
  const { profile, hydrated } = useBusinessProfile();

  return (
    <div className="mx-auto w-full max-w-(--container-3xl) space-y-8 px-4 py-8 sm:py-12">
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-10">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Co-Pilot Kepatuhan Regulasi UMKM
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            Cek Izin &amp; Kewajiban Usaha Anda dalam 3 Langkah
          </h1>
          <p className="max-w-(--container-2xl) text-sm leading-relaxed text-muted-foreground sm:text-base">
            Legalyst membantu pelaku UMKM kuliner dan ritel menemukan kode KBLI 2025 yang tepat,
            menyusun checklist kewajiban hukum berbasis OSS-RBA, dan menyiapkan draf dokumen
            kepatuhan.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <Link
              href="/onboarding"
              className={buttonVariants({
                size: "lg",
                className: "min-h-12 w-full font-bold sm:w-auto",
              })}
            >
              <span>Mulai Profil Usaha</span>
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            {hydrated && profile && (
              <Link
                href="/dashboard"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "min-h-12 w-full font-semibold sm:w-auto",
                })}
              >
                <span>Lanjutkan Checklist ({profile.kbli.code})</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Alur 3 langkah Legalyst">
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-2"
            >
              <div className="flex items-center gap-2 text-primary">
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="text-xs font-bold uppercase tracking-wide">
                  Langkah {item.step}
                </span>
              </div>
              <h2 className="text-sm font-bold text-foreground">{item.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
          );
        })}
      </section>

      <DisclaimerBanner />
    </div>
  );
}
