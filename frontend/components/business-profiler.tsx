"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { KbliCandidateRow } from "@/components/kbli-candidate";
import { KbliManualSearch } from "@/components/kbli-manual-search";
import { LoadingSteps } from "@/components/loading-steps";
import { useBusinessProfile } from "@/components/business-profile-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tab } from "@/components/ui/tab";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { profileToApiBody, type BusinessProfile } from "@/lib/business-profile";
import { matchErrorMessage, matchKbli, type KbliCandidate } from "@/lib/profiler";
import { getToken } from "@/lib/token";

const MIN_WORDS = 10;
const MAX_LEN = 255;
const LOW_MATCH = 0.5;

export type OnboardingStep = "describe" | "searching" | "pick" | "manual";

const EXAMPLES = ["Keripik rumahan", "Kedai kopi", "Katering", "Toko kelontong"];

const EXAMPLE_TEXT: Record<string, string> = {
  "Keripik rumahan":
    "Saya memproduksi keripik pisang aneka rasa dari dapur rumah dan menjualnya ke warung sekitar serta toko oleh-oleh. Ada 2 pekerja.",
  "Kedai kopi":
    "Saya punya kedai kopi kecil yang menjual kopi seduh dan minuman dingin langsung ke pelanggan, dengan 2 karyawan.",
  Katering:
    "Saya menjual katering nasi boks rumahan untuk acara kantor dan arisan, dimasak sendiri di dapur rumah.",
  "Toko kelontong":
    "Saya membuka warung kelontong yang menjual sembako dan makanan ringan kemasan kepada warga sekitar.",
};

const SEARCH_STEPS = [
  "Membaca cerita usaha Anda",
  "Mencocokkan dengan KBLI 2025",
  "Menyusun pilihan terbaik",
];

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

type Errors = Partial<Record<"businessName" | "location" | "description", string>>;

export function BusinessProfiler() {
  const router = useRouter();
  const { profile, setProfile } = useBusinessProfile();

  const [step, setStep] = useState<OnboardingStep>("describe");
  const [businessName, setBusinessName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<KbliCandidate[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [lowMatch, setLowMatch] = useState(false);
  const [keywordMode, setKeywordMode] = useState(false);
  const [searchStep, setSearchStep] = useState(0);

  // Prefill once from an existing profile ("Ubah profil usaha"); it may hydrate after mount.
  const [prefilled, setPrefilled] = useState(false);
  if (!prefilled && profile) {
    setPrefilled(true);
    setBusinessName(profile.businessName ?? "");
    setLocation(profile.location ?? "");
    setDescription(profile.description);
  }

  useEffect(() => {
    if (step !== "searching") return;
    const t = setInterval(() => setSearchStep((s) => Math.min(s + 1, SEARCH_STEPS.length - 1)), 600);
    return () => clearInterval(t);
  }, [step]);

  const wordCount = countWords(description);

  function validate(): Errors {
    const e: Errors = {};
    const name = businessName.trim();
    const place = location.trim();
    if (!name) e.businessName = "Nama usaha wajib diisi.";
    else if (name.length > MAX_LEN) e.businessName = `Nama usaha maksimal ${MAX_LEN} karakter.`;
    if (!place) e.location = "Lokasi usaha wajib diisi.";
    else if (place.length > MAX_LEN) e.location = `Lokasi usaha maksimal ${MAX_LEN} karakter.`;
    if (wordCount < MIN_WORDS) e.description = `Cerita usaha minimal ${MIN_WORDS} kata.`;
    return e;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitError(null);
    setSearchStep(0);
    setStep("searching");
    try {
      const result = await matchKbli(description.trim());
      setCandidates(result.candidates);
      const top = result.candidates[0];
      const low = !top || top.confidence < LOW_MATCH;
      setLowMatch(low);
      setKeywordMode(result.mode === "keyword");
      setSelected(top?.code ?? null);
      setStep(low ? "manual" : "pick");
    } catch (error) {
      setSubmitError(matchErrorMessage(error));
      setStep("describe");
    }
  }

  function finish(chosen: KbliCandidate, isManual: boolean) {
    const next: BusinessProfile = {
      description: description.trim(),
      kbli: { code: chosen.code, title: chosen.title },
      businessName: businessName.trim(),
      location: location.trim(),
      scale: "mikro",
    };
    setProfile(next);
    if (process.env.NEXT_PUBLIC_API_BASE_URL && getToken()) {
      void apiFetch("/api/v1/business-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileToApiBody(next, isManual)),
      }).catch(() => {
        // Best-effort sync; sessionStorage already holds the confirmed profile.
      });
    }
    router.push("/dashboard");
  }

  if (step === "searching") {
    return (
      <section className="space-y-xl" aria-busy="true">
        <h2 className="text-h2 text-text-brand">Kami sedang mencari</h2>
        <div className="space-y-xs rounded-md bg-bg-sunken p-lg">
          <p className="text-label uppercase text-text-secondary">Cerita Anda</p>
          <p className="line-clamp-4 text-body-1">{description}</p>
        </div>
        <LoadingSteps steps={SEARCH_STEPS} active={searchStep} />
        <Button variant="outline" className="w-full" onClick={() => setStep("describe")}>
          Ubah cerita
        </Button>
      </section>
    );
  }

  if (step === "pick") {
    return (
      <section className="space-y-xl">
        <div className="space-y-sm">
          <h2 className="text-h2 text-text-brand">Pilih jenis usaha Anda</h2>
          <p className="text-body-1 text-text-secondary">
            Berikut kode jenis usaha (KBLI) yang paling dekat dengan cerita Anda. Pilih yang paling sesuai.
          </p>
        </div>
        <div role="radiogroup" aria-label="Kandidat kode KBLI" className="space-y-md lg:grid lg:grid-cols-3 lg:gap-lg lg:space-y-0">
          {candidates.map((c) => (
            <KbliCandidateRow key={c.code} candidate={c} selected={selected === c.code} onSelect={() => setSelected(c.code)} />
          ))}
        </div>
        <div className="space-y-md lg:flex lg:flex-row-reverse lg:justify-end lg:gap-md lg:space-y-0">
          <Button
            className="w-full lg:w-fit lg:px-2xl"
            disabled={!selected}
            onClick={() => {
              const chosen = candidates.find((c) => c.code === selected);
              if (chosen) finish(chosen, false);
            }}
          >
            Lanjut ke checklist
          </Button>
          <Button variant="outline" className="w-full lg:w-fit lg:px-2xl" onClick={() => setStep("manual")}>
            Pilih sendiri
          </Button>
        </div>
      </section>
    );
  }

  if (step === "manual") {
    return (
      <section className="space-y-xl">
        <div className="space-y-sm">
          {lowMatch && <Chip tone="caution" icon="help">Kecocokan rendah</Chip>}
          <h2 className="text-h2 text-text-brand">{lowMatch ? "Kami kurang yakin" : "Pilih sendiri"}</h2>
          <p className="text-body-1 text-text-secondary">
            {lowMatch
              ? "Cerita Anda belum cocok dengan satu jenis usaha. Cari sendiri kode jenis usaha (KBLI) yang paling dekat, atau ubah cerita Anda."
              : "Cari kode jenis usaha (KBLI) yang paling dekat dengan usaha Anda."}
          </p>
          {keywordMode && (
            <p className="text-body-2 text-text-secondary">
              Pencocokan otomatis sedang tidak tersedia, jadi saran hanya berdasarkan kata kunci. Silakan cari sendiri kodenya.
            </p>
          )}
        </div>
        <Button variant="outline" className="w-full" onClick={() => setStep("describe")}>
          Ubah cerita
        </Button>
        <KbliManualSearch onSelect={(c) => finish(c, true)} />
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-xl lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-2xl">
      <div className="space-y-sm lg:col-span-2">
        <p className="text-label uppercase text-text-secondary">Langkah 1 dari 2</p>
        <h2 className="text-h1 text-text-brand">Ceritakan usaha Anda</h2>
        <p className="text-body-1 text-text-secondary">
          Tulis produk atau jasa Anda dengan bahasa sehari-hari. Kami carikan kode jenis usaha (KBLI) yang cocok.
        </p>
      </div>

      <Field label="Nama usaha" htmlFor="businessName" helper="Nama yang tertulis di dokumen Anda." error={errors.businessName}>
        <Input
          id="businessName"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          placeholder="Contoh: Dapur Sambal Mak Nyuss"
          aria-invalid={errors.businessName ? true : undefined}
        />
      </Field>

      <Field label="Lokasi usaha" htmlFor="location" helper="Kota atau kabupaten tempat usaha berjalan." error={errors.location}>
        <Input
          id="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Contoh: Sleman, DI Yogyakarta"
          aria-invalid={errors.location ? true : undefined}
        />
      </Field>

      <Field label="Cerita usaha" htmlFor="description" error={errors.description}>
        <Textarea
          id="description"
          rows={5}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setActiveChip(null);
          }}
          hint={`${wordCount} dari minimal ${MIN_WORDS} kata`}
          placeholder="Contoh: Saya jualan katering nasi boks rumahan untuk acara kantor dan arisan..."
          aria-invalid={errors.description ? true : undefined}
        />
      </Field>

      {submitError && (
        <p role="alert" className="text-body-2 text-text-danger">
          {submitError}
        </p>
      )}

      <Button type="submit" className="order-1 w-full lg:order-none lg:w-fit lg:px-2xl">
        Cari jenis usaha
      </Button>

      <div data-aside className="space-y-sm lg:col-start-2 lg:row-span-5 lg:row-start-2 lg:self-start lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet">
        <p className="text-body-2 text-text-secondary">Contoh cepat</p>
        <div className="flex flex-wrap gap-sm">
          {EXAMPLES.map((chip) => (
            <Tab
              key={chip}
              selected={activeChip === chip}
              onClick={() => {
                setDescription(EXAMPLE_TEXT[chip]);
                setActiveChip(chip);
                setErrors((prev) => ({ ...prev, description: undefined }));
              }}
            >
              {chip}
            </Tab>
          ))}
        </div>
      </div>
    </form>
  );
}
