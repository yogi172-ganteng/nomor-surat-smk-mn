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

/**
 * Format tanggal YYYY-MM-DD menjadi "26 November 2026"
 */
export function formatTanggalIndo(dateStr) {
  if (!dateStr) return '';
  const bulanIndo = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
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
