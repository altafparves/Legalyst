# Legalyst: Usability Testing (#72)

> **Status: script ready, sessions not yet run.** Fill in the results tables after each session. Do not invent results: every row must come from a real session with an MSME owner.

## Goal

Check whether Indonesian F&B and retail MSME owners can, on their own phone and without help, (1) get the right KBLI 2025 code, (2) understand their compliance checklist, and (3) download their draft documents.

## Participants (target: at least 3)

| ID | Business type | Location | Age range | Phone / browser | Used OSS before? | Date |
|---|---|---|---|---|---|---|
| P1 | e.g. warung makan | | | | | |
| P2 | e.g. home snack producer | | | | | |
| P3 | e.g. coffee / beverage stall | | | | | |

Aim for a mix: at least one participant who has never heard of KBLI, and at least one who has tried OSS before.

## Setup

- Live production app on the participant's own phone (viewport 360–390 px). If that's not possible, use a team phone.
- A test account created beforehand, or let the participant register (counts as part of Task 0).
- One moderator (reads the script, does not help) and one note-taker (timer, quotes, errors).
- Ask for consent to take notes and screen-record; no personal data goes into this file. Use participant IDs only.

## Moderator script

**Intro (read aloud):**
"Terima kasih sudah mau membantu. Kami sedang menguji aplikasinya, bukan menguji Bapak/Ibu, jadi tidak ada jawaban yang salah. Silakan berpikir keras (ceritakan apa yang Bapak/Ibu pikirkan) selama mencoba. Saya tidak akan membantu selama tugas berjalan, tapi boleh bertanya setelah selesai."

**Task 1: Profil usaha dan KBLI (`/onboarding`)**
"Ceritakan usaha Bapak/Ibu di aplikasi ini dengan bahasa sehari-hari, lalu pilih kode KBLI yang menurut Bapak/Ibu paling cocok."
- Success: participant confirms a KBLI code that matches their business (note whether they used the AI pick or **Cari manual**).

**Task 2: Checklist kepatuhan (`/dashboard`)**
"Lihat daftar kewajiban usaha Bapak/Ibu. Sebutkan satu izin yang wajib, dan dari peraturan mana kewajiban itu berasal. Lalu tunjukkan mana yang perlu dicek sendiri."
- Success: names one required obligation, finds its regulation citation, and identifies an amber **Perlu Verifikasi Manual** card (if any).

**Task 3: Dokumen (`/documents`)**
"Unduh draf dokumen yang dibutuhkan untuk usaha Bapak/Ibu, lalu buka salah satu PDF-nya."
- Success: at least one PDF is downloaded and opened.

**After each task:** "Dari 1 (sangat sulit) sampai 5 (sangat mudah), seberapa mudah tugas tadi?"

**Closing questions:**
1. Apa yang paling membingungkan?
2. Ada kata atau istilah yang tidak dimengerti?
3. Apakah Bapak/Ibu akan memakai aplikasi ini untuk mengurus izin? Kenapa?
4. Apa yang paling ingin diubah?

## Results

### Task completion and time

| Participant | T1 success | T1 time | T1 ease (1–5) | T2 success | T2 time | T2 ease | T3 success | T3 time | T3 ease |
|---|---|---|---|---|---|---|---|---|---|
| P1 | | | | | | | | | |
| P2 | | | | | | | | | |
| P3 | | | | | | | | | |
| **Summary** | _/3 | avg | avg | _/3 | avg | avg | _/3 | avg | avg |

Success = completed without help. "Partial" = completed after one hint (count as not successful in the summary).

### Observations

| # | Participant | Screen | What happened / quote | Severity (1 cosmetic – 4 blocker) |
|---|---|---|---|---|
| 1 | | | | |

## Findings triage (feeds #80)

| # | Finding | Must-fix / nice-to-have | Fix (PR link) | Status |
|---|---|---|---|---|
| 1 | | | | |

Rule of thumb: anything that stopped a participant from finishing a task, or a misunderstanding of a legal obligation, is **must-fix**.

## Before / after (for the final report and demo)

| Finding | Before | After |
|---|---|---|
| | | |

## Polish already done before testing (#79)

These were fixed from an automated audit, not from participants, so they don't count as findings:

- Clear Indonesian error messages for server cold start, rate limit (429), server errors and no connection, each with a retry button.
- Empty state when no obligations match a KBLI code.
- All tap targets at least 48 px on phone widths (360–390 px); no horizontal scrolling at 360, 390, 768 or 1280 px.
- No WCAG 2 A/AA violations from axe-core on the landing, login, onboarding, dashboard and documents pages.
