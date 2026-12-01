"use client";

import { useState, type ComponentProps, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field as FormField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { TopBar } from "@/components/top-bar";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { authErrorMessage, submitAuth, type AuthMode } from "@/lib/auth";

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = "email" | "password" | "confirmPassword";
type FieldErrors = Partial<Record<Field, string>>;

const copy = {
  login: {
    title: "Urus izin usaha, tanpa pusing.",
    subtitle: "Masuk untuk melanjutkan checklist usaha Anda.",
    submit: "Masuk",
    pending: "Memproses...",
    switchPrompt: "Belum punya akun?",
    switchLabel: "Daftar",
    switchHref: "/register",
  },
  register: {
    title: "Buat akun Anda",
    subtitle: "Mulai petakan izin dan kewajiban usaha Anda.",
    submit: "Daftar",
    pending: "Memproses...",
    switchPrompt: "Sudah punya akun?",
    switchLabel: "Masuk",
    switchHref: "/login",
  },
} satisfies Record<AuthMode, Record<string, string>>;

function validate(
  mode: AuthMode,
  values: Record<Field, string>,
): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.email.trim()) {
    errors.email = "Email wajib diisi.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Format email tidak valid.";
  }

  if (!values.password) {
    errors.password = "Kata sandi wajib diisi.";
  } else if (
    mode === "register" &&
    values.password.length < MIN_PASSWORD_LENGTH
  ) {
    errors.password = `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  }

  if (mode === "register") {
    if (!values.confirmPassword) {
      errors.confirmPassword = "Ulangi kata sandi Anda.";
    } else if (values.confirmPassword !== values.password) {
      errors.confirmPassword = "Kata sandi tidak cocok.";
    }
  }

  return errors;
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const text = copy[mode];
  const [values, setValues] = useState<Record<Field, string>>({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionExpired = mode === "login" && searchParams.get("expired") === "1";

  function update(field: Field, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const nextErrors = validate(mode, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    setServerError(null);
    try {
      await submitAuth(mode, {
        email: values.email.trim(),
        password: values.password,
      });
      router.push("/");
    } catch (error) {
      setServerError(authErrorMessage(mode, error));
      setPending(false);
    }
  }

  function field(name: Field, label: string, props: ComponentProps<typeof Input>, helper?: string) {
    const error = errors[name];
    return (
      <FormField label={label} htmlFor={name} error={error} helper={helper}>
        <Input
          id={name}
          name={name}
          value={values[name]}
          onChange={(event) => update(name, event.target.value)}
          aria-invalid={error ? true : undefined}
          disabled={pending}
          {...props}
        />
      </FormField>
    );
  }

  return (
    <>
      {mode === "login" ? <TopBar variant="brand" /> : <TopBar variant="back" title="Daftar" />}
      <section className="space-y-xl">
        <div className="space-y-sm">
          <h1 className="text-h1 text-text-brand">{text.title}</h1>
          <p className="text-body-1 text-text-secondary">{text.subtitle}</p>
        </div>

        {sessionExpired && (
          <p role="status" className="flex items-start gap-sm rounded-md bg-bg-sunken p-md text-body-2-semibold text-text-primary">
            <Icon name="schedule" className="text-[20px]" />
            Sesi Anda telah berakhir. Silakan masuk kembali.
          </p>
        )}
        {serverError && (
          <p role="alert" className="flex items-start gap-sm rounded-md bg-bg-danger p-md text-body-2-semibold text-text-on-danger">
            <Icon name="error" className="text-[20px]" />
            {serverError}
          </p>
        )}

        <form className="space-y-xl" onSubmit={handleSubmit} noValidate>
          {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "nama@usaha.com" })}
          {field(
            "password",
            "Kata sandi",
            { type: "password", autoComplete: mode === "login" ? "current-password" : "new-password" },
            mode === "register" ? "Gunakan huruf dan angka agar lebih aman." : undefined,
          )}
          {mode === "register" &&
            field("confirmPassword", "Ulangi kata sandi", { type: "password", autoComplete: "new-password" })}

          <Button type="submit" className="w-full" loading={pending}>
            {pending ? text.pending : text.submit}
          </Button>
        </form>

        <p className="text-center text-body-2 text-text-secondary">
          {text.switchPrompt}{" "}
          <Link href={text.switchHref} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm text-body-2-semibold text-text-brand underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent">
            {text.switchLabel}
          </Link>
        </p>
        {mode === "register" && <DisclaimerBanner />}
      </section>
    </>
  );
}
