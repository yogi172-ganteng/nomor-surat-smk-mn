-- =========================================================================
-- SKEMA SQL LENGKAP: PENOMORAN SURAT, TEMPLATE DOCX & AKUN STAF
-- Jalankan script ini di SQL Editor Supabase
-- =========================================================================

-- 1. TABEL MASTER JENIS SURAT & TEMPLATE
CREATE TABLE IF NOT EXISTS public.jenis_surat (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    kode VARCHAR(20) NOT NULL UNIQUE,
    nama_jenis VARCHAR(100) NOT NULL,
    template_path TEXT,
    variabel_template JSONB DEFAULT '[]'::jsonb,
    aktif BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.jenis_surat
ADD COLUMN IF NOT EXISTS variabel_template JSONB DEFAULT '[]'::jsonb;

INSERT INTO public.jenis_surat (kode, nama_jenis, variabel_template) VALUES
    ('SPm', 'Surat Permohonan', '["nama_taruna", "nis", "jurusan"]'::jsonb),
    ('ST', 'Surat Tugas', '["nama_pegawai", "jabatan", "tempat_tugas", "tanggal_tugas"]'::jsonb),
    ('SK', 'Surat Keputusan', '["tentang", "nama_ketua"]'::jsonb),
    ('SU', 'Surat Undangan', '["hari_tanggal", "waktu", "tempat", "acara"]'::jsonb),
    ('SPg', 'Surat Pengantar', '["jenis_dokumen", "jumlah_berkas"]'::jsonb),
    ('SKet', 'Surat Keterangan', '["nama_taruna", "nis", "jurusan", "keterangan"]'::jsonb),
    ('MoU', 'Nota Kesepahaman / Kerja Sama', '["pihak_kedua", "jabatan_mitra"]'::jsonb)
ON CONFLICT (kode) DO NOTHING;

-- 2. TABEL DAFTAR AKUN STAF (PROFIL USER)
CREATE TABLE IF NOT EXISTS public.profil_staf (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    nama_lengkap TEXT NOT NULL,
    jabatan TEXT DEFAULT 'Staf Tata Usaha',
    aktif BOOLEAN DEFAULT false,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
    created_at TIMESTAMPTZ DEFAULT now()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'profil_staf'
          AND column_name = 'role'
    ) THEN
        ALTER TABLE public.profil_staf
        ADD COLUMN role TEXT NOT NULL DEFAULT 'staff'
        CHECK (role IN ('admin', 'staff'));

        -- Existing users must be reviewed and explicitly reactivated before rollout.
        UPDATE public.profil_staf SET aktif = false;
    END IF;
END;
$$;

ALTER TABLE public.profil_staf
ALTER COLUMN aktif SET DEFAULT false;

-- 3. TABEL BUKU AGENDA SURAT KELUAR
CREATE TABLE IF NOT EXISTS public.surat_keluar (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nomor_urut INT NOT NULL,
    nomor_surat_lengkap VARCHAR(100) UNIQUE,
    kode_jenis VARCHAR(20) NOT NULL REFERENCES public.jenis_surat(kode) ON UPDATE CASCADE ON DELETE RESTRICT,
    tanggal_surat DATE NOT NULL DEFAULT CURRENT_DATE,
    semester VARCHAR(5) NOT NULL,
    bulan_romawi VARCHAR(5) NOT NULL,
    tahun INT NOT NULL,
    perihal TEXT NOT NULL,
    tujuan TEXT NOT NULL,
    data_variabel JSONB DEFAULT '{}'::jsonb,
    file_arsip_path TEXT,
    dibuat_oleh UUID DEFAULT auth.uid() REFERENCES auth.users(id),
    nama_pembuat TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    
    CONSTRAINT unique_urut_per_tahun UNIQUE (tahun, nomor_urut)
);

ALTER TABLE public.surat_keluar
ADD COLUMN IF NOT EXISTS nama_pembuat TEXT;

-- 4. PUBLIC LETTER REQUESTS
CREATE TABLE IF NOT EXISTS public.permohonan_surat (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nama_lengkap TEXT NOT NULL CHECK (char_length(btrim(nama_lengkap)) BETWEEN 2 AND 120),
    jabatan TEXT NOT NULL CHECK (char_length(btrim(jabatan)) BETWEEN 2 AND 120),
    jenis_surat TEXT NOT NULL CHECK (
        jenis_surat IN (
            'Surat Permohonan',
            'Surat Tugas',
            'Surat Keputusan',
            'Surat Undangan',
            'Surat Pengantar',
            'Surat Keterangan',
            'Nota Kesepahaman / Kerja Sama',
            'Lainnya'
        )
    ),
    jenis_surat_lainnya TEXT,
    keterangan TEXT NOT NULL CHECK (char_length(btrim(keterangan)) BETWEEN 5 AND 2000),
    tanggal_dibutuhkan DATE NOT NULL,
    nomor_whatsapp TEXT NOT NULL CHECK (nomor_whatsapp ~ '^[0-9+() -]{8,20}$'),
    diarsipkan_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT permohonan_jenis_lainnya_check CHECK (
        (jenis_surat = 'Lainnya' AND NULLIF(btrim(jenis_surat_lainnya), '') IS NOT NULL)
        OR (jenis_surat <> 'Lainnya' AND jenis_surat_lainnya IS NULL)
    )
);

ALTER TABLE public.permohonan_surat
ADD COLUMN IF NOT EXISTS diarsipkan_at TIMESTAMPTZ;

-- shortcut: DB burst cap + duplicate guard; upgrade to Cloudflare Turnstile / Edge Function IP rate-limit if targeted spam occurs.
CREATE OR REPLACE FUNCTION public.guard_permohonan_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_recent_total INT;
    v_recent_dup INT;
BEGIN
    SELECT COUNT(*) INTO v_recent_total
    FROM public.permohonan_surat
    WHERE created_at >= now() - INTERVAL '10 minutes';

    IF v_recent_total >= 30 THEN
        RAISE EXCEPTION 'Terlalu banyak permohonan dalam waktu singkat. Coba lagi beberapa menit lagi.';
    END IF;

    SELECT COUNT(*) INTO v_recent_dup
    FROM public.permohonan_surat
    WHERE created_at >= now() - INTERVAL '10 minutes'
      AND regexp_replace(nomor_whatsapp, '\D', '', 'g') = regexp_replace(NEW.nomor_whatsapp, '\D', '', 'g')
      AND jenis_surat = NEW.jenis_surat
      AND tanggal_dibutuhkan = NEW.tanggal_dibutuhkan;

    IF v_recent_dup > 0 THEN
        RAISE EXCEPTION 'Permohonan serupa sudah terkirim baru saja. Tunggu beberapa menit sebelum mengirim ulang.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_insert_permohonan_rate_limit ON public.permohonan_surat;
CREATE TRIGGER trg_before_insert_permohonan_rate_limit
BEFORE INSERT ON public.permohonan_surat
FOR EACH ROW
EXECUTE FUNCTION public.guard_permohonan_rate_limit();

-- 5. FUNGSI KONVERSI ANGKA KE ROMAWI (1 - 12)
CREATE OR REPLACE FUNCTION public.bulan_ke_romawi(bulan INT)
RETURNS VARCHAR
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    romawi_arr VARCHAR[] := ARRAY['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
BEGIN
    IF bulan < 1 OR bulan > 12 THEN
        RAISE EXCEPTION 'Bulan tidak valid: %', bulan;
    END IF;
    RETURN romawi_arr[bulan];
END;
$$;

-- 6. FUNGSI TRIGGER PENOMORAN & SEMESTER OTOMATIS
CREATE OR REPLACE FUNCTION public.generate_nomor_surat_otomatis()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tahun INT;
    v_bulan INT;
    v_semester VARCHAR(5);
    v_bulan_romawi VARCHAR(5);
    v_urut_berikutnya INT;
    v_urut_str TEXT;
    v_kode_instansi VARCHAR := 'SMK.MN';
    v_nama_staf TEXT;
BEGIN
    v_tahun := EXTRACT(YEAR FROM NEW.tanggal_surat)::INT;
    v_bulan := EXTRACT(MONTH FROM NEW.tanggal_surat)::INT;

    IF v_bulan >= 7 THEN
        v_semester := 'I';
    ELSE
        v_semester := 'II';
    END IF;

    v_bulan_romawi := public.bulan_ke_romawi(v_bulan);

    -- Kunci transaksi per tahun (anti race-condition)
    PERFORM pg_advisory_xact_lock(hashtext('surat_keluar_' || v_tahun::TEXT));

    SELECT COALESCE(MAX(nomor_urut), 0) + 1
    INTO v_urut_berikutnya
    FROM public.surat_keluar
    WHERE tahun = v_tahun;

    -- Format 3 digit (001..999) dan aman jika >= 1000
    v_urut_str := LPAD(v_urut_berikutnya::TEXT, GREATEST(3, LENGTH(v_urut_berikutnya::TEXT)), '0');

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Login staf diperlukan untuk menerbitkan surat.';
    END IF;

    NEW.dibuat_oleh := auth.uid();
    SELECT nama_lengkap INTO v_nama_staf
        FROM public.profil_staf
        WHERE id = auth.uid() AND aktif = true;
    IF v_nama_staf IS NULL THEN
        RAISE EXCEPTION 'Akun staf belum aktif.';
    END IF;
    NEW.nama_pembuat := v_nama_staf;

    NEW.tahun := v_tahun;
    NEW.semester := v_semester;
    NEW.bulan_romawi := v_bulan_romawi;
    NEW.nomor_urut := v_urut_berikutnya;
    NEW.nomor_surat_lengkap := v_urut_str || '/' ||
                               NEW.kode_jenis || '/' ||
                               v_kode_instansi || '/' ||
                               v_semester || '/' ||
                               v_bulan_romawi || '/' ||
                               v_tahun::TEXT;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_insert_surat_keluar ON public.surat_keluar;
CREATE TRIGGER trg_before_insert_surat_keluar
BEFORE INSERT ON public.surat_keluar
FOR EACH ROW
EXECUTE FUNCTION public.generate_nomor_surat_otomatis();

-- 7. PROFILE BOOTSTRAP & ROLE HELPERS
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.profil_staf (
            id, email, nama_lengkap, jabatan, aktif, role
        )
        VALUES (
            NEW.id,
            COALESCE(NEW.email, ''),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'nama_lengkap', ''), split_part(COALESCE(NEW.email, ''), '@', 1), 'Staf TU'),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'jabatan', ''), 'Staf Tata Usaha'),
            NEW.invited_at IS NOT NULL,
            'staff'
        )
        ON CONFLICT (id) DO UPDATE
        SET aktif = public.profil_staf.aktif OR (NEW.invited_at IS NOT NULL);
    ELSIF TG_OP = 'UPDATE' AND OLD.invited_at IS DISTINCT FROM NEW.invited_at AND NEW.invited_at IS NOT NULL THEN
        INSERT INTO public.profil_staf (
            id, email, nama_lengkap, jabatan, aktif, role
        )
        VALUES (
            NEW.id,
            COALESCE(NEW.email, ''),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'nama_lengkap', ''), split_part(COALESCE(NEW.email, ''), '@', 1), 'Staf TU'),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'jabatan', ''), 'Staf Tata Usaha'),
            true,
            'staff'
        )
        ON CONFLICT (id) DO UPDATE
        SET aktif = true;
    END IF;

    RETURN NEW;
END;
$$;

INSERT INTO public.profil_staf (id, email, nama_lengkap, jabatan, aktif, role)
SELECT
    u.id,
    COALESCE(u.email, ''),
    COALESCE(NULLIF(u.raw_user_meta_data->>'nama_lengkap', ''), split_part(COALESCE(u.email, ''), '@', 1), 'Staf TU'),
    COALESCE(NULLIF(u.raw_user_meta_data->>'jabatan', ''), 'Staf Tata Usaha'),
    u.invited_at IS NOT NULL,
    'staff'
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- One-time backfill for users invited while trigger only listened to AFTER INSERT
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'auth'
          AND c.relname = 'users'
          AND t.tgname = 'on_auth_user_created'
          AND (t.tgtype & 16) <> 0
    ) THEN
        UPDATE public.profil_staf AS p
        SET aktif = true
        FROM auth.users AS u
        WHERE p.id = u.id
          AND u.invited_at IS NOT NULL
          AND p.aktif = false;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT OR UPDATE OF invited_at ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profil_staf
        WHERE id = auth.uid() AND aktif = true
    );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profil_staf
        WHERE id = auth.uid() AND aktif = true AND role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Promote only a verified administrator, then activate verified staff.
-- UPDATE public.profil_staf SET role = 'admin', aktif = true WHERE email = 'admin@example.com';
-- UPDATE public.profil_staf SET aktif = true WHERE email IN ('staff1@example.com', 'staff2@example.com');

-- 8. GRANTS & ROW LEVEL SECURITY
REVOKE ALL ON SCHEMA public FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON TABLE public.jenis_surat, public.surat_keluar, public.profil_staf, public.permohonan_surat
FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jenis_surat TO authenticated;
GRANT SELECT ON public.surat_keluar TO authenticated;
GRANT INSERT (kode_jenis, tanggal_surat, perihal, tujuan, data_variabel)
ON public.surat_keluar TO authenticated;
GRANT UPDATE (file_arsip_path) ON public.surat_keluar TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.profil_staf TO authenticated;
GRANT INSERT (
    nama_lengkap,
    jabatan,
    jenis_surat,
    jenis_surat_lainnya,
    keterangan,
    tanggal_dibutuhkan,
    nomor_whatsapp
) ON public.permohonan_surat TO anon, authenticated;
GRANT SELECT, DELETE ON public.permohonan_surat TO authenticated;
GRANT UPDATE (diarsipkan_at) ON public.permohonan_surat TO authenticated;

ALTER TABLE public.jenis_surat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surat_keluar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profil_staf ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permohonan_surat ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Kelola jenis surat" ON public.jenis_surat;
DROP POLICY IF EXISTS "Staf lihat jenis surat" ON public.jenis_surat;
DROP POLICY IF EXISTS "Admin kelola jenis surat" ON public.jenis_surat;
CREATE POLICY "Staf lihat jenis surat"
ON public.jenis_surat FOR SELECT TO authenticated
USING (public.is_active_staff());
CREATE POLICY "Admin kelola jenis surat"
ON public.jenis_surat FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Lihat agenda surat" ON public.surat_keluar;
DROP POLICY IF EXISTS "Buat surat baru" ON public.surat_keluar;
DROP POLICY IF EXISTS "Update data/file surat" ON public.surat_keluar;
DROP POLICY IF EXISTS "Kelola surat keluar" ON public.surat_keluar;
DROP POLICY IF EXISTS "Staf lihat agenda surat" ON public.surat_keluar;
DROP POLICY IF EXISTS "Staf buat surat sendiri" ON public.surat_keluar;
DROP POLICY IF EXISTS "Staf update arsip surat sendiri" ON public.surat_keluar;
DROP POLICY IF EXISTS "Admin update arsip surat" ON public.surat_keluar;
DROP POLICY IF EXISTS "Admin hapus surat" ON public.surat_keluar;
CREATE POLICY "Staf lihat agenda surat"
ON public.surat_keluar FOR SELECT TO authenticated
USING (public.is_active_staff());
CREATE POLICY "Staf buat surat sendiri"
ON public.surat_keluar FOR INSERT TO authenticated
WITH CHECK (
    public.is_active_staff()
    AND dibuat_oleh = auth.uid()
    AND EXISTS (
        SELECT 1 FROM public.jenis_surat
        WHERE kode = kode_jenis AND aktif = true
    )
);
CREATE POLICY "Staf update arsip surat sendiri"
ON public.surat_keluar FOR UPDATE TO authenticated
USING (public.is_active_staff() AND dibuat_oleh = auth.uid())
WITH CHECK (public.is_active_staff() AND dibuat_oleh = auth.uid());
CREATE POLICY "Admin update arsip surat"
ON public.surat_keluar FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Kelola profil staf" ON public.profil_staf;
DROP POLICY IF EXISTS "Staf lihat profil sendiri" ON public.profil_staf;
DROP POLICY IF EXISTS "Admin kelola profil staf" ON public.profil_staf;
CREATE POLICY "Staf lihat profil sendiri"
ON public.profil_staf FOR SELECT TO authenticated
USING (id = auth.uid() AND aktif = true);
CREATE POLICY "Admin kelola profil staf"
ON public.profil_staf FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Publik kirim permohonan" ON public.permohonan_surat;
DROP POLICY IF EXISTS "Admin lihat permohonan" ON public.permohonan_surat;
DROP POLICY IF EXISTS "Admin arsip permohonan" ON public.permohonan_surat;
DROP POLICY IF EXISTS "Staf lihat permohonan" ON public.permohonan_surat;
DROP POLICY IF EXISTS "Staf arsip permohonan" ON public.permohonan_surat;
DROP POLICY IF EXISTS "Admin hapus permohonan" ON public.permohonan_surat;
CREATE POLICY "Publik kirim permohonan"
ON public.permohonan_surat FOR INSERT TO anon, authenticated
WITH CHECK (true);
CREATE POLICY "Staf lihat permohonan"
ON public.permohonan_surat FOR SELECT TO authenticated
USING (public.is_active_staff());
CREATE POLICY "Staf arsip permohonan"
ON public.permohonan_surat FOR UPDATE TO authenticated
USING (public.is_active_staff())
WITH CHECK (public.is_active_staff());
CREATE POLICY "Admin hapus permohonan"
ON public.permohonan_surat FOR DELETE TO authenticated
USING (public.is_admin());

-- 9. PRIVATE STORAGE FOR TEMPLATES
INSERT INTO storage.buckets (id, name, public)
VALUES ('surat', 'surat', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Akses publik bucket surat" ON storage.objects;
DROP POLICY IF EXISTS "Staf unduh template surat" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload template surat" ON storage.objects;
DROP POLICY IF EXISTS "Admin update template surat" ON storage.objects;
DROP POLICY IF EXISTS "Admin hapus template surat" ON storage.objects;
CREATE POLICY "Staf unduh template surat"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'surat' AND public.is_active_staff());
CREATE POLICY "Admin upload template surat"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'surat' AND public.is_admin());
CREATE POLICY "Admin update template surat"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'surat' AND public.is_admin())
WITH CHECK (bucket_id = 'surat' AND public.is_admin());
CREATE POLICY "Admin hapus template surat"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'surat' AND public.is_admin());
