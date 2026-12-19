# Tech Spec & Matriks Anti-Regresi

## 1. Stack & File Utama
- Frontend: React 18, Vite 6, Tailwind CSS v4, `lucide-react`, `@supabase/supabase-js`.
- Word generator (lazy-loaded): [documentPipeline.js](../src/utils/documentPipeline.js) → [docxEngine.js](../src/utils/docxEngine.js) (`pizzip`, `docxtemplater`) + aturan murni [letterRules.js](../src/utils/letterRules.js).
- Persistence & Auth seam: [appAdapter.js](../src/utils/appAdapter.js) (Supabase Adapter + Local Simulation Adapter).
- Entry UI: [App.jsx](../src/App.jsx) (rute publik memakai query string `/?form=permohonan`, bukan path route).
- Database & RLS: [supabase_schema.sql](../supabase_schema.sql).

## 2. Invarian Bisnis (Tidak Boleh Berubah Tanpa Permintaan Eksplisit)
- **Format nomor surat:** `NNN/KODE/SMK.MN/SEM/ROMAWI/TAHUN`
  - `NNN`: minimal 3 digit (`001`–`999`, otomatis 4 digit jika `>= 1000`), reset per tahun, dikunci lewat `pg_advisory_xact_lock` di trigger `generate_nomor_surat_otomatis()`.
  - `SEM`: `I` jika bulan `>= 7` (Jul–Des), `II` jika bulan `1–6` (Jan–Jun).
  - `ROMAWI`: `I` s.d. `XII`.
- **Variabel `.docx` standar (reserved):** `nomor_surat`, `tanggal_surat`, `tanggal_indo`, `perihal`, `tujuan`, `kode_jenis`, `semester`, `bulan_romawi`, `tahun`.
- **Form publik (`permohonan_surat`):** hanya menerima `INSERT`; tidak boleh membaca daftar permohonan atau menerbitkan nomor surat.

## 3. Batas Keamanan & RLS (`supabase_schema.sql`)

| Tabel / Bucket | `anon` (Publik) | `staff` (Aktif) | `admin` (Aktif) |
| :--- | :--- | :--- | :--- |
| `jenis_surat` | Tidak ada akses | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `surat_keluar` | Tidak ada akses | `SELECT`, `INSERT` (milik sendiri & kode aktif), `UPDATE file_arsip_path` (milik sendiri) | Sama + `UPDATE file_arsip_path` semua surat |
| `profil_staf` | Tidak ada akses | `SELECT` profil sendiri | `SELECT, UPDATE, DELETE` semua staf |
| `permohonan_surat` | `INSERT` saja | `INSERT, SELECT, UPDATE (diarsipkan_at)` | `INSERT, SELECT, UPDATE (diarsipkan_at), DELETE` |
| Bucket `surat` (private) | Tidak ada akses | `SELECT` (unduh template) | `SELECT, INSERT, UPDATE, DELETE` |

## 4. Matriks Verifikasi Anti-Happy-Path (Wajib Cek Sebelum Selesai)
Setiap perubahan yang menyentuh area di bawah **wajib** dicek pada jalur tepi/gagal berikut, bukan hanya skenario lancar:

- **Auth & Halaman Login**
  - [ ] Pengunjung belum login tidak melihat tombol/modal konfigurasi Supabase.
  - [ ] User dengan `profil_staf.aktif = false` langsung ditolak & di-sign-out.
  - [ ] Logout mereset modal/state sensitif (`showConfigModal`, `currentUser`).
- **Role & Permission**
  - [ ] Staf biasa (`role = 'staff'`) bisa melihat & mengarsipkan `Permohonan`, tetapi tidak bisa menghapus permohonan permanen, serta tidak bisa membuka tab `Jenis Surat`, `Staf`, maupun modal pengaturan Supabase.
  - [ ] Staf biasa tidak bisa mengedit link arsip surat milik staf lain.
- **Form Publik (`/?form=permohonan`)**
  - [ ] Memilih `Lainnya` mewajibkan input `jenis_surat_lainnya`; memilih jenis lain mengirim `jenis_surat_lainnya: null`.
  - [ ] Nomor WhatsApp format lokal (`08...`) & internasional (`+62...`) valid di form dan valid saat dibuka dari tab admin.
  - [ ] Tanggal minimum memakai waktu lokal WITA (bukan UTC).
- **UI Multi-Viewport**
  - [ ] Tidak ada horizontal overflow (`scrollWidth <= innerWidth`) di `320px` (terutama dropdown filter panjang di Tab Agenda).
  - [ ] Semua `<th>` tabel memakai `whitespace-nowrap` di dalam `overflow-x-auto`.
  - [ ] Target sentuh tombol & tab navigasi `>= 44×44px` (`min-h-11`) pada mobile/tablet, dan `0` console error.
- **Skala & Storage**
  - [ ] Gagal upload `.docx` tidak merusak cache template lokal; upload sukses membersihkan file lama.
  - [ ] Cek dampak batas 1.000 baris PostgREST saat mengubah query `surat_keluar`.
