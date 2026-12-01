import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "material-symbols/rounded.css";
import "./globals.css";

const heading = Bricolage_Grotesque({ subsets: ["latin"], variable: "--nf-heading" });
const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--nf-body" });

export const metadata: Metadata = {
  title: "Legalyst — Checklist Kepatuhan Usaha",
  description: "Checklist kewajiban dan dokumen kepatuhan usaha Anda.",
};

// viewport-fit=cover makes env(safe-area-inset-*) real on notched phones (bottom nav, Screen padding).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${heading.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
