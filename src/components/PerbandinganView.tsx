import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RefreshCw } from 'lucide-react';
import type { Village } from '../types';
import { loadVillageBudgetData } from '../services/firestoreService';
import { computeBudgetSummary, type BudgetSummary } from '../utils/budgetEngine';
import { exportToExcel } from '../utils/exportUtils';
import { formatCompactRupiah, formatRupiah } from '../utils/formatters';
import { EmptyState, PageHeader, SkeletonTable, StatusTag } from './UiPrimitives';

interface VillageComparisonRow {
  village: Village;
  summary: BudgetSummary;
  activityCount: number;
}

export function PerbandinganView({
  villages,
  tahunAnggaran,
  notify,
}: {
  villages: Village[];
  tahunAnggaran: number;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [rows, setRows] = useState<VillageComparisonRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadComparison = async () => {
    if (villages.length === 0) return;
    setLoading(true);
    try {
      const results = await Promise.all(
        villages.slice(0, 12).map(async (v) => {
          const data = await loadVillageBudgetData(v.id, tahunAnggaran);
          const summary = computeBudgetSummary(
            data.incomes,
            data.financings,
            data.activities,
            data.packages,
            data.rabItems,
            data.rakPlans
          );
          return {
            village: v,
            summary,
            activityCount: data.activities.length,
          };
        })
      );
      setRows(results);
    } catch {
      notify('error', 'Gagal memuat perbandingan antar desa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [villages.length, tahunAnggaran]);

  if (villages.length === 0) {
    return (
      <EmptyState
        title="Belum Ada Data Desa untuk Dibandingkan"
        description="Tambahkan beberapa desa pada modul Data Desa agar admin kecamatan dapat membandingkan APBDes antar desa pada tahun anggaran yang sama."
      />
    );
  }

  const chartData = rows.map((r) => ({
    name: r.village.namaDesa.replace(/^Desa\s+/i, ''),
    Pendapatan: r.summary.totalPendapatan,
    Belanja: r.summary.totalBelanjaRab,
    RAK: r.summary.totalRak,
  }));

  const handleExport = () => {
    exportToExcel(
      `Perbandingan_Desa_TA${tahunAnggaran}.xlsx`,
      'Perbandingan',
      rows.map((r) => ({
        KodeDesa: r.village.kodeDesa,
        NamaDesa: r.village.namaDesa,
        Kecamatan: r.village.namaKecamatan,
        TahunAnggaran: tahunAnggaran,
        TotalPendapatan: r.summary.totalPendapatan,
        TotalBelanjaRAB: r.summary.totalBelanjaRab,
        TotalRAK: r.summary.totalRak,
        SelisihRAB_RAK: r.summary.selisihRabRak,
        StatusRAB_RAK: r.summary.statusRabRak,
        JumlahKegiatan: r.activityCount,
        PersentaseSerapanRencana:
          r.summary.totalPendapatan > 0
            ? Number(((r.summary.totalBelanjaRab / r.summary.totalPendapatan) * 100).toFixed(1))
            : 0,
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title={`Perbandingan Anggaran Antar Desa · TA ${tahunAnggaran}`}
        subtitle="Pantau dan bandingkan pendapatan, belanja per bidang, kegiatan, dan kepatuhan RAB vs RAK antar desa dalam tahun anggaran yang sama."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadComparison()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Rekap Excel
            </button>
          </>
        }
      />

      {loading ? (
        <SkeletonTable rows={4} />
      ) : (
        <>
          <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 mb-6">
            <h3 className="text-sm font-semibold text-[#14201B] mb-1">
              Grafik Perbandingan Pendapatan, Belanja RAB, dan RAK
            </h3>
            <p className="text-xs text-[#506159] mb-4">Tahun Anggaran {tahunAnggaran}</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#506159' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#506159' }}
                    tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp', '')}
                    width={58}
                  />
                  <Tooltip
                    formatter={(v) => formatRupiah(Number(v))}
                    contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Pendapatan" fill="#4F8A6B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Belanja" fill="#14452F" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="RAK" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                    <th className="px-4 py-3">Desa</th>
                    <th className="px-4 py-3 text-right">Pendapatan</th>
                    <th className="px-4 py-3 text-right">Belanja RAB</th>
                    <th className="px-4 py-3 text-right">Total RAK</th>
                    <th className="px-4 py-3 text-right">Jml Keg</th>
                    <th className="px-4 py-3 text-right">% Rencana</th>
                    <th className="px-4 py-3">Status RAK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7ECE9]">
                  {rows.map((r) => {
                    const pct =
                      r.summary.totalPendapatan > 0
                        ? (r.summary.totalBelanjaRab / r.summary.totalPendapatan) * 100
                        : 0;
                    return (
                      <tr key={r.village.id} className="hover:bg-[#F9FBFA]">
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-[#14201B]">{r.village.namaDesa}</p>
                          <p className="text-[11px] font-mono text-[#60726A]">{r.village.kodeDesa}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                          {formatRupiah(r.summary.totalPendapatan)}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-right font-medium whitespace-nowrap">
                          {formatRupiah(r.summary.totalBelanjaRab)}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                          {formatRupiah(r.summary.totalRak)}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-right">
                          {r.activityCount}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-right">
                          {pct.toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusTag status={r.summary.statusRabRak} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
