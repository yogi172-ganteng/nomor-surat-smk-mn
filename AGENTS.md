# AGENTS.md — Nomor Surat SMK Maritim Nusantara

Ikuti pointer di bawah sesuai tugas. Jangan menduplikasi isi dokumen ini ke tempat lain.

## Context Pointers

- **Kosakata domain & istilah module** → baca [GLOSSARY.md](GLOSSARY.md) sebelum menamai module atau seam baru.
- **Konteks produk, role, deploy, & gotcha lapangan** → baca [docs/KONTEKS.md](docs/KONTEKS.md) sebelum mengubah alur auth, env, atau deploy.
- **Kontrak data, RLS, format nomor surat, & matriks edge-case** → baca [docs/TECH_SPEC.md](docs/TECH_SPEC.md) sebelum mengubah SQL, penomoran, template `.docx`, atau form.
- **Riwayat commit, bug yang pernah terjadi, & log anti-circular debug** → baca [docs/PROGRES.md](docs/PROGRES.md) sebelum mulai debugging atau refactor, dan perbarui setelah perubahan selesai.
- **Backlog perbaikan prioritas (Must / Should / Nice to have)** → baca [docs/SARAN.md](docs/SARAN.md) saat memilih tugas perbaikan atau audit.

## Aturan Kerja (Anti-Circular & Anti-Happy-Path)

1. **Baca sebelum ubah.** Periksa `docs/PROGRES.md` (*Locked Scope* & *Anti-Circular Debug Log*) agar tidak membuka ulang scope yang sudah terkunci atau mengulang pendekatan gagal.
2. **Hormati Locked Scope.** Jangan mengubah area yang tercatat di *Locked Scope* kecuali ada bukti repro gagal atau tes merah.
3. **Hentikan loop di percobaan ke-2.** Jika perbaikan gagal 2 kali dengan gejala sama, berhenti mengedit, catat hipotesis gagal di `docs/PROGRES.md`, lalu cek ulang akar masalah di kode/DB.
4. **Wajib jalankan guard & uji non-happy-path.** Jalankan `npm test` dan `npm run build`, serta verifikasi minimal 1 jalur gagal/tepi (mis. user `anon`, staf non-admin, format `08...`, viewport `320px`, atau error RLS/jaringan) selain happy path.
5. **Lapor jujur.** Akhiri setiap tugas dengan: apa yang sudah diverifikasi, apa yang **belum** diuji (mis. DB produksi), dan risiko tersisa.
6. **Jaga tetap ramping.** Pilih diff terkecil yang tuntas; jangan menambah abstraksi, file, atau dependency baru tanpa alasan nyata.
