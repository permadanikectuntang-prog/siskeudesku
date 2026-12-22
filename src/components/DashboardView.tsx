import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Plus,
} from 'lucide-react';
import type {
  ActivityItem,
  MenuKey,
  PackageItem,
  RabItem,
  Village,
} from '../types';
import type { BudgetSummary } from '../utils/budgetEngine';
import type { ValidationReport } from '../utils/validationEngine';
import { formatCompactRupiah, formatRupiah } from '../utils/formatters';
import { EmptyState, PageHeader, StatusTag } from './UiPrimitives';

const CHART_COLORS = ['#14452F', '#2F6F4E', '#4F8A6B', '#7BA88F', '#B5CABE'];
const SOURCE_COLORS = ['#14452F', '#1D4ED8', '#B45309', '#6D28D9', '#0F766E', '#64748B'];

export function DashboardView({
  village,
  tahunAnggaran,
  summary,
  validation,
  activities,
  packages,
  rabItems,
  onNavigate,
  onLoadSample,
  canWrite,
  seeding,
}: {
  village: Village | null;
  tahunAnggaran: number;
  summary: BudgetSummary;
  validation: ValidationReport;
  activities: ActivityItem[];
  packages: PackageItem[];
  rabItems: RabItem[];
  onNavigate: (menu: MenuKey) => void;
  onLoadSample: () => Promise<void>;
  canWrite: boolean;
  seeding: boolean;
}) {
  if (!village) {
    return (
      <div>
        <PageHeader
          title="Dashboard Simulasi APBDes"
          subtitle="Pilih atau tambahkan data desa terlebih dahulu untuk mulai menyusun dan memvalidasi anggaran."
        />
        <EmptyState
          title="Belum Ada Data Desa Terpilih"
          description="Tambahkan identitas kabupaten, kecamatan, desa, dan perangkat keuangan desa Anda untuk membuka seluruh modul penganggaran, RAB, RAK, dan laporan."
          action={
            <button
              type="button"
              onClick={() => onNavigate('data_desa')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Buka Data Desa
            </button>
          }
        />
      </div>
    );
  }

  const hasData = activities.length > 0 || summary.totalPendapatan > 0 || rabItems.length > 0;

  const bidangChartData = summary.perBidang
    .filter((b) => b.rab > 0 || b.pagu > 0)
    .map((b) => ({
      name: `Bidang ${b.kode}`,
      fullName: b.nama,
      rab: b.rab,
      pagu: b.pagu,
    }));

  const kegiatanCompareData = summary.perKegiatan.slice(0, 6).map((k) => ({
    name: k.kodeKegiatan,
    fullName: k.namaKegiatan,
    RAB: k.rab,
    RAK: k.rak,
  }));

  return (
    <div>
      <PageHeader
        title={`Ringkasan APBDes · ${village.namaDesa}`}
        subtitle={`${village.namaKecamatan} · ${village.namaKabupaten} · Tahun Anggaran ${tahunAnggaran} · Pendamping SISKEUDES 2.0.9.1`}
        actions={
          <>
            {canWrite && !hasData && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onLoadSample()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Memuat...' : 'Muat Data Simulasi'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('validasi')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              Periksa Validasi
            </button>
          </>
        }
      />

      {/* Siskeudes 2.0.9.1 Lock Banner */}
      <div
        className={`mb-6 p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          validation.layakInputSiskeudes
            ? 'bg-[#ECF6F0] border-[#BBDDC8] text-[#14532D]'
            : summary.selisihRabRak !== 0 && validation.lockRakValidation
            ? 'bg-[#FEF2F2] border-[#F5C2C2] text-[#991B1B]'
            : 'bg-[#FFFBEB] border-[#F3D999] text-[#92400E]'
        }`}
      >
        <div className="flex items-start gap-3">
          {validation.layakInputSiskeudes ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-semibold">
              {validation.layakInputSiskeudes
                ? 'Status: LAYAK untuk persiapan input SISKEUDES 2.0.9.1'
                : summary.selisihRabRak !== 0 && validation.lockRakValidation
                ? `Status: BELUM LAYAK — Selisih RAB dan RAK terdeteksi (${summary.statusRabRak} ${formatRupiah(Math.abs(summary.selisihRabRak))})`
                : `Status: ${validation.overallStatus} (${validation.counts.perluPerbaikan} perlu perbaikan · ${validation.counts.perluVerifikasi} perlu verifikasi)`}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              Penguncian RAB vs RAK: {validation.lockRakValidation ? 'Aktif' : 'Nonaktif'} · Valid:{' '}
              {validation.counts.valid} · Perlu Perbaikan: {validation.counts.perluPerbaikan} · Perlu
              Verifikasi: {validation.counts.perluVerifikasi}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onNavigate(summary.selisihRabRak !== 0 ? 'rak' : 'validasi')
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {summary.selisihRabRak !== 0 ? 'Sesuaikan RAK' : 'Lihat Detail Validasi'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <p className="text-xs text-[#506159] mb-1">Total Pendapatan</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14201B]">
            {formatRupiah(summary.totalPendapatan)}
          </p>
          <p className="text-[11px] text-[#60726A] mt-2">
            PAD {formatCompactRupiah(summary.padTotal)} · Transfer{' '}
            {formatCompactRupiah(summary.transferTotal)}
          </p>
        </div>

        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <p className="text-xs text-[#506159] mb-1">Total Belanja (RAB)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14201B]">
            {formatRupiah(summary.totalBelanjaRab)}
          </p>
          <p className="text-[11px] text-[#60726A] mt-2">
            Pagu Kegiatan {formatCompactRupiah(summary.totalPaguKegiatan)}
          </p>
        </div>

        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <p className="text-xs text-[#506159] mb-1">Total RAK (12 Bulan)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14201B]">
            {formatRupiah(summary.totalRak)}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <StatusTag status={summary.statusRabRak} />
            {summary.selisihRabRak !== 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[#991B1B]">
                {formatCompactRupiah(Math.abs(summary.selisihRabRak))}
              </span>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <p className="text-xs text-[#506159] mb-1">Pembiayaan Netto / Sisa Anggaran</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14201B]">
            {formatRupiah(summary.sisaAnggaran)}
          </p>
          <p className="text-[11px] text-[#60726A] mt-2">
            Pembiayaan Netto: {formatCompactRupiah(summary.pembiayaanNetto)}
          </p>
        </div>
      </div>

      {/* Compact Counts Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#DCE3DF] border border-[#DCE3DF] rounded-xl overflow-hidden mb-6">
        <button
          type="button"
          onClick={() => onNavigate('kegiatan')}
          className="bg-white p-4 text-left hover:bg-[#F9FBFA] transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#506159]">Jumlah Kegiatan</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-0.5">
            {activities.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('paket')}
          className="bg-white p-4 text-left hover:bg-[#F9FBFA] transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#506159]">Jumlah Paket Kegiatan</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-0.5">
            {packages.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('rab')}
          className="bg-white p-4 text-left hover:bg-[#F9FBFA] transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#506159]">Rincian Belanja (RAB)</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-0.5">
            {rabItems.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('validasi')}
          className="bg-white p-4 text-left hover:bg-[#F9FBFA] transition-colors cursor-pointer"
        >
          <p className="text-xs text-[#506159]">Status Validasi</p>
          <div className="mt-1">
            <StatusTag status={validation.overallStatus} />
          </div>
        </button>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white border border-[#DCE3DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Distribusi Anggaran Kas (RAK) per Bulan
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Rencana penarikan dana dari Januari hingga Desember TA {tahunAnggaran}
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.perBulan} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE8" vertical={false} />
                <XAxis dataKey="short" tick={{ fontSize: 11, fill: '#506159' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#506159' }}
                  tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp', '')}
                  width={56}
                />
                <Tooltip
                  formatter={(v) => formatRupiah(Number(v))}
                  labelFormatter={(l) => `Bulan ${l}`}
                  contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                />
                <Bar dataKey="rak" name="Alokasi RAK" fill="#14452F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Komposisi Sumber Dana
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Proporsi belanja berdasarkan sumber dana RAB
          </p>
          {summary.perSumberDana.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#60726A]">
              Belum ada rincian RAB.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.perSumberDana}
                    dataKey="jumlah"
                    nameKey="sumberDana"
                    cx="50%"
                    cy="48%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {summary.perSumberDana.map((_, idx) => (
                      <Cell key={idx} fill={SOURCE_COLORS[idx % SOURCE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatRupiah(Number(v))}
                    contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Komposisi Belanja per Bidang
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Perbandingan Pagu dan Total RAB pada 5 Bidang resmi
          </p>
          {bidangChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#60726A]">
              Belum ada kegiatan.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bidangChartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#506159' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#506159' }}
                    tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp', '')}
                    width={56}
                  />
                  <Tooltip
                    formatter={(v) => formatRupiah(Number(v))}
                    contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="pagu" name="Pagu" fill="#B5CABE" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="rab" name="Total RAB" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Perbandingan RAB dan RAK per Kegiatan
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Menampilkan hingga 6 kegiatan pertama untuk mendeteksi selisih cepat
          </p>
          {kegiatanCompareData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#60726A]">
              Belum ada data RAB/RAK kegiatan.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={kegiatanCompareData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#506159' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#506159' }}
                    tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp', '')}
                    width={56}
                  />
                  <Tooltip
                    formatter={(v) => formatRupiah(Number(v))}
                    contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="RAB" fill="#14452F" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="RAK" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Findings Table */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE3DF] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#14201B]">
              Ringkasan Hasil Pemeriksaan Otomatis
            </h3>
            <p className="text-xs text-[#506159] mt-0.5">
              Prioritas temuan sebelum dilakukan penginputan ke SISKEUDES 2.0.9.1
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('validasi')}
            className="text-xs font-semibold text-[#14452F] hover:underline whitespace-nowrap cursor-pointer"
          >
            Semua temuan ({validation.findings.length})
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-4 py-3">Pemeriksaan</th>
                <th className="px-4 py-3">Komponen</th>
                <th className="px-4 py-3 text-right">Nilai</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {validation.findings.slice(0, 6).map((f) => (
                <tr key={f.id} className="hover:bg-[#F9FBFA]">
                  <td className="px-4 py-3 text-xs font-medium text-[#14201B] whitespace-nowrap">
                    {f.jenisPemeriksaan}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#14201B]">{f.komponen}</td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-[#14201B] whitespace-nowrap">
                    {formatRupiah(f.nilaiAnggaran)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusTag status={f.hasil} />
                  </td>
                  <td className="px-4 py-3 text-xs text-[#506159] max-w-md">{f.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
