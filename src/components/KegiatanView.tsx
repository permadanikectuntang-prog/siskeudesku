import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ActivityItem,
  MenuKey,
  ParameterItem,
  UserProfile,
  Village,
} from '../types';
import { BIDANG_RESMI } from '../types';
import { deleteActivity, saveActivity } from '../services/firestoreService';
import type { BudgetSummary } from '../utils/budgetEngine';
import {
  downloadActivityTemplate,
  exportToExcel,
  parseSpreadsheetFile,
} from '../utils/exportUtils';
import { extractErrorMessage, formatRupiah, parseNumericInput } from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader, StatusTag } from './UiPrimitives';

export function KegiatanView({
  mode = 'kegiatan',
  user,
  village,
  tahunAnggaran,
  activities,
  parameters,
  summary,
  canWrite,
  onRefresh,
  onNavigate,
  onPrintBelanja,
  notify,
}: {
  mode?: 'belanja' | 'kegiatan';
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  activities: ActivityItem[];
  parameters: ParameterItem[];
  summary: BudgetSummary;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (menu: MenuKey, activityId?: string) => void;
  onPrintBelanja?: () => void;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [filterBidang, setFilterBidang] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ActivityItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityItem | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    kodeBidang: '02',
    namaBidang: BIDANG_RESMI[1].nama as string,
    kodeSubbidang: '02.03',
    namaSubbidang: 'Sub Bidang Pekerjaan Umum dan Penataan Ruang',
    kodeKegiatan: '',
    namaKegiatan: '',
    lokasi: '',
    waktuPelaksanaan: '',
    pelaksana: '',
    keluaran: '',
    pagu: 0,
    sumberDana: 'DDS',
  });

  const sumberDanaOptions = useMemo(() => {
    const fromParams = parameters.filter((p) => p.jenis === 'sumber_dana').map((p) => p.kode);
    return fromParams.length > 0 ? fromParams : ['DDS', 'ADD', 'PAD', 'PBH', 'PBP', 'PBK'];
  }, [parameters]);

  const actStatsMap = useMemo(
    () => new Map(summary.perKegiatan.map((k) => [k.activityId, k])),
    [summary.perKegiatan]
  );

  const filtered = useMemo(() => {
    if (filterBidang === 'ALL') return activities;
    return activities.filter((a) => a.kodeBidang === filterBidang);
  }, [activities, filterBidang]);

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih atau menambahkan desa."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm({
      kodeBidang: '02',
      namaBidang: BIDANG_RESMI[1].nama,
      kodeSubbidang: '02.03',
      namaSubbidang: '',
      kodeKegiatan: '',
      namaKegiatan: '',
      lokasi: '',
      waktuPelaksanaan: '3 Bulan',
      pelaksana: 'TPK Desa',
      keluaran: '',
      pagu: 0,
      sumberDana: sumberDanaOptions[0] || 'DDS',
    });
    setShowForm(true);
  };

  const openEdit = (a: ActivityItem) => {
    setEditing(a);
    setForm({
      kodeBidang: a.kodeBidang,
      namaBidang: a.namaBidang,
      kodeSubbidang: a.kodeSubbidang,
      namaSubbidang: a.namaSubbidang,
      kodeKegiatan: a.kodeKegiatan,
      namaKegiatan: a.namaKegiatan,
      lokasi: a.lokasi || '',
      waktuPelaksanaan: a.waktuPelaksanaan || '',
      pelaksana: a.pelaksana || '',
      keluaran: a.keluaran || '',
      pagu: a.pagu,
      sumberDana: a.sumberDana,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kodeKegiatan.trim() || !form.namaKegiatan.trim()) {
      notify('error', 'Kode dan nama kegiatan wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await saveActivity(
        user,
        village.id,
        { ...form, tahunAnggaran },
        editing?.id,
        editing || undefined
      );
      await onRefresh();
      setShowForm(false);
      notify('success', editing ? 'Kegiatan berhasil diperbarui.' : 'Kegiatan berhasil ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteActivity(user, village.id, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Kegiatan berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const rows = await parseSpreadsheetFile(file);
      let imported = 0;
      for (const r of rows.slice(0, 50)) {
        const kodeKegiatan = String(r.kodeKegiatan || r.KodeKegiatan || '').trim();
        const namaKegiatan = String(r.namaKegiatan || r.NamaKegiatan || '').trim();
        if (!kodeKegiatan || !namaKegiatan) continue;
        const kodeBidang = String(r.kodeBidang || r.KodeBidang || '02').trim().padStart(2, '0');
        const matchBidang = BIDANG_RESMI.find((b) => b.kode === kodeBidang);
        await saveActivity(user, village.id, {
          kodeBidang,
          namaBidang: String(r.namaBidang || r.NamaBidang || matchBidang?.nama || ''),
          kodeSubbidang: String(r.kodeSubbidang || r.KodeSubbidang || `${kodeBidang}.01`),
          namaSubbidang: String(r.namaSubbidang || r.NamaSubbidang || 'Sub Bidang'),
          kodeKegiatan,
          namaKegiatan,
          lokasi: String(r.lokasi || r.Lokasi || ''),
          waktuPelaksanaan: String(r.waktuPelaksanaan || r.WaktuPelaksanaan || ''),
          pelaksana: String(r.pelaksana || r.Pelaksana || ''),
          keluaran: String(r.keluaran || r.Keluaran || ''),
          pagu: Math.max(0, Math.round(parseNumericInput(String(r.pagu || r.Pagu || 0)))),
          sumberDana: String(r.sumberDana || r.SumberDana || 'DDS').trim(),
          tahunAnggaran,
        });
        imported++;
      }
      await onRefresh();
      notify('success', `Berhasil mengimpor ${imported} kegiatan dari Excel.`);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExport = () => {
    exportToExcel(
      `Kegiatan_${village.namaDesa.replace(/\s+/g, '_')}_TA${tahunAnggaran}.xlsx`,
      'Kegiatan',
      filtered.map((a) => ({
        kodeBidang: a.kodeBidang,
        namaBidang: a.namaBidang,
        kodeSubbidang: a.kodeSubbidang,
        namaSubbidang: a.namaSubbidang,
        kodeKegiatan: a.kodeKegiatan,
        namaKegiatan: a.namaKegiatan,
        lokasi: a.lokasi || '',
        waktuPelaksanaan: a.waktuPelaksanaan || '',
        pelaksana: a.pelaksana || '',
        keluaran: a.keluaran || '',
        pagu: a.pagu,
        sumberDana: a.sumberDana,
        totalRAB: actStatsMap.get(a.id)?.rab || 0,
        totalRAK: actStatsMap.get(a.id)?.rak || 0,
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title={mode === 'belanja' ? `Belanja Desa · TA ${tahunAnggaran}` : `Data Kegiatan · TA ${tahunAnggaran}`}
        subtitle={`${village.namaDesa} — Hierarki Bidang → Subbidang → Kegiatan → Paket Kegiatan → RAB.`}
        actions={
          <>
            <button
              type="button"
              onClick={downloadActivityTemplate}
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
              Excel
            </button>
            {onPrintBelanja && (
              <button
                type="button"
                onClick={onPrintBelanja}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak PDF
              </button>
            )}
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
                  Impor
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Kegiatan
                </button>
              </>
            )}
          </>
        }
      />

      {/* 5 Bidang Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-6">
        {summary.perBidang.map((b) => {
          const active = filterBidang === b.kode;
          return (
            <button
              key={b.kode}
              type="button"
              onClick={() => setFilterBidang(active ? 'ALL' : b.kode)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14452F] text-white border-[#14452F]'
                  : 'bg-white text-[#14201B] border-[#DCE3DF] hover:bg-[#F9FBFA]'
              }`}
            >
              <p className={`text-[11px] font-medium ${active ? 'text-[#CFE4D8]' : 'text-[#506159]'}`}>
                Bidang {b.kode} · {b.kegiatanCount} keg
              </p>
              <p className="text-xs font-medium mt-1 line-clamp-2 min-h-[2rem]">{b.nama}</p>
              <p className="text-sm font-semibold font-mono tabular-nums mt-2">
                {formatRupiah(b.rab)}
              </p>
            </button>
          );
        })}
      </div>

      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Kegiatan Desa' : 'Tambah Kegiatan Desa'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Bidang *</label>
              <select
                value={form.kodeBidang}
                onChange={(e) => {
                  const found = BIDANG_RESMI.find((b) => b.kode === e.target.value);
                  setForm({
                    ...form,
                    kodeBidang: e.target.value,
                    namaBidang: found?.nama || form.namaBidang,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {BIDANG_RESMI.map((b) => (
                  <option key={b.kode} value={b.kode}>
                    {b.kode} - {b.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Sumber Dana *</label>
              <select
                value={form.sumberDana}
                onChange={(e) => setForm({ ...form, sumberDana: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {sumberDanaOptions.map((sd) => (
                  <option key={sd} value={sd}>
                    {sd}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Subbidang *</label>
              <input
                type="text"
                required
                value={form.kodeSubbidang}
                onChange={(e) => setForm({ ...form, kodeSubbidang: e.target.value })}
                placeholder="02.03"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Subbidang *</label>
              <input
                type="text"
                required
                value={form.namaSubbidang}
                onChange={(e) => setForm({ ...form, namaSubbidang: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Kegiatan *</label>
              <input
                type="text"
                required
                value={form.kodeKegiatan}
                onChange={(e) => setForm({ ...form, kodeKegiatan: e.target.value })}
                placeholder="02.03.01"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Kegiatan *</label>
              <input
                type="text"
                required
                value={form.namaKegiatan}
                onChange={(e) => setForm({ ...form, namaKegiatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Pagu Anggaran (Rp) *</label>
              <input
                type="number"
                min={0}
                required
                value={form.pagu}
                onChange={(e) => setForm({ ...form, pagu: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Lokasi</label>
              <input
                type="text"
                value={form.lokasi}
                onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Waktu Pelaksanaan</label>
              <input
                type="text"
                value={form.waktuPelaksanaan}
                onChange={(e) => setForm({ ...form, waktuPelaksanaan: e.target.value })}
                placeholder="3 Bulan"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Pelaksana Kegiatan</label>
              <input
                type="text"
                value={form.pelaksana}
                onChange={(e) => setForm({ ...form, pelaksana: e.target.value })}
                placeholder="TPK Desa / Kaur / Kasi"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Keluaran (Output)</label>
              <input
                type="text"
                value={form.keluaran}
                onChange={(e) => setForm({ ...form, keluaran: e.target.value })}
                placeholder="Contoh: Rabat Beton P=120m L=3m"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium bg-white border border-[#DCE3DF] rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kegiatan'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Kegiatan & Subbidang</th>
                <th className="px-4 py-3">Sumber</th>
                <th className="px-4 py-3 text-right">Pagu (Rp)</th>
                <th className="px-4 py-3 text-right">Total RAB</th>
                <th className="px-4 py-3 text-right">Total RAK</th>
                <th className="px-4 py-3">Status RAK</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Belum ada kegiatan pada bidang ini.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const st = actStatsMap.get(a.id);
                  const overPagu = (st?.rab || 0) > a.pagu;
                  return (
                    <tr key={a.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-4 py-3 text-xs font-mono text-[#14201B] whitespace-nowrap">
                        {a.kodeKegiatan}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-[#14201B]">{a.namaKegiatan}</p>
                        <p className="text-[11px] text-[#60726A]">
                          Bidang {a.kodeBidang} · {a.namaSubbidang}
                          {a.keluaran ? ` · Output: ${a.keluaran}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-[#506159]">{a.sumberDana}</td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-[#14201B] whitespace-nowrap">
                        {formatRupiah(a.pagu)}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap font-medium ${
                          overPagu ? 'text-[#991B1B]' : 'text-[#14201B]'
                        }`}
                      >
                        {formatRupiah(st?.rab || 0)}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-[#14201B] whitespace-nowrap">
                        {formatRupiah(st?.rak || 0)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusTag status={st?.statusRabRak || 'SESUAI'} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onNavigate('rab', a.id)}
                            className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-[#14452F] bg-[#ECF6F0] rounded hover:bg-[#DCEEE3]"
                            title="Buka RAB"
                          >
                            RAB
                            <ChevronRight className="w-3 h-3" />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(a)}
                                className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(a)}
                                className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F9FBFA] border-t border-[#DCE3DF] text-xs font-semibold">
                <td colSpan={3} className="px-4 py-3 text-right text-[#14201B]">
                  TOTAL
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(summary.totalPaguKegiatan)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#14452F]">
                  {formatRupiah(summary.totalBelanjaRab)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(summary.totalRak)}
                </td>
                <td colSpan={2} className="px-4 py-3">
                  <StatusTag status={summary.statusRabRak} />
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Kegiatan"
        description={`Yakin ingin menghapus kegiatan "${deleteTarget?.kodeKegiatan || ''} - ${deleteTarget?.namaKegiatan || ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
