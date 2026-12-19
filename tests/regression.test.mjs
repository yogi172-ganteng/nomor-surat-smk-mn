import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatTanggalIndo,
  getLocalTodayDate,
  normalizeWhatsappNumber,
} from '../src/utils/docxUtils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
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

test('Locked Scope: login page never exposes Supabase status or config modal', () => {
  assert.doesNotMatch(appSrc, /Atur Koneksi Supabase/);
  assert.doesNotMatch(appSrc, /Status DB:/);
  assert.doesNotMatch(appSrc, /Modal Pengaturan Koneksi Supabase di Halaman Login/);
  assert.match(appSrc, /\{isAdminUser && showConfigModal && \(/);
});

test('Locked Scope: local date helper, pagination, and wa.me normalization stay wired', () => {
  assert.doesNotMatch(appSrc, /todayStr\s*=\s*new Date\(\)\.toISOString\(\)/);
  assert.match(appSrc, /normalizeWhatsappNumber\(request\.nomor_whatsapp\)/);
  assert.match(appSrc, /\.range\(from,\s*from \+ pageSize - 1\)/);
});

test('Locked Scope: mobile Agenda select guard, favicon, and SQL RLS/rate-limit trigger exist', () => {
  assert.match(appSrc, /w-full sm:w-auto max-w-full min-w-0/);
  assert.match(htmlSrc, /<link[\s\S]*rel="icon"/);
  assert.match(sqlSrc, /ALTER TABLE public\.permohonan_surat ENABLE ROW LEVEL SECURITY;/);
  assert.match(sqlSrc, /CREATE TRIGGER trg_before_insert_permohonan_rate_limit/);
});
