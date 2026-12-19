// Variabel standar yang selalu otomatis tersedia di setiap surat
export const RESERVED_VARS = [
  'nomor_surat',
  'tanggal_surat',
  'tanggal_indo',
  'perihal',
  'tujuan',
  'kode_jenis',
  'semester',
  'bulan_romawi',
  'tahun',
];

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function formatTanggalIndo(dateStr) {
  if (!dateStr) return '';
  const bulanIndo = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return dateStr;
  return `${d} ${bulanIndo[m - 1]} ${y}`;
}

export function getLocalTodayDate(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeWhatsappNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

export function computeNomorSurat({ kodeJenis, tanggalSurat, existingSurat = [] }) {
  if (!kodeJenis || !tanggalSurat) return null;
  const [tahun, bulan] = tanggalSurat.split('-').map(Number);
  if (!tahun || !bulan || bulan < 1 || bulan > 12) return null;

  const semester = bulan >= 7 ? 'I' : 'II';
  const bulanRomawi = ROMAWI[bulan - 1];
  const maxUrut = existingSurat
    .filter((s) => Number(s.tahun) === tahun)
    .reduce((max, s) => Math.max(max, Number(s.nomor_urut || 0)), 0);
  const nomorUrut = maxUrut + 1;
  const urutStr = String(nomorUrut).padStart(Math.max(3, String(nomorUrut).length), '0');

  return {
    tahun,
    bulan,
    semester,
    bulanRomawi,
    nomorUrut,
    nomorSuratLengkap: `${urutStr}/${kodeJenis}/SMK.MN/${semester}/${bulanRomawi}/${tahun}`,
  };
}

export function resolveCreatorName(surat, stafList = []) {
  if (surat?.dibuat_oleh) {
    const found = stafList.find((st) => st.id === surat.dibuat_oleh);
    if (found) return found.nama_lengkap;
  }
  if (surat?.nama_pembuat) return surat.nama_pembuat;
  if (surat?.data_variabel?._pembuat) return surat.data_variabel._pembuat;
  return 'Staf TU';
}

export function filterAgendaSurat(suratList, stafList, { tahun = 'ALL', jenis = 'ALL', query = '' } = {}) {
  const q = query.trim().toLowerCase();
  return suratList.filter((s) => {
    if (tahun !== 'ALL' && String(s.tahun) !== String(tahun)) return false;
    if (jenis !== 'ALL' && s.kode_jenis !== jenis) return false;
    if (q) {
      const matchNomor = s.nomor_surat_lengkap?.toLowerCase().includes(q);
      const matchPerihal = s.perihal?.toLowerCase().includes(q);
      const matchTujuan = s.tujuan?.toLowerCase().includes(q);
      const matchPembuat = resolveCreatorName(s, stafList).toLowerCase().includes(q);
      if (!matchNomor && !matchPerihal && !matchTujuan && !matchPembuat) return false;
    }
    return true;
  });
}

export function countSuratByStaf(staf, suratList = [], stafList = []) {
  const targetName = staf?.nama_lengkap?.toLowerCase();
  return suratList.filter(
    (s) =>
      (staf?.id && s.dibuat_oleh === staf.id) ||
      (targetName && resolveCreatorName(s, stafList).toLowerCase() === targetName)
  ).length;
}

export function parseTemplateVarsInput(rawText) {
  return [
    ...new Set(
      String(rawText || '')
        .split(',')
        .map((s) => s.trim().replace(/[^a-zA-Z0-9_]/g, ''))
        .filter((s) => s && !RESERVED_VARS.includes(s))
    ),
  ];
}

export function buildPublicRequestPayload(form) {
  return {
    nama_lengkap: String(form.nama_lengkap || '').trim(),
    jabatan: String(form.jabatan || '').trim(),
    jenis_surat: form.jenis_surat,
    jenis_surat_lainnya:
      form.jenis_surat === 'Lainnya' ? String(form.jenis_surat_lainnya || '').trim() : null,
    keterangan: String(form.keterangan || '').trim(),
    tanggal_dibutuhkan: form.tanggal_dibutuhkan,
    nomor_whatsapp: String(form.nomor_whatsapp || '').trim(),
  };
}
