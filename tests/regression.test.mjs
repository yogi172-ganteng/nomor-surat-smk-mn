import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPublicRequestPayload,
  computeNomorSurat,
  countSuratByStaf,
  filterAgendaSurat,
  formatTanggalIndo,
  getLocalTodayDate,
  normalizeWhatsappNumber,
  parseTemplateVarsInput,
  resolveCreatorName,
} from '../src/utils/letterRules.js';
import PizZip from 'pizzip';
import {
  extractVariablesFromDocx,
  generateSampleTemplateBlob,
} from '../src/utils/docxEngine.js';
import {
  createLocalAdapter,
  createSupabaseAdapter,
} from '../src/utils/appAdapter.js';
import {
  renderLetterDocx,
  uploadLetterTemplate,
} from '../src/utils/documentPipeline.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
const authSrc = fs.readFileSync(path.join(ROOT, 'src/components/AuthScreen.jsx'), 'utf8');
const publicSrc = fs.readFileSync(path.join(ROOT, 'src/components/PublicRequestPage.jsx'), 'utf8');
const adapterSrc = fs.readFileSync(path.join(ROOT, 'src/utils/appAdapter.js'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sqlSrc = fs.readFileSync(path.join(ROOT, 'supabase_schema.sql'), 'utf8');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('normalizeWhatsappNumber converts local 08... to 62... for wa.me', () => {
  assert.equal(normalizeWhatsappNumber('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeWhatsappNumber('+62 812 (3456) 7890'), '6281234567890');
  assert.equal(normalizeWhatsappNumber('6281234567890'), '6281234567890');
  assert.equal(normalizeWhatsappNumber(''), '');
});

test('getLocalTodayDate uses local calendar components rather than UTC', () => {
  const fakeEarlyMorningWita = {
    getFullYear: () => 2026,
    getMonth: () => 11, // December (0-indexed)
    getDate: () => 19,
    toISOString: () => '2026-12-18T16:30:00.000Z',
  };
  assert.equal(getLocalTodayDate(fakeEarlyMorningWita), '2026-12-19');
  assert.equal(formatTanggalIndo('2026-12-19'), '19 Desember 2026');
  assert.equal(formatTanggalIndo('2026-13-01'), '2026-13-01');
  assert.equal(formatTanggalIndo(''), '');
});

test('computeNomorSurat applies semester, Romawi, yearly reset, and 4-digit rollover', () => {
  const dec = computeNomorSurat({
    kodeJenis: 'SPm',
    tanggalSurat: '2026-12-19',
    existingSurat: [{ tahun: 2026, nomor_urut: 5 }, { tahun: 2025, nomor_urut: 99 }],
  });
  assert.equal(dec.semester, 'I');
  assert.equal(dec.bulanRomawi, 'XII');
  assert.equal(dec.nomorUrut, 6);
  assert.equal(dec.nomorSuratLengkap, '006/SPm/SMK.MN/I/XII/2026');

  const jan = computeNomorSurat({
    kodeJenis: 'ST',
    tanggalSurat: '2027-01-05',
    existingSurat: [{ tahun: 2026, nomor_urut: 999 }],
  });
  assert.equal(jan.semester, 'II');
  assert.equal(jan.bulanRomawi, 'I');
  assert.equal(jan.nomorUrut, 1);
  assert.equal(jan.nomorSuratLengkap, '001/ST/SMK.MN/II/I/2027');

  const rollover = computeNomorSurat({
    kodeJenis: 'SK',
    tanggalSurat: '2026-07-01',
    existingSurat: [{ tahun: 2026, nomor_urut: 999 }],
  });
  assert.equal(rollover.semester, 'I');
  assert.equal(rollover.nomorSuratLengkap, '1000/SK/SMK.MN/I/VII/2026');
  assert.equal(computeNomorSurat({ kodeJenis: '', tanggalSurat: '2026-07-01' }), null);
});

test('extractVariablesFromDocx extracts custom tags and filters reserved vars', async () => {
  const blob = generateSampleTemplateBlob({ kode: 'SPm', nama_jenis: 'Surat Permohonan' });
  const buf = await blob.arrayBuffer();
  const vars = extractVariablesFromDocx(buf);
  assert.deepEqual(
    vars.sort(),
    ['jurusan', 'keterangan', 'nama_jenis', 'nama_taruna', 'nis']
  );
});

test('Persistence & Auth Seam: in-memory adapter handles auth, surat, cascade rename, permohonan, and staf', async () => {
  const adapter = createLocalAdapter(createMemoryStorage());

  // Auth lifecycle
  assert.equal((await adapter.auth.getSessionUser()).user, null);
  const { user } = await adapter.auth.signIn('staf@smkmn.sch.id', 'secret');
  assert.equal(user.email, 'staf@smkmn.sch.id');
  assert.equal((await adapter.auth.getSessionUser()).user.id, user.id);

  // Create surat + archive link
  const created = await adapter.surat.create({
    kode_jenis: 'SPm',
    tanggal_surat: '2026-12-19',
    perihal: 'Izin Praktik',
    tujuan: 'KSOP Kupang',
    data_variabel: { nama_taruna: 'Budi' },
    nama_pembuat: user.nama_lengkap,
  });
  assert.equal(created.nomor_surat_lengkap, '001/SPm/SMK.MN/I/XII/2026');
  await adapter.surat.updateArchiveLink(created.id, 'https://drive.google.com/file/d/abc');

  // Rename kode_jenis cascades to existing surat_keluar & rejects duplicate code
  const { jenisList } = await adapter.loadDashboardData();
  const spm = jenisList.find((j) => j.kode === 'SPm');
  await adapter.jenis.save({
    id: spm.id,
    oldKode: 'SPm',
    kode: 'SPmX',
    nama_jenis: 'Surat Permohonan Khusus',
    variabel_template: ['nama_taruna'],
  });
  await assert.rejects(
    () =>
      adapter.jenis.save({
        kode: 'spmx',
        nama_jenis: 'Duplikat',
        variabel_template: [],
      }),
    /sudah ada/
  );

  const afterRename = await adapter.loadDashboardData();
  assert.equal(afterRename.suratList[0].kode_jenis, 'SPmX');
  assert.equal(afterRename.suratList[0].file_arsip_path, 'https://drive.google.com/file/d/abc');

  // Public request submit & list
  await adapter.permohonan.submit({
    nama_lengkap: 'Ibu Ani',
    jabatan: 'Guru Matematika',
    jenis_surat: 'Surat Tugas',
    jenis_surat_lainnya: null,
    keterangan: 'Pendampingan lomba',
    tanggal_dibutuhkan: '2026-12-20',
    nomor_whatsapp: '081234567890',
  });
  const reqs = await adapter.permohonan.list();
  assert.equal(reqs.length, 1);
  assert.equal(reqs[0].nama_lengkap, 'Ibu Ani');
  assert.equal(reqs[0].diarsipkan_at, null);

  // Archive, restore, and delete public request
  await adapter.permohonan.setArchived(reqs[0].id, true);
  assert.ok((await adapter.permohonan.list())[0].diarsipkan_at);
  await adapter.permohonan.setArchived(reqs[0].id, false);
  assert.equal((await adapter.permohonan.list())[0].diarsipkan_at, null);
  await adapter.permohonan.remove(reqs[0].id);
  assert.equal((await adapter.permohonan.list()).length, 0);

  // Deactivate & reactivate staff account
  await adapter.staf.setAktif(user.id, false);
  assert.deepEqual(await adapter.auth.getSessionUser(), { user: null, inactive: true });
  assert.deepEqual(await adapter.auth.signIn('staf@smkmn.sch.id', 'secret'), {
    user: null,
    inactive: true,
  });
  await adapter.staf.setAktif(user.id, true);
  assert.equal((await adapter.auth.signIn('staf@smkmn.sch.id', 'secret')).user.id, user.id);

  // Remove staff & sign out
  await adapter.staf.remove(user.id);
  const afterRemove = await adapter.loadDashboardData();
  assert.equal(afterRemove.stafList.some((s) => s.id === user.id), false);
  await adapter.auth.signOut();
  assert.equal((await adapter.auth.getSessionUser()).user, null);
});

test('Document Pipeline: renders docx with fallback, sanitizes filename, and uploads template', async () => {
  const adapter = createLocalAdapter(createMemoryStorage());
  const { jenisList } = await adapter.loadDashboardData();
  const suratRow = {
    nomor_surat_lengkap: '007/SPm/SMK.MN/I/XII/2026',
    kode_jenis: 'SPm',
    tanggal_surat: '2026-12-19',
    semester: 'I',
    bulan_romawi: 'XII',
    tahun: 2026,
    perihal: 'Izin Praktik / Kapal #1',
    tujuan: 'KSOP Kupang',
    data_variabel: { nama_taruna: 'Budi Santoso', nis: '202601' },
  };

  // Fallback to sample template when storage has no uploaded binary
  const { blob, fileName } = await renderLetterDocx(suratRow, jenisList, adapter.templates);
  assert.equal(fileName, '007-SPm-SMK.MN-I-XII-2026_Izin_Praktik___Kapal__1.docx');

  const renderedZip = new PizZip(await blob.arrayBuffer());
  const xml = renderedZip.file('word/document.xml').asText();
  assert.match(xml, /007\/SPm\/SMK\.MN\/I\/XII\/2026/);
  assert.match(xml, /Budi Santoso/);
  assert.match(xml, /19 Desember 2026/);

  // Upload custom template & verify detected variables persist
  const spm = jenisList.find((j) => j.kode === 'SPm');
  const fakeFile = generateSampleTemplateBlob(spm);
  fakeFile.name = 'Template_SPm_Custom.docx';
  const { detectedVars } = await uploadLetterTemplate(spm, fakeFile, adapter.templates);
  assert.ok(detectedVars.includes('nama_taruna'));
  const cachedBuf = await adapter.templates.download(spm);
  assert.ok(cachedBuf instanceof ArrayBuffer);
});

test('Letter & Agenda Rules: creator resolution, filtering, counts, vars, and public payload', () => {
  const stafList = [
    { id: 'u1', nama_lengkap: 'Ibu Sari' },
    { id: 'u2', nama_lengkap: 'Pak Budi' },
  ];
  const suratList = [
    {
      id: 's1',
      tahun: 2026,
      kode_jenis: 'SPm',
      nomor_surat_lengkap: '001/SPm/SMK.MN/I/XII/2026',
      perihal: 'Izin Praktik',
      tujuan: 'KSOP',
      dibuat_oleh: 'u1',
    },
    {
      id: 's2',
      tahun: 2025,
      kode_jenis: 'ST',
      nomor_surat_lengkap: '009/ST/SMK.MN/II/V/2025',
      perihal: 'Tugas Lomba',
      tujuan: 'Dinas',
      nama_pembuat: 'Pak Budi',
    },
  ];

  assert.equal(resolveCreatorName(suratList[0], stafList), 'Ibu Sari');
  assert.equal(resolveCreatorName({ data_variabel: { _pembuat: 'Legacy TU' } }, stafList), 'Legacy TU');
  assert.equal(resolveCreatorName({}, stafList), 'Staf TU');

  assert.equal(filterAgendaSurat(suratList, stafList, { tahun: '2026' }).length, 1);
  assert.equal(filterAgendaSurat(suratList, stafList, { jenis: 'ST' }).length, 1);
  assert.equal(filterAgendaSurat(suratList, stafList, { query: 'ibu sari' }).length, 1);
  assert.equal(countSuratByStaf(stafList[0], suratList, stafList), 1);
  assert.equal(countSuratByStaf(stafList[1], suratList, stafList), 1);
  assert.equal(countSuratByStaf({}, suratList, stafList), 0);

  assert.deepEqual(
    parseTemplateVarsInput(' nama_taruna, nomor_surat, nis!, tanggal_indo, jurusan, nama_taruna '),
    ['nama_taruna', 'nis', 'jurusan']
  );

  const nonOther = buildPublicRequestPayload({
    nama_lengkap: ' Guru A ',
    jabatan: ' Matematika ',
    jenis_surat: 'Surat Tugas',
    jenis_surat_lainnya: 'should become null',
    keterangan: ' Detail ',
    tanggal_dibutuhkan: '2026-12-20',
    nomor_whatsapp: ' 081234567890 ',
  });
  assert.equal(nonOther.jenis_surat_lainnya, null);
  assert.equal(nonOther.nama_lengkap, 'Guru A');

  const other = buildPublicRequestPayload({
    ...nonOther,
    jenis_surat: 'Lainnya',
    jenis_surat_lainnya: ' Surat Rekomendasi ',
  });
  assert.equal(other.jenis_surat_lainnya, 'Surat Rekomendasi');
});

test('Locked Scope: login screen never exposes Supabase status or config modal', () => {
  for (const src of [appSrc, authSrc]) {
    assert.doesNotMatch(src, /Atur Koneksi Supabase/);
    assert.doesNotMatch(src, /Status DB:/);
    assert.doesNotMatch(src, /Modal Pengaturan Koneksi Supabase di Halaman Login/);
  }
  assert.doesNotMatch(authSrc, /showConfigModal|saveSupabaseConfig/);
  assert.doesNotMatch(appSrc, /handleAuthSubmit|handlePasswordResetRequest|handlePasswordUpdate/);
  assert.match(appSrc, /\{isAdminUser && showConfigModal && \(/);
});

test('Locked Scope: callers cross persistence and document seams directly', () => {
  assert.doesNotMatch(appSrc, /getSupabaseClient/);
  assert.doesNotMatch(publicSrc, /getSupabaseClient/);
  assert.doesNotMatch(appSrc, /docxEngine/);
  assert.doesNotMatch(appSrc, /todayStr\s*=\s*new Date\(\)\.toISOString\(\)/);
  assert.match(appSrc, /normalizeWhatsappNumber\(request\.nomor_whatsapp\)/);
  assert.match(adapterSrc, /\.range\(from,\s*from \+ pageSize - 1\)/);
});

test('Locked Scope: mobile Agenda select guard, favicon, and SQL RLS/policies stay clean', () => {
  assert.match(appSrc, /w-full sm:w-auto max-w-full min-w-0/);
  assert.match(htmlSrc, /<link[\s\S]*rel="icon"/);
  assert.match(sqlSrc, /ALTER TABLE public\.permohonan_surat ENABLE ROW LEVEL SECURITY;/);
  assert.match(sqlSrc, /ADD COLUMN IF NOT EXISTS diarsipkan_at TIMESTAMPTZ;/);
  assert.match(sqlSrc, /GRANT UPDATE \(diarsipkan_at\) ON public\.permohonan_surat TO authenticated;/);
  assert.match(sqlSrc, /CREATE POLICY "Staf lihat permohonan"[\s\S]*?public\.is_active_staff\(\)/);
  assert.match(sqlSrc, /CREATE POLICY "Staf arsip permohonan"[\s\S]*?public\.is_active_staff\(\)/);
  assert.match(sqlSrc, /CREATE POLICY "Admin hapus permohonan"[\s\S]*?public\.is_admin\(\)/);
  assert.doesNotMatch(sqlSrc, /CREATE POLICY "Admin lihat permohonan"/);
  assert.doesNotMatch(sqlSrc, /CREATE POLICY "Admin arsip permohonan"/);
  assert.match(appSrc, /\['master',\s*'staf'\]\.includes\(activeTab\)/);
  assert.doesNotMatch(appSrc, /activeTab === 'permohonan' && isAdminUser/);
  assert.match(appSrc, /\{isAdminUser && \(\s*<button[\s\S]*?handleDeletePermohonan/);
  assert.match(sqlSrc, /CREATE TRIGGER trg_before_insert_permohonan_rate_limit/);
  assert.match(sqlSrc, /AFTER INSERT OR UPDATE OF invited_at ON auth\.users/);
  assert.doesNotMatch(sqlSrc, /CREATE POLICY "Admin hapus surat"/);
});

test('Supabase Invite Flow: type=invite redirect triggers password setup without premature sign-out', async () => {
  let signedOutCount = 0;
  let updatedPassword = null;
  let profileAktif = false;

  const mockClient = {
    auth: {
      onAuthStateChange(cb) {
        // GoTrue emits SIGNED_IN (not PASSWORD_RECOVERY) for type=invite links
        queueMicrotask(() => cb('SIGNED_IN', { user: { id: 'u-inv' } }));
        return { data: { subscription: { unsubscribe() {} } } };
      },
      async getSession() {
        return { data: { session: { user: { id: 'u-inv', email: 'baru@smkmn.sch.id' } } } };
      },
      async updateUser({ password }) {
        updatedPassword = password;
        return { data: { user: { id: 'u-inv' } }, error: null };
      },
      async signOut() {
        signedOutCount += 1;
        return { error: null };
      },
      async signInWithPassword() {
        return { data: { user: { id: 'u-inv', email: 'baru@smkmn.sch.id' } }, error: null };
      },
    },
    from(table) {
      assert.equal(table, 'profil_staf');
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return {
                    data: profileAktif
                      ? {
                          id: 'u-inv',
                          email: 'baru@smkmn.sch.id',
                          nama_lengkap: 'Staf Baru',
                          jabatan: 'Staf Tata Usaha',
                          aktif: true,
                          role: 'staff',
                        }
                      : null,
                    error: null,
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  const adapter = createSupabaseAdapter(mockClient, {
    hash: '#access_token=tok123&refresh_token=ref123&type=invite',
    search: '',
  });

  let recoveryTriggered = false;
  const unsub = adapter.auth.onRecovery(() => {
    recoveryTriggered = true;
  });

  assert.equal(recoveryTriggered, true);

  // Even before profileAktif is true, invite password setup must NOT sign out the one-time invite session
  const sessionState = await adapter.auth.getSessionUser();
  assert.equal(signedOutCount, 0);
  assert.equal(sessionState.inactive, false);
  assert.equal(sessionState.user, null);

  // User sets their first password, which then signs out cleanly
  await adapter.auth.updatePassword('Rahasia123');
  assert.equal(updatedPassword, 'Rahasia123');
  assert.equal(signedOutCount, 1);

  // While still inactive in DB, normal signIn is blocked
  const blockedLogin = await adapter.auth.signIn('baru@smkmn.sch.id', 'Rahasia123');
  assert.equal(blockedLogin.inactive, true);

  // Once active (via trigger or admin toggle), normal signIn succeeds with role 'staff'
  profileAktif = true;
  const activeLogin = await adapter.auth.signIn('baru@smkmn.sch.id', 'Rahasia123');
  assert.equal(activeLogin.inactive, false);
  assert.equal(activeLogin.user.role, 'staff');
  unsub();

  // Expired invite link surfaces friendly Indonesian error without entering password setup
  const expiredAdapter = createSupabaseAdapter(mockClient, {
    hash: '#error=access_denied&error_code=otp_expired&error_description=Email+link+has+expired',
    search: '',
  });
  let expiredRecovery = false;
  const unsubExpired = expiredAdapter.auth.onRecovery(() => {
    expiredRecovery = true;
  });
  assert.equal(expiredRecovery, false);
  await assert.rejects(() => expiredAdapter.auth.getSessionUser(), /kedaluwarsa/);
  unsubExpired();
});
