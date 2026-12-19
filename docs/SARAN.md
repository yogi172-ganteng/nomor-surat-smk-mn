# Saran & Backlog Perbaikan (Hasil `/ponytail-audit`)

Semua item **Must Fix (#1–#6)** dan **Should Fix (#7–#9)** sudah selesai. Sisa item opsional (*Nice to Have*):

## Nice to Have
10. **Hapus entri `file-saver` dari `package.json` & `package-lock.json`** via `npm uninstall file-saver` (pemakaiannya di [docxEngine.js](../src/utils/docxEngine.js) sudah diganti helper download bawaan browser).
11. **Pakai `saveLocalSurat()`** di [App.jsx](../src/App.jsx) menggantikan `localStorage.setItem('smk_mn_surat_keluar', ...)` mentah.
12. **Upgrade anti-spam form publik ke Cloudflare Turnstile / Edge Function IP rate-limit** jika nanti muncul spam terarah yang melewati trigger burst cap 30/10 menit (`shortcut:` di [supabase_schema.sql](../supabase_schema.sql#L115)).
