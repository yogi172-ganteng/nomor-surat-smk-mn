# Progres & Log Anti-Circular Debug

## Locked Scope (Terkunci — Jangan Ubah Tanpa Bukti Repro / Tes Merah)

| Scope | Status | Penjaga Otomatis |
| :--- | :--- | :--- |
| Halaman Login bebas `Status DB` & modal konfigurasi Supabase | Terkunci (`474d63d`) | `npm test` (`tests/regression.test.mjs`) |
| Modal pengaturan Supabase hanya untuk `isAdminUser` & reset saat logout | Terkunci (`474d63d`) | `npm test` |
| Filter Agenda `320px` bebas horizontal overflow + `<th>` anti-wrap + tap `>=44px` + favicon | Terkunci (`abf5620`) | `npm test` |
| Normalisasi link `wa.me` (`08...` → `62...`), tanggal lokal WITA (`getLocalTodayDate`), paginasi `surat_keluar`, dan trigger rate-limit `permohonan_surat` | Terkunci (rilis terbaru) | `npm test` |

## Status Terakhir (Production `origin/main`)
- **Rilis terbaru** (2026-12-19) — Tambah workflow CI [.github/workflows/ci.yml](../.github/workflows/ci.yml) (`npm ci`, `npm test`, `npm run build` di push/PR `main`) dan selesaikan seluruh temuan `/ponytail-review` pada [src/utils/letterRules.js](../src/utils/letterRules.js) (guard `staf?.id` di `countSuratByStaf`, guard bulan `1..12` di `formatTanggalIndo`, deduplikasi di `parseTemplateVarsInput`) + perluas tes di [tests/regression.test.mjs](../tests/regression.test.mjs).
- **`3b754a2`** (2026-12-19) — Terapkan Candidate 4 (`/improve-codebase-architecture`): gabungkan seluruh aturan murni surat, agenda, staf, variabel template, dan permohonan publik ke [src/utils/letterRules.js](../src/utils/letterRules.js), hapus `src/utils/docxUtils.js`, perbarui [GLOSSARY.md](../GLOSSARY.md) & [docs/TECH_SPEC.md](TECH_SPEC.md), dan perluas `npm test` ke **10/10 pass**.
- **`5a35dc8`** (2026-12-19) — Terapkan Candidate 3 (`/improve-codebase-architecture`): *Self-Contained Auth Flow Module* di [AuthScreen.jsx](../src/components/AuthScreen.jsx).
- **`768c41b`** (2026-12-19) — Terapkan Candidate 2 (`/improve-codebase-architecture`): *Deep Document & Template Pipeline Module* di [src/utils/documentPipeline.js](../src/utils/documentPipeline.js).
- **`6fa74fb`** (2026-12-19) — Terapkan Candidate 1 (`/improve-codebase-architecture`): *Unified Persistence & Auth Seam* di [src/utils/appAdapter.js](../src/utils/appAdapter.js).
- **`2d7a0bf`** (2026-12-19) — Tambah penjaga `null` pada hasil `computeNomorSurat()`.
- **`fe3adbd`** (2026-12-19) — Perbaikan hasil `/ponytail-review`: tempel-lepas elemen `<a>` pada `triggerDownload()` di `docxEngine.js` dan hapus konstanta mati `ROMAWI` di `localSimulator.js`.
- **`d10f354`** (2026-12-19) — Terapkan Nice to Have (#10–#11): uninstall `file-saver` dan gunakan `saveLocalSurat()`.
- **`a93df7d`** (2026-12-19) — Terapkan Should Fix (#7–#9): pisah `PublicRequestPage.jsx` & `AuthScreen.jsx` dari `App.jsx`, satukan `computeNomorSurat()`, hapus dead policy `"Admin hapus surat"`, dan perluas `npm test` ke 7/7 pass.
- **`a61a141`** (2026-12-19) — Terapkan seluruh Must Fix `/ponytail-audit` (#1–#6), plus `AGENTS.md`, `docs/*`, dan `npm test`.
- **`abf5620`** (2026-12-19) — Perbaikan hasil `/audit-ui` (overflow `320px`, `<th>` `whitespace-nowrap`, target sentuh `>= 44px`, favicon inline SVG).
- **`474d63d`** (2026-12-19) — Hapus footer `Status DB` dan modal config Supabase dari halaman login; kunci modal hanya untuk `isAdminUser`.
- **`55d23cb`** (2026-12-19) — Form publik guru (`/?form=permohonan`), tab admin `Permohonan`, hardening RLS berbasis `role` & `aktif`, split `docxUtils.js`.

## Anti-Circular Debug Log (Pelajaran yang Tidak Boleh Diulang)

| Tanggal | Gejala | Akar Masalah Sebenarnya | Jangan Ulangi |
| :--- | :--- | :--- | :--- |
| 2026-12-19 | Halaman login menampilkan `Status DB: Supabase belum terhubung` + tombol `Atur Koneksi Supabase` meski env Vercel sudah benar. | Setelah RLS diperketat, `fetchAllData()` tidak dipanggil sebelum login sehingga `isSupabaseConnected` tetap `false` di halaman login. | Jangan menyimpulkan env Supabase rusak hanya dari `isSupabaseConnected === false` saat belum login; jangan taruh tombol/modal config DB di halaman login. |
| 2026-12-19 | `git push origin main` gagal HTTP 403 (`denied to lagadethan-sysdev`). | Windows Git Credential Manager menyimpan akun default lain. | Repo ini sudah di-pin ke `yogi172-ganteng` via `credential.https://github.com.username`. Jangan ubah remote URL atau logout akun lain secara global. |
| 2026-12-19 | Tab Agenda overflow `333px > 320px` di mobile kecil. | `<select>` filter jenis memiliki opsi panjang (`MoU - Nota Kesepahaman / Kerja Sama`) tanpa `w-full max-w-full min-w-0`. | Setiap `<select>` di dalam flex container wajib memakai `max-w-full min-w-0`. |
| 2026-12-19 | Audit script `vite` menggantung setelah `AUDIT_SUCCESS` di Windows. | `vite.kill()` pada `cmd.exe` tidak menutup child tree secara otomatis. | Panggil `process.exit(0)` setelah menutup browser pada skrip audit lokal. |

## Terbuka / Berikutnya
- Lihat sisa item *Should Fix* & *Nice to Have* di [docs/SARAN.md](SARAN.md).
- **Catatan deploy SQL:** Jalankan ulang [supabase_schema.sql](../supabase_schema.sql) di Supabase SQL Editor agar trigger `trg_before_insert_permohonan_rate_limit` aktif di database produksi.
