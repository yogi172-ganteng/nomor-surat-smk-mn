import { getSupabaseClient } from './supabaseClient.js';
import { computeNomorSurat } from './letterRules.js';

const INITIAL_JENIS = [
  { id: '1', kode: 'SPm', nama_jenis: 'Surat Permohonan', template_path: 'sample:SPm', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '2', kode: 'ST', nama_jenis: 'Surat Tugas', template_path: 'sample:ST', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '3', kode: 'SK', nama_jenis: 'Surat Keputusan', template_path: 'sample:SK', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '4', kode: 'SU', nama_jenis: 'Surat Undangan', template_path: 'sample:SU', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '5', kode: 'SPg', nama_jenis: 'Surat Pengantar', template_path: 'sample:SPg', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '6', kode: 'SKet', nama_jenis: 'Surat Keterangan', template_path: 'sample:SKet', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
  { id: '7', kode: 'MoU', nama_jenis: 'Nota Kesepahaman / Kerja Sama', template_path: 'sample:MoU', variabel_template: ['nama_taruna', 'nis', 'jurusan', 'keterangan'], aktif: true },
];

const INITIAL_STAF = [
  {
    id: 'local-admin-1',
    email: 'admin@smkmn.sch.id',
    nama_lengkap: 'Admin Tata Usaha',
    jabatan: 'Kepala Tata Usaha',
    aktif: true,
    role: 'admin',
    created_at: new Date().toISOString(),
  },
];

const KEYS = {
  jenis: 'smk_mn_jenis_surat',
  surat: 'smk_mn_surat_keluar',
  staf: 'smk_mn_profil_staf',
  permohonan: 'smk_mn_permohonan_surat',
  user: 'smk_mn_local_user',
};

function parseAuthCallbackUrl(locationObj) {
  if (!locationObj) {
    return {
      requiresPasswordSetup: false,
      type: null,
      tokenHash: null,
      errorDescription: null,
    };
  }
  const hashParams = new URLSearchParams(String(locationObj.hash || '').replace(/^#/, ''));
  const searchParams = new URLSearchParams(String(locationObj.search || ''));

  const errorDescription =
    hashParams.get('error_description') || searchParams.get('error_description') || null;
  const hashType = hashParams.get('type');
  const hasAccessToken = Boolean(hashParams.get('access_token'));
  const tokenHash = searchParams.get('token_hash');
  const queryType = searchParams.get('type');

  if (hasAccessToken && (hashType === 'invite' || hashType === 'recovery')) {
    return {
      requiresPasswordSetup: true,
      type: hashType,
      tokenHash: null,
      errorDescription: null,
    };
  }
  if (tokenHash && (queryType === 'invite' || queryType === 'recovery')) {
    return {
      requiresPasswordSetup: true,
      type: queryType,
      tokenHash,
      errorDescription: null,
    };
  }
  return {
    requiresPasswordSetup: false,
    type: null,
    tokenHash: null,
    errorDescription,
  };
}

export function createSupabaseAdapter(client, locationObj = globalThis.location) {
  const binaryCache = new Map();
  const initialCallback = parseAuthCallbackUrl(locationObj);
  let pendingPasswordSetup = initialCallback.requiresPasswordSetup;
  let pendingCallbackError = initialCallback.errorDescription;
  let verifyOtpPromise = null;

  async function resolveUserProfile(sbUser) {
    if (!sbUser) return { user: null, inactive: false };
    const { data: prof, error } = await client
      .from('profil_staf')
      .select('id, email, nama_lengkap, jabatan, aktif, role')
      .eq('id', sbUser.id)
      .maybeSingle();
    if (error) throw error;

    if (!prof || !prof.aktif) {
      await client.auth.signOut({ scope: 'local' });
      return { user: null, inactive: true };
    }

    return {
      user: {
        id: sbUser.id,
        email: prof.email,
        nama_lengkap: prof.nama_lengkap,
        jabatan: prof.jabatan,
        role: prof.role,
      },
      inactive: false,
    };
  }

  async function fetchAllSuratRows() {
    const pageSize = 1000;
    const allRows = [];
    for (let page = 0; page < 10; page += 1) {
      const from = page * pageSize;
      const { data, error } = await client
        .from('surat_keluar')
        .select('*')
        .order('tahun', { ascending: false })
        .order('nomor_urut', { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;
      if (!data?.length) break;
      allRows.push(...data);
      if (data.length < pageSize) break;
    }
    return allRows;
  }

  return {
    mode: 'supabase',
    auth: {
      onRecovery(callback) {
        if (pendingPasswordSetup) {
          callback();
        }
        const {
          data: { subscription },
        } = client.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            pendingPasswordSetup = true;
            callback();
          }
        });
        return () => subscription?.unsubscribe();
      },
      async getSessionUser() {
        if (pendingCallbackError) {
          pendingCallbackError = null;
          if (globalThis.history?.replaceState && globalThis.location) {
            globalThis.history.replaceState(
              globalThis.history.state,
              '',
              `${globalThis.location.pathname}${globalThis.location.search}`
            );
          }
          throw new Error(
            'Tautan email tidak valid atau sudah kedaluwarsa. Gunakan Lupa password untuk meminta tautan baru.'
          );
        }

        if (pendingPasswordSetup && initialCallback.tokenHash && client.auth.verifyOtp) {
          if (!verifyOtpPromise) {
            verifyOtpPromise = client.auth.verifyOtp({
              token_hash: initialCallback.tokenHash,
              type: initialCallback.type,
            });
          }
          const { error: otpError } = await verifyOtpPromise;
          if (globalThis.history?.replaceState && globalThis.location) {
            const cleanUrl = new URL(globalThis.location.href);
            cleanUrl.searchParams.delete('token_hash');
            cleanUrl.searchParams.delete('type');
            globalThis.history.replaceState(globalThis.history.state, '', cleanUrl.toString());
          }
          if (otpError) {
            pendingPasswordSetup = false;
            throw new Error(
              'Tautan email tidak valid atau sudah kedaluwarsa. Gunakan Lupa password untuk meminta tautan baru.'
            );
          }
        }

        const {
          data: { session },
        } = await client.auth.getSession();

        if (pendingPasswordSetup) {
          if (!session?.user) {
            pendingPasswordSetup = false;
            throw new Error(
              'Sesi tautan email sudah berakhir. Gunakan Lupa password untuk meminta tautan baru.'
            );
          }
          return { user: null, inactive: false };
        }

        if (!session?.user) return { user: null, inactive: false };
        return resolveUserProfile(session.user);
      },
      async signIn(email, password) {
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        return resolveUserProfile(data.user);
      },
      async signOut() {
        await client.auth.signOut();
      },
      async requestPasswordReset(email, redirectTo) {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (error) throw error;
      },
      async updatePassword(newPassword) {
        const { error } = await client.auth.updateUser({ password: newPassword });
        if (error) throw error;
        pendingPasswordSetup = false;
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        return { signOutError };
      },
    },
    async loadDashboardData() {
      const [
        { data: jenisList, error: jErr },
        suratList,
        { data: stafList, error: pErr },
      ] = await Promise.all([
        client.from('jenis_surat').select('*').order('created_at', { ascending: true }),
        fetchAllSuratRows(),
        client.from('profil_staf').select('*').order('created_at', { ascending: true }),
      ]);
      if (jErr) throw jErr;
      if (pErr) throw pErr;
      return {
        jenisList: jenisList || [],
        suratList: suratList || [],
        stafList: stafList || [],
      };
    },
    surat: {
      async create({ kode_jenis, tanggal_surat, perihal, tujuan, data_variabel }) {
        const { data, error } = await client
          .from('surat_keluar')
          .insert([{ kode_jenis, tanggal_surat, perihal, tujuan, data_variabel }])
          .select()
          .single();
        if (error) throw error;
        return data;
      },
      async updateArchiveLink(id, cleanUrl) {
        const { error } = await client
          .from('surat_keluar')
          .update({ file_arsip_path: cleanUrl })
          .eq('id', id);
        if (error) throw error;
      },
    },
    jenis: {
      async save({ id, kode, nama_jenis, variabel_template }) {
        if (id) {
          const { error } = await client
            .from('jenis_surat')
            .update({ kode, nama_jenis, variabel_template })
            .eq('id', id);
          if (error) throw error;
        } else {
          const { error } = await client
            .from('jenis_surat')
            .insert([{ kode, nama_jenis, variabel_template, aktif: true }]);
          if (error) throw error;
        }
      },
      async setAktif(id, aktif) {
        const { error } = await client.from('jenis_surat').update({ aktif }).eq('id', id);
        if (error) throw error;
      },
      async remove(id) {
        const { error } = await client.from('jenis_surat').delete().eq('id', id);
        if (error) throw error;
      },
    },
    staf: {
      async setAktif(id, aktif) {
        const { error } = await client
          .from('profil_staf')
          .update({ aktif: Boolean(aktif) })
          .eq('id', id);
        if (error) throw error;
      },
      async remove(id) {
        const { error } = await client.from('profil_staf').delete().eq('id', id);
        if (error) throw error;
      },
    },
    permohonan: {
      async list() {
        const { data, error } = await client
          .from('permohonan_surat')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      },
      async submit(payload) {
        const { error } = await client.from('permohonan_surat').insert(payload);
        if (error) throw error;
      },
      async setArchived(id, archived) {
        const { error } = await client
          .from('permohonan_surat')
          .update({ diarsipkan_at: archived ? new Date().toISOString() : null })
          .eq('id', id);
        if (error) throw error;
      },
      async remove(id) {
        const { error } = await client.from('permohonan_surat').delete().eq('id', id);
        if (error) throw error;
      },
    },
    templates: {
      async download(jenisObj) {
        const cached = binaryCache.get(jenisObj.kode);
        if (cached) return cached;
        if (jenisObj.template_path && !jenisObj.template_path.startsWith('sample:')) {
          const { data, error } = await client.storage
            .from('surat')
            .download(jenisObj.template_path);
          if (!error && data) {
            return await data.arrayBuffer();
          }
        }
        return null;
      },
      async upload(jenisObj, file, arrayBuffer, detectedVars) {
        const oldTemplatePath = jenisObj.template_path;
        const templatePath = `templates/Template_${jenisObj.kode}_${Date.now()}.docx`;
        const { error: upErr } = await client.storage
          .from('surat')
          .upload(templatePath, file, { upsert: true });
        if (upErr) throw upErr;

        const { error: dbErr } = await client
          .from('jenis_surat')
          .update({ template_path: templatePath, variabel_template: detectedVars })
          .eq('id', jenisObj.id);
        if (dbErr) {
          await client.storage.from('surat').remove([templatePath]);
          throw dbErr;
        }

        if (
          oldTemplatePath &&
          !oldTemplatePath.startsWith('sample:') &&
          oldTemplatePath !== templatePath
        ) {
          await client.storage.from('surat').remove([oldTemplatePath]);
        }

        binaryCache.set(jenisObj.kode, arrayBuffer);
      },
    },
  };
}

export function createLocalAdapter(storage = globalThis.localStorage) {
  const binaryCache = new Map();

  function readJson(key, seed) {
    const raw = storage.getItem(key);
    if (!raw) {
      if (seed !== undefined) {
        const cloned = structuredClone(seed);
        storage.setItem(key, JSON.stringify(cloned));
        return cloned;
      }
      return [];
    }
    return JSON.parse(raw);
  }

  function writeJson(key, value) {
    storage.setItem(key, JSON.stringify(value));
  }

  return {
    mode: 'local',
    auth: {
      onRecovery() {
        return () => {};
      },
      async getSessionUser() {
        const raw = storage.getItem(KEYS.user);
        if (!raw) return { user: null, inactive: false };
        const parsed = JSON.parse(raw);
        const latest = readJson(KEYS.staf, INITIAL_STAF).find((u) => u.id === parsed.id);
        if (!latest || latest.aktif === false) {
          storage.removeItem(KEYS.user);
          return { user: null, inactive: true };
        }
        return { user: latest, inactive: false };
      },
      async signIn(email) {
        const cleanEmail = email.trim();
        const list = readJson(KEYS.staf, INITIAL_STAF);
        let found = list.find((u) => u.email.toLowerCase() === cleanEmail.toLowerCase());
        if (!found) {
          found = {
            id: crypto.randomUUID(),
            email: cleanEmail,
            nama_lengkap: cleanEmail.split('@')[0],
            jabatan: 'Staf Tata Usaha',
            aktif: true,
            role: 'staff',
            created_at: new Date().toISOString(),
          };
          writeJson(KEYS.staf, [...list, found]);
        }
        if (found.aktif === false) {
          storage.removeItem(KEYS.user);
          return { user: null, inactive: true };
        }
        storage.setItem(KEYS.user, JSON.stringify(found));
        return { user: found, inactive: false };
      },
      async signOut() {
        storage.removeItem(KEYS.user);
      },
      async requestPasswordReset() {
        throw new Error('Koneksi Supabase belum diatur.');
      },
      async updatePassword() {
        throw new Error('Koneksi Supabase belum diatur.');
      },
    },
    async loadDashboardData() {
      return {
        jenisList: readJson(KEYS.jenis, INITIAL_JENIS),
        suratList: readJson(KEYS.surat),
        stafList: readJson(KEYS.staf, INITIAL_STAF),
      };
    },
    surat: {
      async create({ kode_jenis, tanggal_surat, perihal, tujuan, data_variabel, nama_pembuat }) {
        const list = readJson(KEYS.surat);
        const computed = computeNomorSurat({
          kodeJenis: kode_jenis,
          tanggalSurat: tanggal_surat,
          existingSurat: list,
        });
        if (!computed) throw new Error('Tanggal atau kode surat tidak valid.');

        const newRow = {
          id: crypto.randomUUID(),
          nomor_urut: computed.nomorUrut,
          nomor_surat_lengkap: computed.nomorSuratLengkap,
          kode_jenis,
          tanggal_surat,
          semester: computed.semester,
          bulan_romawi: computed.bulanRomawi,
          tahun: computed.tahun,
          perihal,
          tujuan,
          data_variabel: { ...(data_variabel || {}), _pembuat: nama_pembuat || 'Staf TU' },
          file_arsip_path: null,
          nama_pembuat: nama_pembuat || 'Staf TU',
          created_at: new Date().toISOString(),
        };
        writeJson(KEYS.surat, [newRow, ...list]);
        return newRow;
      },
      async updateArchiveLink(id, cleanUrl) {
        const updated = readJson(KEYS.surat).map((s) =>
          s.id === id ? { ...s, file_arsip_path: cleanUrl } : s
        );
        writeJson(KEYS.surat, updated);
      },
    },
    jenis: {
      async save({ id, oldKode, kode, nama_jenis, variabel_template }) {
        const list = readJson(KEYS.jenis, INITIAL_JENIS);
        if (id) {
          const updated = list.map((j) =>
            j.id === id ? { ...j, kode, nama_jenis, variabel_template } : j
          );
          writeJson(KEYS.jenis, updated);
          if (oldKode && oldKode !== kode) {
            const sList = readJson(KEYS.surat).map((s) =>
              s.kode_jenis === oldKode ? { ...s, kode_jenis: kode } : s
            );
            writeJson(KEYS.surat, sList);
          }
        } else {
          if (list.some((j) => j.kode.toLowerCase() === kode.toLowerCase())) {
            throw new Error(`Kode "${kode}" sudah ada!`);
          }
          list.push({
            id: crypto.randomUUID(),
            kode,
            nama_jenis,
            template_path: `sample:${kode}`,
            variabel_template,
            aktif: true,
          });
          writeJson(KEYS.jenis, list);
        }
      },
      async setAktif(id, aktif) {
        const updated = readJson(KEYS.jenis, INITIAL_JENIS).map((j) =>
          j.id === id ? { ...j, aktif } : j
        );
        writeJson(KEYS.jenis, updated);
      },
      async remove(id) {
        const updated = readJson(KEYS.jenis, INITIAL_JENIS).filter((j) => j.id !== id);
        writeJson(KEYS.jenis, updated);
      },
    },
    staf: {
      async setAktif(id, aktif) {
        const next = Boolean(aktif);
        const updated = readJson(KEYS.staf, INITIAL_STAF).map((s) =>
          s.id === id ? { ...s, aktif: next } : s
        );
        writeJson(KEYS.staf, updated);
      },
      async remove(id) {
        const updated = readJson(KEYS.staf, INITIAL_STAF).filter((s) => s.id !== id);
        writeJson(KEYS.staf, updated);
      },
    },
    permohonan: {
      async list() {
        return readJson(KEYS.permohonan);
      },
      async submit(payload) {
        const list = readJson(KEYS.permohonan);
        const row = {
          id: crypto.randomUUID(),
          ...payload,
          diarsipkan_at: null,
          created_at: new Date().toISOString(),
        };
        writeJson(KEYS.permohonan, [row, ...list]);
      },
      async setArchived(id, archived) {
        const updated = readJson(KEYS.permohonan).map((p) =>
          p.id === id ? { ...p, diarsipkan_at: archived ? new Date().toISOString() : null } : p
        );
        writeJson(KEYS.permohonan, updated);
      },
      async remove(id) {
        const updated = readJson(KEYS.permohonan).filter((p) => p.id !== id);
        writeJson(KEYS.permohonan, updated);
      },
    },
    templates: {
      async download(jenisObj) {
        return binaryCache.get(jenisObj.kode) || null;
      },
      async upload(jenisObj, file, arrayBuffer, detectedVars) {
        const list = readJson(KEYS.jenis, INITIAL_JENIS).map((item) =>
          item.id === jenisObj.id
            ? { ...item, template_path: file.name, variabel_template: detectedVars }
            : item
        );
        writeJson(KEYS.jenis, list);
        binaryCache.set(jenisObj.kode, arrayBuffer);
      },
    },
  };
}

export function createAppAdapter() {
  const client = getSupabaseClient();
  return client ? createSupabaseAdapter(client) : createLocalAdapter();
}
