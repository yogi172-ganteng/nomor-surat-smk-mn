import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';

export default function AuthScreen({
  adapter,
  isRecoveryMode,
  onRecoveryComplete,
  authChecking,
  onAuthenticated,
  toast,
  showToast,
}) {
  const [subMode, setSubMode] = useState('login'); // 'login' | 'forgot_password'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const activeMode = isRecoveryMode ? 'update_password' : subMode;

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showToast('Email dan Password wajib diisi.', 'error');
      return;
    }
    setLoading(true);
    try {
      const { user, inactive } = await adapter.auth.signIn(email, password);
      if (inactive || !user) {
        showToast('Akun belum diaktifkan. Hubungi administrator.', 'error');
        return;
      }
      await onAuthenticated(user);
      showToast(
        adapter.mode === 'supabase'
          ? 'Berhasil masuk!'
          : `Masuk sebagai ${user.nama_lengkap} (Mode Simulasi)`
      );
    } catch (err) {
      showToast(`Gagal autentikasi: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordResetRequest = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      showToast('Masukkan email akun Anda.', 'error');
      return;
    }

    setLoading(true);
    try {
      await adapter.auth.requestPasswordReset(email, window.location.origin);
      setSubMode('login');
      showToast('Jika email terdaftar, tautan pemulihan password akan dikirim.');
    } catch (err) {
      showToast(`Gagal meminta tautan pemulihan: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Password baru minimal 6 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi password tidak cocok.', 'error');
      return;
    }

    setLoading(true);
    try {
      const { signOutError } = await adapter.auth.updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setSubMode('login');
      onRecoveryComplete();
      showToast(
        signOutError
          ? `Password berhasil diubah, tetapi sesi belum ditutup: ${signOutError.message}`
          : 'Password berhasil diubah. Silakan masuk dengan password baru.',
        signOutError ? 'error' : 'success'
      );
    } catch (err) {
      showToast(`Gagal mengubah password: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-7">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-sky-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            MN
          </div>
          <div>
            <h1 className="font-bold text-base text-slate-900 leading-tight">
              Administrasi Surat
            </h1>
            <p className="text-xs text-slate-500">
              SMK Maritim Nusantara Kupang
            </p>
          </div>
        </div>

        {activeMode === 'update_password' ? (
          <>
            <h2 className="text-lg font-bold text-slate-900 mb-1">Buat Password Baru</h2>
            <p className="text-sm text-slate-500 mb-5">
              Masukkan password baru untuk akun Anda.
            </p>
            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Baru *
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Minimal 6 karakter"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 px-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((visible) => !visible)}
                    aria-label={showNewPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                    aria-pressed={showNewPassword}
                    className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-sky-500"
                  >
                    {showNewPassword ? (
                      <EyeOff aria-hidden="true" className="w-4 h-4" />
                    ) : (
                      <Eye aria-hidden="true" className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Password Baru *
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ulangi password baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 px-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                    aria-pressed={showConfirmPassword}
                    className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-sky-500"
                  >
                    {showConfirmPassword ? (
                      <EyeOff aria-hidden="true" className="w-4 h-4" />
                    ) : (
                      <Eye aria-hidden="true" className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || authChecking}
                className="w-full min-h-11 flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm shadow-xs transition cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
              </button>
            </form>
          </>
        ) : activeMode === 'forgot_password' ? (
          <>
            <h2 className="text-lg font-bold text-slate-900 mb-1">Lupa Password</h2>
            <p className="text-sm text-slate-500 mb-5">
              Kami akan mengirim tautan pemulihan jika email terdaftar.
            </p>
            <form onSubmit={handlePasswordResetRequest} className="space-y-4">
              <div>
                <label htmlFor="recovery-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Akun *
                </label>
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@smkmn.sch.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-11 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm shadow-xs transition cursor-pointer"
              >
                {loading ? 'Mengirim...' : 'Kirim Tautan Pemulihan'}
              </button>
              <button
                type="button"
                onClick={() => setSubMode('login')}
                className="w-full min-h-11 text-sky-600 hover:underline font-medium text-sm py-2"
              >
                Kembali ke login
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                placeholder="nama@smkmn.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password *
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((visible) => !visible)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showLoginPassword}
                  className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-sky-500"
                >
                  {showLoginPassword ? (
                    <EyeOff aria-hidden="true" className="w-4 h-4" />
                  ) : (
                    <Eye aria-hidden="true" className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubMode('forgot_password')}
              className="inline-flex min-h-11 items-center text-sm text-sky-600 hover:underline font-medium"
            >
              Lupa password?
            </button>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-11 flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm shadow-xs transition cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Memproses...' : 'Masuk ke Aplikasi'}
            </button>
            <a
              href="/?form=permohonan"
              className="block min-h-11 pt-3 text-center text-sm font-medium text-sky-700 hover:text-sky-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              Guru umum? Ajukan permohonan surat
            </a>
          </form>
        )}
      </div>
    </div>
  );
}
