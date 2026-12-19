# Konteks Proyek — Administrasi Surat SMK Maritim Nusantara Kupang

## Ringkasan Produk
Aplikasi web internal + form publik untuk:
- **Staf TU (`staff`)**: membuat nomor surat keluar otomatis, mengunduh draf Word (`.docx`), melihat Buku Agenda, menautkan link arsip PDF Google Drive untuk surat yang dibuatnya sendiri, serta melihat & mengarsipkan/memulihkan kotak masuk **Permohonan Guru**.
- **Admin TU (`admin`)**: seluruh hak staf + kelola Master Jenis Surat & template `.docx`, mengaktifkan/menonaktifkan/menghapus profil staf, dan menghapus permanen data **Permohonan Guru**.
- **Guru Umum (tanpa login / `anon`)**: mengisi form publik di `/?form=permohonan`. Pengiriman **tidak** langsung menerbitkan nomor surat.

## Lingkungan & Deploy
- **Repo:** `https://github.com/yogi172-ganteng/nomor-surat-smk-mn.git` (branch `main`).
- **Deploy:** Auto-deploy dari push ke `origin/main` (tidak ada CLI Vercel/Netlify lokal).
- **Git lokal (Windows):** Repo ini di-pin ke akun GitHub `yogi172-ganteng` lewat `.git/config` (`credential.https://github.com.username = yogi172-ganteng`) agar tidak bentrok dengan akun lain di Git Credential Manager.
- **Env wajib di hosting:** `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`. Jika kosong, aplikasi otomatis jatuh ke **Mode Simulasi Lokal** (`localStorage`).

## Gotcha Lapangan (Jangan Terjebak Lagi)
1. **RLS mengunci bacaan sebelum login:** `isSupabaseConnected` bernilai `false` di halaman login karena `fetchAllData()` baru dipanggil setelah login berhasil. Jangan tampilkan status error DB atau modal pengaturan Supabase di halaman login.
2. **Jangan paparkan konfigurasi Supabase di layar publik:** Tombol/modal `Pengaturan Koneksi Supabase` hanya boleh dirender untuk `isAdminUser` setelah login (mengubah URL Supabase di browser publik bisa mencuri kredensial login).
3. **Zona waktu sekolah adalah WITA (UTC+8):** Hindari `new Date().toISOString().slice(0, 10)` untuk tanggal "hari ini" karena meleset ke kemarin pada pukul 00:00–07:59 WITA.
4. **Mode Simulasi Lokal vs Produksi:** Mode simulasi hanya untuk pengembangan/audit UI lokal; trigger SQL, RLS, dan Storage Supabase tetap harus diuji terhadap proyek Supabase asli saat skema berubah.
