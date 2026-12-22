import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Save, Upload, Wand2 } from 'lucide-react';
import type {
  ActivityItem,
  RakPlan,
  UserProfile,
  Village,
} from '../types';
import { MONTHS } from '../types';
import { saveRakPlan } from '../services/firestoreService';
import {
  distributeRakByPercentages,
  distributeRakEqually,
  type BudgetSummary,
} from '../utils/budgetEngine';
import {
  downloadRakTemplate,
  exportToExcel,
  parseSpreadsheetFile,
} from '../utils/exportUtils';
import {
  extractErrorMessage,
  formatCompactRupiah,
  formatRupiah,
  parseNumericInput,
} from '../utils/formatters';
import { EmptyState, PageHeader, StatusTag } from './UiPrimitives';

export function RakView({
  user,
  village,
  tahunAnggaran,
  activities,
  rakPlans,
  summary,
  canWrite,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  activities: ActivityItem[];
  rakPlans: RakPlan[];
  summary: BudgetSummary;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [selectedActivityId, setSelectedActivityId] = useState<string>(activities[0]?.id || '');
  const [mode, setMode] = useState<'nominal' | 'persen'>('nominal');
  const [monthValues, setMonthValues] = useState<number[]>(Array(12).fill(0));
  const [percentValues, setPercentValues] = useState<number[]>(Array(12).fill(0));
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedActivityId && activities.length > 0) {
      setSelectedActivityId(activities[0].id);
    }
  }, [activities, selectedActivityId]);

  const activeRak = useMemo(
    () => rakPlans.find((r) => r.activityId === selectedActivityId) || null,
    [rakPlans, selectedActivityId]
  );

  const activeActStats = useMemo(
    () => summary.perKegiatan.find((k) => k.activityId === selectedActivityId) || null,
    [summary.perKegiatan, selectedActivityId]
  );

  useEffect(() => {
    if (activeRak) {
      const vals = MONTHS.map((m) => Math.round(Number(activeRak[m.key] || 0)));
      setMonthValues(vals);
      const tot = vals.reduce((a, b) => a + b, 0);
      setPercentValues(
        tot > 0 ? vals.map((v) => Number(((v / tot) * 100).toFixed(1))) : Array(12).fill(0)
      );
    } else {
      setMonthValues(Array(12).fill(0));
      setPercentValues(Array(12).fill(0));
    }
  }, [activeRak, selectedActivityId]);

  const targetRab = activeActStats?.rab || 0;
  const draftTotalRak = monthValues.reduce((a, b) => a + Math.round(Number(b || 0)), 0);
  const draftDiff = targetRab - draftTotalRak;
  const draftStatus: 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH' =
    draftDiff === 0 ? 'SESUAI' : draftDiff > 0 ? 'RAK KURANG' : 'RAK LEBIH';

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih desa sebelum menyusun RAK."
      />
    );
  }

  if (activities.length === 0) {
    return (
      <div>
        <PageHeader
          title={`Rencana Anggaran Kas (RAK) · TA ${tahunAnggaran}`}
          subtitle="Pembagian rencana penarikan anggaran ke dalam 12 bulan dengan validasi ketat Total RAB = Total RAK."
        />
        <EmptyState
          title="Belum Ada Kegiatan"
          description="Tambahkan kegiatan dan rincian RAB terlebih dahulu agar Anda dapat menyusun jadwal penarikan kas 12 bulan."
        />
      </div>
    );
  }

  const handleAutoEqual = () => {
    const vals = distributeRakEqually(targetRab);
    setMonthValues(vals);
    setPercentValues(vals.map((v) => (targetRab > 0 ? Number(((v / targetRab) * 100).toFixed(1)) : 0)));
  };

  const handleApplyPercent = () => {
    const vals = distributeRakByPercentages(targetRab, percentValues);
    setMonthValues(vals);
  };

  const handleSave = async () => {
    if (!selectedActivityId) return;
    setSaving(true);
    try {
      await saveRakPlan(
        user,
        village.id,
        selectedActivityId,
        tahunAnggaran,
        monthValues,
        activeRak?.id
      );
      await onRefresh();
      notify('success', 'Rencana Anggaran Kas (RAK) berhasil disimpan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const rows = await parseSpreadsheetFile(file);
      let imported = 0;
      for (const r of rows) {
        const kode = String(r.kodeKegiatan || r.KodeKegiatan || '').trim();
        const act = activities.find((a) => a.kodeKegiatan === kode);
        if (!act) continue;
        const vals = MONTHS.map((m) =>
          Math.max(0, Math.round(parseNumericInput(String(r[m.label] || r[m.short] || r[m.key] || 0))))
        );
        const ex = rakPlans.find((p) => p.activityId === act.id);
        await saveRakPlan(user, village.id, act.id, tahunAnggaran, vals, ex?.id);
        imported++;
      }
      await onRefresh();
      notify('success', `Berhasil mengimpor ${imported} jadwal RAK dari Excel.`);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExport = () => {
    const actMap = new Map(activities.map((a) => [a.id, a]));
    exportToExcel(
      `RAK_${village.namaDesa.replace(/\s+/g, '_')}_TA${tahunAnggaran}.xlsx`,
      'RAK',
      summary.perKegiatan.map((k) => {
        const rak = rakPlans.find((p) => p.activityId === k.activityId);
        const obj: Record<string, unknown> = {
          KodeKegiatan: actMap.get(k.activityId)?.kodeKegiatan || k.kodeKegiatan,
          NamaKegiatan: k.namaKegiatan,
          TotalRAB: k.rab,
        };
        MONTHS.forEach((m) => {
          obj[m.label] = rak ? rak[m.key] : 0;
        });
        obj.TotalRAK = k.rak;
        obj.Selisih = k.selisihRabRak;
        obj.Status = k.statusRabRak;
        return obj;
      })
    );
  };

  const chartData = MONTHS.map((m, idx) => ({
    name: m.short,
    nominal: monthValues[idx] || 0,
  }));

  return (
    <div>
      <PageHeader
        title={`Rencana Anggaran Kas (RAK) · TA ${tahunAnggaran}`}
        subtitle="Validasi wajib SISKEUDES 2.0.9.1: Total RAB harus sama persis dengan Total RAK (Selisih = Rp0)."
        actions={
          <>
            <button
              type="button"
              onClick={downloadRakTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Template
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Excel
            </button>
            {canWrite && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleImport(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor Excel
                </button>
              </>
            )}
          </>
        }
      />

      {/* Global RAB vs RAK Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Total RAB Desa</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.totalBelanjaRab)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Total RAK Tersimpan</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.totalRak)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Selisih (RAB − RAK)</p>
          <p
            className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
              summary.selisihRabRak === 0 ? 'text-[#14532D]' : 'text-[#991B1B]'
            }`}
          >
            {formatRupiah(summary.selisihRabRak)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4 flex flex-col justify-between">
          <p className="text-xs text-[#506159]">Status Keseluruhan</p>
          <div className="mt-2">
            <StatusTag status={summary.statusRabRak} />
          </div>
        </div>
      </div>

      {/* Activity Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white border border-[#DCE3DF] rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4 pb-4 border-b border-[#E7ECE9]">
            <div className="flex-1">
              <label className="block text-xs font-medium text-[#506159] mb-1">
                Pilih Kegiatan yang Diatur
              </label>
              <select
                value={selectedActivityId}
                onChange={(e) => setSelectedActivityId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {summary.perKegiatan.map((k) => (
                  <option key={k.activityId} value={k.activityId}>
                    {k.kodeKegiatan} - {k.namaKegiatan} ({k.statusRabRak})
                  </option>
                ))}
              </select>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#E7ECE9] rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setMode('nominal')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  mode === 'nominal' ? 'bg-white text-[#14201B]' : 'text-[#506159]'
                }`}
              >
                Nominal (Rp)
              </button>
              <button
                type="button"
                onClick={() => setMode('persen')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  mode === 'persen' ? 'bg-white text-[#14201B]' : 'text-[#506159]'
                }`}
              >
                Persentase (%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-5">
            {MONTHS.map((m, idx) => (
              <div key={m.key}>
                <label className="block text-[11px] font-medium text-[#506159] mb-1">
                  {m.label}
                </label>
                {mode === 'nominal' ? (
                  <input
                    type="number"
                    min={0}
                    disabled={!canWrite}
                    value={monthValues[idx]}
                    onChange={(e) => {
                      const next = [...monthValues];
                      next[idx] = Math.max(0, Math.round(Number(e.target.value || 0)));
                      setMonthValues(next);
                    }}
                    className="w-full px-2.5 py-2 text-xs border border-[#CBD5D0] rounded-lg font-mono tabular-nums text-right"
                  />
                ) : (
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      disabled={!canWrite}
                      value={percentValues[idx]}
                      onChange={(e) => {
                        const next = [...percentValues];
                        next[idx] = Math.max(0, Number(e.target.value || 0));
                        setPercentValues(next);
                      }}
                      className="w-full pl-2.5 pr-6 py-2 text-xs border border-[#CBD5D0] rounded-lg font-mono tabular-nums text-right"
                    />
                    <span className="text-[11px] text-[#60726A] absolute right-2 top-1/2 -translate-y-1/2">
                      %
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Draft Check Footer */}
          <div className="p-4 rounded-lg bg-[#F9FBFA] border border-[#DCE3DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div>
                <span className="block text-[#506159]">Target RAB Kegiatan</span>
                <span className="font-mono tabular-nums font-semibold text-[#14201B]">
                  {formatRupiah(targetRab)}
                </span>
              </div>
              <div>
                <span className="block text-[#506159]">Total RAK (Draft)</span>
                <span className="font-mono tabular-nums font-semibold text-[#14201B]">
                  {formatRupiah(draftTotalRak)}
                </span>
              </div>
              <div>
                <span className="block text-[#506159]">Selisih / Sisa</span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    draftDiff === 0 ? 'text-[#14532D]' : 'text-[#991B1B]'
                  }`}
                >
                  {formatRupiah(draftDiff)}
                </span>
              </div>
              <StatusTag status={draftStatus} />
            </div>

            {canWrite && (
              <div className="flex flex-wrap items-center gap-2">
                {mode === 'persen' ? (
                  <button
                    type="button"
                    onClick={handleApplyPercent}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Terapkan %
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAutoEqual}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Bagi Rata 12 Bln
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan RAK'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Chart */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Grafik Penarikan Kegiatan
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Distribusi bulanan sesuai angka pada formulir
          </p>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE8" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#506159' }} />
                <YAxis
                  tick={{ fontSize: 10, fill: '#506159' }}
                  tickFormatter={(v) => formatCompactRupiah(Number(v)).replace('Rp', '')}
                  width={48}
                />
                <Tooltip
                  formatter={(v) => formatRupiah(Number(v))}
                  contentStyle={{ borderRadius: 8, borderColor: '#DCE3DF', fontSize: 12 }}
                />
                <Bar dataKey="nominal" name="RAK" fill="#14452F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recap Table per Activity */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE3DF]">
          <h3 className="text-sm font-semibold text-[#14201B]">
            Rekapitulasi Kesesuaian RAB dan RAK per Kegiatan
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Kegiatan</th>
                <th className="px-4 py-3 text-right">Total RAB</th>
                <th className="px-4 py-3 text-right">Total RAK</th>
                <th className="px-4 py-3 text-right">Selisih (RAB − RAK)</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {summary.perKegiatan.map((k) => (
                <tr
                  key={k.activityId}
                  onClick={() => setSelectedActivityId(k.activityId)}
                  className={`cursor-pointer ${
                    k.activityId === selectedActivityId
                      ? 'bg-[#ECF6F0]/60'
                      : 'hover:bg-[#F9FBFA]'
                  }`}
                >
                  <td className="px-4 py-3 text-xs font-mono text-[#14201B] whitespace-nowrap">
                    {k.kodeKegiatan}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-[#14201B]">{k.namaKegiatan}</td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                    {formatRupiah(k.rab)}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                    {formatRupiah(k.rak)}
                  </td>
                  <td
                    className={`px-4 py-3 text-xs font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                      k.selisihRabRak === 0 ? 'text-[#14532D]' : 'text-[#991B1B]'
                    }`}
                  >
                    {formatRupiah(k.selisihRabRak)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusTag status={k.statusRabRak} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
