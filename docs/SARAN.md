# Saran & Backlog Perbaikan (Hasil `/ponytail-audit`)

Seluruh item **Must Fix (#1–#6)**, **Should Fix (#7–#9)**, dan **Nice to Have lokal (#10–#11)** sudah selesai.

## Opsional (Butuh Layanan Eksternal)
12. **Upgrade anti-spam form publik ke Cloudflare Turnstile + Supabase Edge Function IP rate-limit** jika nanti muncul spam terarah yang melewati trigger burst cap 30/10 menit (`shortcut:` di [supabase_schema.sql](../supabase_schema.sql#L115)). Membutuhkan akun/key Cloudflare Turnstile dan deploy Edge Function di proyek Supabase.
