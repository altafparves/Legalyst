# Legalyst: 5-Minute Capstone Demo Script

A repeatable live demo of the full user journey (Screen 1 → 2 → 3) with three pre-tested MSME personas. The personas come from the five end-to-end scenarios in `backend/tests/test_e2e_msme_scenarios.py` (#74), so the expected KBLI codes are covered by automated tests.

## Before the demo (T-15 minutes)

1. **Wake the backend.** Render's free tier sleeps after inactivity and the first request can take up to a minute. Open `/health` and `/health/db` on the API until both return `{"status": "ok"}`.
2. **Log in once** on the production frontend with the demo account, then log out. This confirms auth and the database are up.
3. **Phone view.** Open the frontend in Chrome DevTools at 390 × 844 (iPhone 12/13/14), or mirror a real phone.
4. **Clear state.** Open a fresh incognito window so no old business profile or checklist progress is stored.
5. **Have the backups ready** (see "If something breaks").

## Personas

| # | Persona | Description to type (copy exactly) | Expected KBLI 2025 |
|---|---|---|---|
| A (main) | Bu Sari, home snack producer | `Memproduksi keripik pisang dan singkong kemasan dari dapur rumah untuk dijual ke toko oleh-oleh.` | **10794** Industri Kerupuk, Keripik, Peyek, dan Sejenisnya |
| B | Pak Hendra, Padang restaurant | `Membuka rumah makan nasi padang dengan 20 kursi makan dan layanan pesan antar.` | **56101** Aktivitas Penyediaan Makanan di Bangunan Tetap |
| C | Mbak Wulan, neighbourhood grocery | `Warung kelontong rumahan menjual sembako, beras, minyak goreng, dan minuman kemasan eceran.` | **47112** Perdagangan Eceran Berbagai Macam Barang yang Utamanya Makanan, Minuman, atau Tembakau Selain dengan Sistem Swalayan |

Persona A is the full walkthrough. B and C are 30-second "it works for other businesses too" runs of Screen 1 → 2 only.

## Script (≈ 5 minutes)

| Time | Screen | Say | Do |
|---|---|---|---|
| 0:00–0:30 | Landing `/` | "UMKM owners have to deal with OSS-RBA, P-IRT, Halal and tax rules from different agencies. Legalyst turns a plain description into a checklist with citations and ready-to-sign drafts." | Show landing page, tap **Mulai Profil Usaha**. |
| 0:30–0:50 | `/login` | "Each owner has an account so their profile and progress are saved." | Log in with the demo account. |
| 0:50–1:50 | Screen 1 `/onboarding` | "Bu Sari doesn't know what KBLI is. She just describes her business in everyday Indonesian." | Paste persona A. Tap **Analisis Kode KBLI Saya**. Point at the Top-3 cards, confidence %, and risk tier. Mention 100% Top-3 accuracy on our 20-case benchmark. |
| 1:50–2:10 | Screen 1 | "If the AI is wrong, she can override it." | Open **Cari manual**, type `keripik`, close it. Confirm 10794 and tap **Gunakan KBLI Ini & Susun Checklist**. |
| 2:10–3:20 | Screen 2 `/dashboard` | "Every obligation is traced to the exact article of the regulation. Amber cards are ones she must verify herself, because they depend on her risk tier." | Scroll the checklist. Tap a citation badge and **Lihat regulasi**. Tick NIB as done to show progress is saved. |
| 3:20–4:20 | Screen 3 `/documents` | "Legalyst fills in the drafts she needs for OSS, P-IRT and Halal self-declare." | Tap **Generate Dokumen Kepatuhan Saya**. Download one PDF and open it. Then tap **Unduh Semua Dokumen (.ZIP)**. |
| 4:20–4:50 | Personas B and C | "Same flow for a restaurant and a grocery." | Tap **Ubah** on the profile card, paste persona B, confirm, show the checklist. Repeat with C if time allows. |
| 4:50–5:00 | Close | "Legalyst is guidance, not legal advice. Final filing still happens on the official portals." | Point at the disclaimer banner. |

## If something breaks

| Problem | What you see | Recovery |
|---|---|---|
| Backend cold start | "Server sedang dinyalakan ulang…" | Wait 30–60 s and tap **Coba Lagi**. Keep talking about the problem statement meanwhile. |
| AI rate limit (429) | "Terlalu banyak permintaan…" | Wait one minute, or pick the KBLI with **Cari manual** (works without the AI). |
| Backend fully down | Errors on every screen | Switch to the backup recording. As a last resort, run the frontend locally with no `NEXT_PUBLIC_API_BASE_URL`; it falls back to the bundled KBLI 2025 catalogue and OSS-RBA corpus. |
| Session expired | Redirected to `/login` with a notice | Log in again; the saved profile is reloaded from the API. |

## Backup recording

Record the full persona A run at 390 px once the release is frozen (#81) and keep the file on the presenter's laptop and in the team drive.
