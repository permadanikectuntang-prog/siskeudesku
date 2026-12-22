import React, { useState } from 'react';
import {
  CheckSquare,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { normalizeVillageSlug } from '../utils/authHelpers';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterVillagePayload {
  namaDesa: string;
  kodeDesa: string;
  namaKecamatan: string;
  namaKabupaten: string;
}

export function LoginView({
  onLogin,
  onRegister,
  loading,
  error,
  onClearError,
}: {
  onLogin: (payload: LoginPayload) => Promise<void>;
  onRegister: (payload: RegisterVillagePayload) => Promise<void>;
  loading: boolean;
  error: string;
  onClearError: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [imgFailed, setImgFailed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [regNamaDesa, setRegNamaDesa] = useState('');
  const [regKodeDesa, setRegKodeDesa] = useState('');
  const [regKecamatan, setRegKecamatan] = useState('Kecamatan Bringin');
  const [regKabupaten, setRegKabupaten] = useState('Kabupaten Semarang');

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    onClearError();
    setShowPassword(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;
    await onLogin({ username: username.trim(), password: password.trim() });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regNamaDesa.trim() || !regKodeDesa.trim()) return;
    await onRegister({
      namaDesa: regNamaDesa.trim(),
      kodeDesa: regKodeDesa.trim(),
      namaKecamatan: regKecamatan.trim() || 'Kecamatan Bringin',
      namaKabupaten: regKabupaten.trim() || 'Kabupaten Semarang',
    });
  };

  const previewSlug = normalizeVillageSlug(mode === 'login' ? username : regNamaDesa);

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex items-stretch">
      {/* Left civic panel with Balai Desa photo */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-[#14452F]">
        {!imgFailed && (
          <img
            src="/src/assets/images/login_balai_desa_1797948338697.jpg"
            alt="Balai Desa modern di lingkungan hijau"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B291C]/90 via-[#0B291C]/45 to-[#0B291C]/20" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="text-xs font-medium tracking-wide text-[#CFE4D8] mb-2">
            Aplikasi Pendamping SISKEUDES Versi 2.0.9.1
          </p>
          <h2 className="text-3xl font-semibold tracking-tight leading-tight max-w-lg mb-3 text-balance">
            Simulasi, Pemeriksaan, dan Validasi Anggaran Desa Sebelum Input Resmi
          </h2>
          <p className="text-sm text-[#DCEAE2] max-w-lg leading-relaxed">
            Masuk menggunakan Nama Desa sebagai username dan Kode Desa sebagai password
            untuk memeriksa kode rekening, pagu kegiatan, RAB, dan keseimbangan RAK 12 bulan.
          </p>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white lg:border-l border-[#DCE3DF]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#14452F] text-white flex items-center justify-center font-semibold text-sm">
              EA
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-[#14201B]">
                E-ANGGARAN DESA
              </span>
              <span className="block text-[11px] text-[#506159]">
                Simulator APBDesa
              </span>
            </div>
          </div>
          <span className="text-xs text-[#506159] font-mono tabular-nums">TA 2026 / 2027</span>
        </div>

        <div className="max-w-md w-full mx-auto py-8">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#14201B] mb-2 text-balance">
            {mode === 'login' ? 'Masuk Akun Desa' : 'Daftar Akun Desa Baru'}
          </h1>
          <p className="text-sm text-[#506159] mb-6 leading-relaxed">
            {mode === 'login'
              ? 'Gunakan Nama Desa sebagai user dan Kode Desa sebagai password.'
              : 'Daftarkan desa Anda sekali agar dapat langsung login menggunakan Nama Desa dan Kode Desa.'}
          </p>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#E7ECE9] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#14201B]'
                  : 'text-[#506159] hover:text-[#14201B]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#14201B]'
                  : 'text-[#506159] hover:text-[#14201B]'
              }`}
            >
              Daftar Desa Baru
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#F5C2C2] text-xs text-[#991B1B] leading-relaxed">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-medium text-[#42524B] mb-1.5"
                >
                  User (Nama Desa)
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: Bringin atau Desa Bringin"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
                />
                {previewSlug && !username.includes('@') && (
                  <p className="text-[11px] text-[#60726A] mt-1 font-mono">
                    ID Akun: {previewSlug}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#42524B] mb-1.5"
                >
                  Password (Kode Desa)
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contoh: 3322.14.2001 atau 3322142001"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#60726A] hover:text-[#14201B]"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !username.trim() || !password.trim()}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Memeriksa akun...' : 'Masuk ke Aplikasi'}</span>
              </button>

              <p className="text-xs text-center text-[#506159] pt-1">
                Belum pernah masuk?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#14452F] hover:underline cursor-pointer"
                >
                  Daftarkan Desa Baru
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reg-desa"
                  className="block text-xs font-medium text-[#42524B] mb-1"
                >
                  Nama Desa (User Login) *
                </label>
                <input
                  id="reg-desa"
                  type="text"
                  required
                  value={regNamaDesa}
                  onChange={(e) => setRegNamaDesa(e.target.value)}
                  placeholder="Contoh: Bringin"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-kode"
                  className="block text-xs font-medium text-[#42524B] mb-1"
                >
                  Kode Desa (Password Login, min. 6 karakter) *
                </label>
                <div className="relative">
                  <input
                    id="reg-kode"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={regKodeDesa}
                    onChange={(e) => setRegKodeDesa(e.target.value)}
                    placeholder="Contoh: 3322.14.2001"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#60726A] hover:text-[#14201B]"
                    aria-label={showPassword ? 'Sembunyikan kode desa' : 'Tampilkan kode desa'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#42524B] mb-1">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    value={regKecamatan}
                    onChange={(e) => setRegKecamatan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:border-[#14452F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#42524B] mb-1">
                    Kabupaten
                  </label>
                  <input
                    type="text"
                    value={regKabupaten}
                    onChange={(e) => setRegKabupaten(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:border-[#14452F]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !regNamaDesa.trim() || regKodeDesa.trim().length < 6}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{loading ? 'Mendaftarkan desa...' : 'Daftar & Masuk'}</span>
              </button>

              <p className="text-[11px] text-[#60726A] flex items-start gap-1.5 leading-relaxed">
                <KeyRound className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#14452F]" />
                <span>
                  Data desa otomatis dibuat setelah registrasi. Gunakan Nama Desa &amp; Kode Desa
                  yang sama saat login berikutnya.
                </span>
              </p>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-[#E5EBE8] space-y-3">
            <div className="flex items-start gap-3">
              <CheckSquare className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#506159] leading-relaxed">
                <span className="font-semibold text-[#14201B]">Penguncian RAB dan RAK:</span>{' '}
                Deteksi otomatis selisih penarikan 12 bulan sesuai aturan SISKEUDES 2.0.9.1.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#506159] leading-relaxed">
                <span className="font-semibold text-[#14201B]">Impor &amp; Ekspor Lengkap:</span>{' '}
                Unggah Excel/CSV kode rekening dan SHS serta cetak PDF berkop desa.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#506159] leading-relaxed">
                <span className="font-semibold text-[#14201B]">Telaah AI Terukur:</span>{' '}
                Membantu memeriksa potensi duplikasi, kewajaran harga, dan kesesuaian uraian belanja.
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#60726A] border-t border-[#E5EBE8] pt-4">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#14452F]" />
          <span>
            Catatan: Aplikasi ini adalah alat simulasi pendamping dan bukan aplikasi resmi pemerintah / SISKEUDES.
          </span>
        </div>
      </div>
    </div>
  );
}
