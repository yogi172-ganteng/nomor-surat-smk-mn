# Glossary — Administrasi Surat SMK Maritim Nusantara

- **Surat Keluar**: Rekor surat resmi bernomor urut (`NNN/KODE/SMK.MN/SEM/ROMAWI/TAHUN`) yang diterbitkan staf TU dan tercatat di Buku Agenda.
- **Jenis Surat**: Master kategori surat (mis. `SPm`, `ST`, `SK`, `MoU`) beserta daftar variabel placeholder dan path **Template .docx**-nya.
- **Permohonan Surat**: Permintaan pembuatan surat yang dikirim guru umum melalui form publik (`/?form=permohonan`) tanpa login; tidak langsung menerbitkan nomor surat.
- **Profil Staf**: Rekor identitas, jabatan, status `aktif`, dan peran (`admin` / `staff`) yang terhubung ke akun autentikasi.
- **Template .docx**: File Microsoft Word berisi placeholder `{variabel}` di bucket private `surat` yang dirender menjadi draf surat siap unduh.
- **App Adapter**: *Module* tunggal di balik *persistence & auth seam* ([src/utils/appAdapter.js](src/utils/appAdapter.js)) dengan dua *adapter* nyata: **Supabase Adapter** (produksi) dan **Local Simulation Adapter** (`localStorage` / in-memory).
- **Document Pipeline**: *Module* dalam ([src/utils/documentPipeline.js](src/utils/documentPipeline.js)) yang mengorkestrasi fallback template 3-tier, perakitan payload, sanitasi nama file, upload template, dan lazy-render `.docx` di balik *template storage adapter seam*.
- **Letter Rules**: *Module* in-process murni ([src/utils/letterRules.js](src/utils/letterRules.js)) berisi aturan penomoran/semester, resolusi pembuat, filter agenda, hitungan staf, parsing variabel, dan normalisasi permohonan publik.
