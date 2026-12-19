import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabaseClient';

const PUBLIC_REQUEST_TYPES = [
  'Surat Permohonan',
  'Surat Tugas',
  'Surat Keputusan',
  'Surat Undangan',
  'Surat Pengantar',
  'Surat Keterangan',
  'Nota Kesepahaman / Kerja Sama',
  'Lainnya',
];

const EMPTY_PUBLIC_REQUEST = {
  nama_lengkap: '',
  jabatan: '',
  jenis_surat: 'Lainnya',
  jenis_surat_lainnya: '',
  keterangan: '',
  tanggal_dibutuhkan: '',
  nomor_whatsapp: '',
  website: '',
};

const PUBLIC_REQUEST_COOLDOWN_MS = 60_000;
const PUBLIC_REQUEST_COOLDOWN_KEY = 'smk_mn_last_public_request_ts';

export default function PublicRequestPage({ todayStr, toast, showToast }) {
  const [publicRequest, setPublicRequest] = useState(EMPTY_PUBLIC_REQUEST);
  const [publicRequestSubmitting, setPublicRequestSubmitting] = useState(false);
  const [publicRequestSubmitted, setPublicRequestSubmitted] = useState(false);

  const handlePublicRequestSubmit = async (e) => {
    e.preventDefault();
    if (publicRequest.website.trim()) {
      setPublicRequestSubmitted(true);
      setPublicRequest(EMPTY_PUBLIC_REQUEST);
      return;
    }

    const lastSent = Number(sessionStorage.getItem(PUBLIC_REQUEST_COOLDOWN_KEY) || 0);
    const remainingSec = Math.ceil((PUBLIC_REQUEST_COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
    if (lastSent > 0 && remainingSec > 0) {
      showToast(`Tunggu ${remainingSec} detik sebelum mengirim permohonan lagi.`, 'error');
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      showToast('Form belum terhubung ke Supabase.', 'error');
      return;
    }

    const payload = {
      nama_lengkap: publicRequest.nama_lengkap.trim(),
      jabatan: publicRequest.jabatan.trim(),
      jenis_surat: publicRequest.jenis_surat,
      jenis_surat_lainnya:
        publicRequest.jenis_surat === 'Lainnya'
          ? publicRequest.jenis_surat_lainnya.trim()
          : null,
      keterangan: publicRequest.keterangan.trim(),
      tanggal_dibutuhkan: publicRequest.tanggal_dibutuhkan,
      nomor_whatsapp: publicRequest.nomor_whatsapp.trim(),
    };

    setPublicRequestSubmitting(true);
    try {
      const { error } = await client.from('permohonan_surat').insert(payload);
      if (error) throw error;
      sessionStorage.setItem(PUBLIC_REQUEST_COOLDOWN_KEY, String(Date.now()));
      setPublicRequestSubmitted(true);
      setPublicRequest(EMPTY_PUBLIC_REQUEST);
    } catch (err) {
      showToast(`Gagal mengirim permohonan: ${err.message}`, 'error');
    } finally {
      setPublicRequestSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      {toast && (
        <div
          role="alert"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <main className="mx-auto w-full max-w-2xl">
        <a
          href="/"
          className="mb-6 inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:text-sky-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          Kembali ke portal staf
        </a>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <header className="mb-7">
            <p className="mb-2 text-sm font-semibold text-sky-700">
              Tata Usaha · SMK Maritim Nusantara Kupang
            </p>
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-3xl">
              Form Permohonan Pembuatan Surat
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Isi data berikut agar Tata Usaha dapat menindaklanjuti kebutuhan surat Anda.
            </p>
          </header>

          {publicRequestSubmitted ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-5"
            >
              <h2 className="font-semibold text-emerald-900">Permohonan berhasil dikirim</h2>
              <p className="mt-2 text-sm leading-6 text-emerald-800">
                Admin Tata Usaha akan meninjau permohonan dan menghubungi Anda melalui WhatsApp.
                Pengiriman ini belum menerbitkan nomor surat.
              </p>
              <button
                type="button"
                onClick={() => setPublicRequestSubmitted(false)}
                className="mt-4 min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
              >
                Kirim permohonan lain
              </button>
            </div>
          ) : (
            <form onSubmit={handlePublicRequestSubmit} className="space-y-5">
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={publicRequest.website}
                onChange={(e) =>
                  setPublicRequest((current) => ({ ...current, website: e.target.value }))
                }
                className="hidden"
              />
              <div>
                <label htmlFor="request-name" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Nama Lengkap <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="request-name"
                  name="nama_lengkap"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={publicRequest.nama_lengkap}
                  onChange={(e) =>
                    setPublicRequest((current) => ({ ...current, nama_lengkap: e.target.value }))
                  }
                  placeholder="Masukkan nama lengkap Anda"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="request-position" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Jabatan / Mata Pelajaran <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="request-position"
                  name="jabatan"
                  required
                  minLength={2}
                  maxLength={120}
                  value={publicRequest.jabatan}
                  onChange={(e) =>
                    setPublicRequest((current) => ({ ...current, jabatan: e.target.value }))
                  }
                  placeholder="Contoh: Guru Matematika"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="request-type" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Jenis Surat yang Dibutuhkan <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <select
                  id="request-type"
                  name="jenis_surat"
                  required
                  value={publicRequest.jenis_surat}
                  onChange={(e) =>
                    setPublicRequest((current) => ({
                      ...current,
                      jenis_surat: e.target.value,
                      jenis_surat_lainnya: '',
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                >
                  {PUBLIC_REQUEST_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {publicRequest.jenis_surat === 'Lainnya' && (
                <div>
                  <label htmlFor="request-type-other" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    Mohon sebutkan jenis surat <span aria-hidden="true" className="text-red-600">*</span>
                  </label>
                  <input
                    id="request-type-other"
                    name="jenis_surat_lainnya"
                    required
                    minLength={2}
                    maxLength={160}
                    value={publicRequest.jenis_surat_lainnya}
                    onChange={(e) =>
                      setPublicRequest((current) => ({
                        ...current,
                        jenis_surat_lainnya: e.target.value,
                      }))
                    }
                    placeholder="Tuliskan jenis surat yang Anda maksud"
                    className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  />
                </div>
              )}

              <div>
                <label htmlFor="request-details" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Keterangan / Keperluan Tambahan <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <textarea
                  id="request-details"
                  name="keterangan"
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={4}
                  value={publicRequest.keterangan}
                  onChange={(e) =>
                    setPublicRequest((current) => ({ ...current, keterangan: e.target.value }))
                  }
                  placeholder="Jelaskan keperluan detail surat jika ada"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="request-date" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Tanggal Surat Dibutuhkan <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="request-date"
                  name="tanggal_dibutuhkan"
                  type="date"
                  required
                  min={todayStr}
                  value={publicRequest.tanggal_dibutuhkan}
                  onChange={(e) =>
                    setPublicRequest((current) => ({
                      ...current,
                      tanggal_dibutuhkan: e.target.value,
                    }))
                  }
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="request-whatsapp" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Nomor WhatsApp <span aria-hidden="true" className="text-red-600">*</span>
                </label>
                <input
                  id="request-whatsapp"
                  name="nomor_whatsapp"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  minLength={8}
                  maxLength={20}
                  pattern="[0-9+() -]{8,20}"
                  title="Gunakan 8–20 karakter berupa angka, spasi, tanda +, tanda kurung, atau tanda hubung."
                  value={publicRequest.nomor_whatsapp}
                  onChange={(e) =>
                    setPublicRequest((current) => ({
                      ...current,
                      nomor_whatsapp: e.target.value,
                    }))
                  }
                  placeholder="Masukkan nomor WhatsApp Anda"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                />
              </div>

              <p className="text-xs leading-5 text-slate-500">
                Data permohonan hanya dapat dilihat admin Tata Usaha untuk ditindaklanjuti.
              </p>
              <button
                type="submit"
                disabled={publicRequestSubmitting}
                className="min-h-11 w-full rounded-lg bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 sm:w-auto"
              >
                {publicRequestSubmitting ? 'Mengirim...' : 'Kirim permohonan'}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
