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
