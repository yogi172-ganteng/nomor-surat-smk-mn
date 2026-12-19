import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeNomorSurat,
  formatTanggalIndo,
  getLocalTodayDate,
  normalizeWhatsappNumber,
} from '../src/utils/docxUtils.js';
import {
  extractVariablesFromDocx,
  generateSampleTemplateBlob,
} from '../src/utils/docxEngine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
const authSrc = fs.readFileSync(path.join(ROOT, 'src/components/AuthScreen.jsx'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sqlSrc = fs.readFileSync(path.join(ROOT, 'supabase_schema.sql'), 'utf8');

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

test('Locked Scope: login screen never exposes Supabase status or config modal', () => {
  for (const src of [appSrc, authSrc]) {
    assert.doesNotMatch(src, /Atur Koneksi Supabase/);
    assert.doesNotMatch(src, /Status DB:/);
    assert.doesNotMatch(src, /Modal Pengaturan Koneksi Supabase di Halaman Login/);
  }
  assert.doesNotMatch(authSrc, /showConfigModal|saveSupabaseConfig/);
  assert.match(appSrc, /\{isAdminUser && showConfigModal && \(/);
});

test('Locked Scope: local date helper, pagination, and wa.me normalization stay wired', () => {
  assert.doesNotMatch(appSrc, /todayStr\s*=\s*new Date\(\)\.toISOString\(\)/);
  assert.match(appSrc, /normalizeWhatsappNumber\(request\.nomor_whatsapp\)/);
  assert.match(appSrc, /\.range\(from,\s*from \+ pageSize - 1\)/);
});

test('Locked Scope: mobile Agenda select guard, favicon, and SQL RLS/policies stay clean', () => {
  assert.match(appSrc, /w-full sm:w-auto max-w-full min-w-0/);
  assert.match(htmlSrc, /<link[\s\S]*rel="icon"/);
  assert.match(sqlSrc, /ALTER TABLE public\.permohonan_surat ENABLE ROW LEVEL SECURITY;/);
  assert.match(sqlSrc, /CREATE TRIGGER trg_before_insert_permohonan_rate_limit/);
  assert.doesNotMatch(sqlSrc, /CREATE POLICY "Admin hapus surat"/);
});
