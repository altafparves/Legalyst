# Demo Personas

Fictional users for demos and end-to-end testing. All names, businesses and contact details are invented.
Seed data: [`data/demo/personas.json`](../../data/demo/personas.json). Test results: [`docs/testing/e2e-report.md`](../testing/e2e-report.md).

| # | Persona | Business | Location | KBLI | Role in testing |
|---|---|---|---|---|---|
| 1 | **Uda Rafli**, 22 | Rumah Makan Padang *Nasi Kapau Uda Rafli* | Depok | 56101 | Hero demo + full manual E2E run |
| 2 | **Pak Anton Setiawan**, 55 | *Pecel Lele Cak Anton* (tent stall) | Surabaya | 56102 | Edge case: no premises, vague description |
| 3 | **Sadewa**, 48 | *Sadewa Cookies & Bakery* | Bandung | 10710 (+ 47111) | Packaged food + retail, ambiguous KBLI |

## 1. Uda Rafli (hero, E2E account)

- **Age / city:** 22, Depok. Young first-time owner who took over a family recipe business.
- **Business:** Padang restaurant in a rented ruko. Dine-in plus takeaway, sells via GoFood and GrabFood. 4 staff, about Rp 25 juta/month revenue (mikro).
- **Pain point:** Has never registered the business formally and has heard of NIB, halal and SLHS but does not know the order or what applies to him.
- **Goal in the app:** Find out which permits he needs and get draft documents.
- **Input (Bahasa Indonesia, casual):** "Saya buka rumah makan masakan Padang di ruko sewaan di Depok, pelanggan bisa makan di tempat atau bungkus. Juga jual lewat GoFood dan GrabFood. Karyawan 4 orang."
- **Expected:** KBLI 56101, scale mikro, risk tier menengah rendah, checklist with NIB and sertifikat standar items.
- **Account:** `rafli.demo@example.com` / see `data/demo/personas.json`.

## 2. Pak Anton Setiawan (edge case)

- **Age / city:** 55, Surabaya. Sells pecel lele every night, sets up and dismantles a tent.
- **Business:** Street stall, works alone, cash only, no fixed address.
- **Pain point:** Low digital literacy, short and informal descriptions, unsure if he even needs a permit.
- **Input:** "Tiap malam saya jualan pecel lele di pinggir jalan pakai tenda yang dipasang bongkar tiap hari."
- **Expected:** KBLI 56102, mikro. Stresses the matcher and the handling of a missing address or premises.
- **Account:** `anton.demo@example.com`

## 3. Sadewa (Sadewa Cookies & Bakery)

- **Age / city:** 48, Bandung. Runs a home bakery that grew into a small shop.
- **Business:** Packaged cookies and kue kering sold online and in a small corner store. 2 part-time helpers, kecil scale.
- **Pain point:** Packaged food needs more than NIB (PIRT, halal), and the business could match two KBLI codes (bakery manufacturing 10710 vs retail 47111).
- **Input:** "Saya produksi kue kering dan roti di rumah, dikemas lalu dijual online dan di toko kecil depan rumah. Dibantu 2 orang."
- **Expected:** Matcher returns 10710, possibly 47111 as an alternative. Tests the ambiguity path.
- **Account:** `sadewa.demo@example.com`
