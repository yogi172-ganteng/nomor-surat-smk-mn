import { formatTanggalIndo } from './letterRules.js';

async function loadDocxEngine() {
  return import('./docxEngine.js');
}

function buildLetterPayload(suratRow, jenisObj) {
  return {
    ...(suratRow.data_variabel || {}),
    nomor_surat: suratRow.nomor_surat_lengkap,
    tanggal_surat: suratRow.tanggal_surat,
    tanggal_indo: formatTanggalIndo(suratRow.tanggal_surat),
    perihal: suratRow.perihal,
    tujuan: suratRow.tujuan,
    kode_jenis: suratRow.kode_jenis,
    nama_jenis: jenisObj.nama_jenis,
    semester: suratRow.semester,
    bulan_romawi: suratRow.bulan_romawi,
    tahun: suratRow.tahun,
  };
}

function buildDocxFileName(suratRow) {
  const safeNomor = String(suratRow.nomor_surat_lengkap || 'surat').replace(/\//g, '-');
  const safePerihal = String(suratRow.perihal || 'dokumen')
    .slice(0, 30)
    .replace(/[^a-zA-Z0-9]/g, '_');
  return `${safeNomor}_${safePerihal}.docx`;
}

export async function renderLetterDocx(suratRow, jenisList, templateAdapter) {
  const engine = await loadDocxEngine();
  const jenisObj = jenisList.find((j) => j.kode === suratRow.kode_jenis) || {
    kode: suratRow.kode_jenis,
    nama_jenis: suratRow.kode_jenis,
  };

  let templateBuffer = await templateAdapter.download(jenisObj);
  if (!templateBuffer) {
    const sampleBlob = engine.generateSampleTemplateBlob(jenisObj);
    templateBuffer = await sampleBlob.arrayBuffer();
  }

  const payload = buildLetterPayload(suratRow, jenisObj);
  const blob = engine.renderDocxTemplate(templateBuffer, payload);
  const fileName = buildDocxFileName(suratRow);
  return { blob, fileName };
}

export async function downloadLetterDocx(suratRow, jenisList, templateAdapter) {
  const { blob, fileName } = await renderLetterDocx(suratRow, jenisList, templateAdapter);
  const { triggerDownload } = await loadDocxEngine();
  triggerDownload(blob, fileName);
  return fileName;
}

export async function uploadLetterTemplate(jenisObj, file, templateAdapter) {
  const arrayBuffer = await file.arrayBuffer();
  const { extractVariablesFromDocx } = await loadDocxEngine();
  const detectedVars = extractVariablesFromDocx(arrayBuffer);
  await templateAdapter.upload(jenisObj, file, arrayBuffer, detectedVars);
  return { detectedVars };
}

export async function downloadSampleLetter(jenisObj) {
  const { downloadSampleTemplate } = await loadDocxEngine();
  downloadSampleTemplate(jenisObj);
}
