import { ShieldCheck, FileSpreadsheet, CheckSquare, Sparkles } from 'lucide-react';
import { useState } from 'react';

export function LoginView({
  onSignIn,
  loading,
  error,
}: {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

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
            Memeriksa kesesuaian kode rekening, pagu kegiatan, keseimbangan APBDes, serta
            kunci kesamaan RAB dan RAK 12 bulan untuk pemerintah desa dan pemeriksa kecamatan.
          </p>
        </div>
      </div>

      {/* Right Sign-In Form */}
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

        <div className="max-w-md w-full mx-auto py-12">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#14201B] mb-2 text-balance">
            Masuk ke Ruang Kerja Anggaran
          </h1>
          <p className="text-sm text-[#506159] mb-8 leading-relaxed">
            Gunakan akun Google terdaftar untuk mengelola simulasi APBDes, RAB, RAK, dan
            lembar validasi sesuai kewenangan desa atau kecamatan.
          </p>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#F5C2C2] text-sm text-[#991B1B]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void onSignIn()}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>{loading ? 'Menghubungkan akun...' : 'Masuk dengan Akun Google'}</span>
          </button>

          <div className="mt-10 pt-8 border-t border-[#E5EBE8] space-y-4">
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
                <span className="font-semibold text-[#14201B]">Impor Parameter & Ekspor Laporan:</span>{' '}
                Mendukung unggah Excel/CSV kode rekening dan SHS serta cetak laporan PDF berkop desa.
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
