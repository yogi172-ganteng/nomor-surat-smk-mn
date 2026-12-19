# Saran & Backlog Perbaikan (Hasil `/ponytail-audit`)

Semua item **Must Fix (#1–#6)** sudah selesai dan dipindahkan ke *Locked Scope* di [docs/PROGRES.md](PROGRES.md).  
Gunakan nomor di bawah untuk mengeksekusi sisa item bertahap.

## Should Fix
7. **Perluas tes ke `extractVariablesFromDocx` dan aturan semester/nomor urut** di [tests/regression.test.mjs](../tests/regression.test.mjs) (tes regresi dasar #1/#3/Locked Scope sudah terpasang).
8. **Pecah [App.jsx](../src/App.jsx) berdasarkan pekerjaan** (`PublicRequestPage`, `AuthScreen`, tab dashboard) secara bertahap saat menyentuh area terkait agar state antar layar tidak saling bocor.
9. **Hapus dead policy `"Admin hapus surat"`** di [supabase_schema.sql](../supabase_schema.sql#L390-L392) karena `DELETE` tidak di-`GRANT` pada `surat_keluar` dan tidak ada fitur hapus surat.

## Nice to Have
10. **Hapus dependency `file-saver`** ([package.json](../package.json#L15), [docxEngine.js](../src/utils/docxEngine.js#L3-L55)) dan ganti dengan 5 baris `URL.createObjectURL` + `<a download>`.
11. **Hapus re-export tak terpakai & rapikan `localStorage`**: hapus baris 6 di [docxEngine.js](../src/utils/docxEngine.js#L6) dan pakai `saveLocalSurat()` di [App.jsx](../src/App.jsx#L740).
12. **Upgrade anti-spam form publik ke Cloudflare Turnstile / Edge Function IP rate-limit** jika nanti muncul spam terarah yang melewati trigger burst cap 30/10 menit (`shortcut:` di [supabase_schema.sql](../supabase_schema.sql#L115)).
