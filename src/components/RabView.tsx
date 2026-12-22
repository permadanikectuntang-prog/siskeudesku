import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ActivityItem,
  PackageItem,
  ParameterItem,
  RabItem,
  UserProfile,
  Village,
} from '../types';
import { deleteRabItem, saveRabItem } from '../services/firestoreService';
import { calcLineTotal, type BudgetSummary } from '../utils/budgetEngine';
import { findShsMatch } from '../utils/validationEngine';
import {
  downloadRabTemplate,
  exportToExcel,
  parseSpreadsheetFile,
} from '../utils/exportUtils';
import {
  extractErrorMessage,
  formatNumber,
  formatRupiah,
  parseNumericInput,
} from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader, StatusTag } from './UiPrimitives';

export function RabView({
  user,
  village,
  tahunAnggaran,
  activities,
  packages,
  rabItems,
  parameters,
  summary,
  initialActivityId,
  canWrite,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  activities: ActivityItem[];
  packages: PackageItem[];
  rabItems: RabItem[];
  parameters: ParameterItem[];
  summary: BudgetSummary;
  initialActivityId?: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [selectedActivityId, setSelectedActivityId] = useState<string>(initialActivityId || 'ALL');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RabItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RabItem | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialActivityId) {
      setSelectedActivityId(initialActivityId);
    }
  }, [initialActivityId]);

  const [form, setForm] = useState({
    activityId: '',
    packageId: '',
    kodeRekening: '',
    namaRekening: '',
    uraian: '',
    volume: 1,
    satuan: 'Sak',
    hargaSatuan: 0,
    sumberDana: 'DDS',
    keterangan: '',
  });

  const actMap = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const pkgMap = useMemo(() => new Map(packages.map((p) => [p.id, p])), [packages]);

  const belanjaAccounts = useMemo(
    () => parameters.filter((p) => p.jenis === 'rekening' && p.kode.startsWith('5')),
    [parameters]
  );

  const satuanOptions = useMemo(() => {
    const fromParams = parameters.filter((p) => p.jenis === 'satuan').map((p) => p.nama);
    return fromParams.length > 0
      ? fromParams
      : ['Sak', 'M3', 'Buah', 'HOK', 'OB', 'Ls', 'Paket', 'Kg', 'Meter', 'Unit', 'Rim'];
  }, [parameters]);

  const sumberDanaOptions = useMemo(() => {
    const fromParams = parameters.filter((p) => p.jenis === 'sumber_dana').map((p) => p.kode);
    return fromParams.length > 0 ? fromParams : ['DDS', 'ADD', 'PAD', 'PBH', 'PBP', 'PBK'];
  }, [parameters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rabItems.filter((item) => {
      if (selectedActivityId !== 'ALL' && item.activityId !== selectedActivityId) return false;
      if (!q) return true;
      return (
        item.uraian.toLowerCase().includes(q) ||
        item.kodeRekening.toLowerCase().includes(q) ||
        item.namaRekening.toLowerCase().includes(q)
      );
    });
  }, [rabItems, selectedActivityId, search]);

  const filteredTotal = useMemo(
    () => filtered.reduce((acc, r) => acc + Math.round(r.jumlahAnggaran || 0), 0),
    [filtered]
  );

  // Subtotal per rekening within current filter
  const subtotalPerRekening = useMemo(() => {
    const map = new Map<string, { kode: string; nama: string; total: number }>();
    for (const item of filtered) {
      const ex = map.get(item.kodeRekening);
      if (ex) ex.total += item.jumlahAnggaran;
      else map.set(item.kodeRekening, { kode: item.kodeRekening, nama: item.namaRekening, total: item.jumlahAnggaran });
    }
    return Array.from(map.values()).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [filtered]);

  const selectedActivity = selectedActivityId !== 'ALL' ? actMap.get(selectedActivityId) : undefined;
  const selectedActStats = selectedActivity
    ? summary.perKegiatan.find((k) => k.activityId === selectedActivity.id)
    : undefined;

  const liveLineTotal = calcLineTotal(form.volume, form.hargaSatuan);
  const liveShsMatch = findShsMatch(form.uraian, parameters);
  const liveShsDiff =
    liveShsMatch?.hargaStandar && form.hargaSatuan > liveShsMatch.hargaStandar
      ? form.hargaSatuan - liveShsMatch.hargaStandar
      : 0;

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih desa sebelum menyusun RAB."
      />
    );
  }

  const openCreate = () => {
    const targetAct =
      (selectedActivityId !== 'ALL' ? actMap.get(selectedActivityId) : activities[0]) || null;
    setEditing(null);
    setForm({
      activityId: targetAct?.id || '',
      packageId: packages.find((p) => p.activityId === targetAct?.id)?.id || '',
      kodeRekening: '',
      namaRekening: '',
      uraian: '',
      volume: 1,
      satuan: satuanOptions[0] || 'Sak',
      hargaSatuan: 0,
      sumberDana: targetAct?.sumberDana || sumberDanaOptions[0] || 'DDS',
      keterangan: '',
    });
    setShowForm(true);
  };

  const openEdit = (r: RabItem) => {
    setEditing(r);
    setForm({
      activityId: r.activityId,
      packageId: r.packageId || '',
      kodeRekening: r.kodeRekening,
      namaRekening: r.namaRekening,
      uraian: r.uraian,
      volume: r.volume,
      satuan: r.satuan,
      hargaSatuan: r.hargaSatuan,
      sumberDana: r.sumberDana,
      keterangan: r.keterangan || '',
    });
    setShowForm(true);
  };

  const handleDuplicate = async (r: RabItem) => {
    setBusy(true);
    try {
      await saveRabItem(user, village.id, {
        activityId: r.activityId,
        packageId: r.packageId || '',
        kodeRekening: r.kodeRekening,
        namaRekening: r.namaRekening,
        uraian: `${r.uraian} (Salinan)`,
        volume: r.volume,
        satuan: r.satuan,
        hargaSatuan: r.hargaSatuan,
        jumlahAnggaran: calcLineTotal(r.volume, r.hargaSatuan),
        sumberDana: r.sumberDana,
        keterangan: r.keterangan || '',
        tahunAnggaran,
      });
      await onRefresh();
      notify('success', 'Rincian RAB berhasil diduplikasi.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSelectAccount = (kode: string) => {
    const found = belanjaAccounts.find((a) => a.kode === kode);
    setForm((prev) => ({
      ...prev,
      kodeRekening: kode,
      namaRekening: found ? found.nama : prev.namaRekening,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.activityId || !form.kodeRekening.trim() || !form.uraian.trim()) {
      notify('error', 'Kegiatan, kode rekening, dan uraian belanja wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await saveRabItem(
        user,
        village.id,
        {
          activityId: form.activityId,
          packageId: form.packageId,
          kodeRekening: form.kodeRekening,
          namaRekening: form.namaRekening || form.uraian,
          uraian: form.uraian,
          volume: form.volume,
          satuan: form.satuan,
          hargaSatuan: form.hargaSatuan,
          jumlahAnggaran: calcLineTotal(form.volume, form.hargaSatuan),
          sumberDana: form.sumberDana,
          keterangan: form.keterangan,
          tahunAnggaran,
        },
        editing?.id,
        editing || undefined
      );
      await onRefresh();
      setShowForm(false);
      notify('success', editing ? 'Baris RAB berhasil diperbarui.' : 'Baris RAB berhasil ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRabItem(user, village.id, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Rincian RAB berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const rows = await parseSpreadsheetFile(file);
      let imported = 0;
      const defaultAct = selectedActivity || activities[0];
      if (!defaultAct) {
        notify('error', 'Tambahkan minimal 1 kegiatan sebelum mengimpor RAB.');
        return;
      }
      for (const r of rows.slice(0, 100)) {
        const kodeKegiatan = String(r.kodeKegiatan || r.KodeKegiatan || '').trim();
        const act =
          activities.find((a) => a.kodeKegiatan === kodeKegiatan) || defaultAct;
        const kodeRekening = String(r.kodeRekening || r.KodeRekening || '').trim();
        const uraian = String(r.uraian || r.Uraian || '').trim();
        if (!kodeRekening || !uraian) continue;
        const volume = Math.max(0, parseNumericInput(String(r.volume || r.Volume || 1)));
        const hargaSatuan = Math.max(
          0,
          Math.round(parseNumericInput(String(r.hargaSatuan || r.HargaSatuan || r.Harga || 0)))
        );
        await saveRabItem(user, village.id, {
          activityId: act.id,
          packageId: '',
          kodeRekening,
          namaRekening: String(r.namaRekening || r.NamaRekening || uraian),
          uraian,
          volume,
          satuan: String(r.satuan || r.Satuan || 'Ls'),
          hargaSatuan,
          jumlahAnggaran: calcLineTotal(volume, hargaSatuan),
          sumberDana: String(r.sumberDana || r.SumberDana || act.sumberDana),
          keterangan: String(r.keterangan || r.Keterangan || file.name),
          tahunAnggaran,
        });
        imported++;
      }
      await onRefresh();
      notify('success', `Berhasil mengimpor ${imported} rincian RAB.`);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExport = () => {
    exportToExcel(
      `RAB_${village.namaDesa.replace(/\s+/g, '_')}_TA${tahunAnggaran}.xlsx`,
      'RAB',
      filtered.map((r, i) => ({
        No: i + 1,
        KodeKegiatan: actMap.get(r.activityId)?.kodeKegiatan || '',
        NamaKegiatan: actMap.get(r.activityId)?.namaKegiatan || '',
        KodeRekening: r.kodeRekening,
        NamaRekening: r.namaRekening,
        Uraian: r.uraian,
        Volume: r.volume,
        Satuan: r.satuan,
        HargaSatuan: r.hargaSatuan,
        JumlahAnggaran: r.jumlahAnggaran,
        SumberDana: r.sumberDana,
        Keterangan: r.keterangan || '',
      }))
    );
  };

  const pkgOptionsForForm = packages.filter((p) => p.activityId === form.activityId);

  return (
    <div>
      <PageHeader
        title={`Rencana Anggaran Biaya (RAB) · TA ${tahunAnggaran}`}
        subtitle="Perhitungan otomatis Jumlah Anggaran = Volume × Harga Satuan beserta pemeriksaan pagu dan Standar Harga Satuan (SHS)."
        actions={
          <>
            <button
              type="button"
              onClick={downloadRabTemplate}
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
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor Excel
                </button>
                <button
                  type="button"
                  disabled={activities.length === 0}
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Rincian
                </button>
              </>
            )}
          </>
        }
      />

      {/* Activity Filter & Pagu Check */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl p-4 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="sm:w-80">
            <label className="block text-[11px] font-medium text-[#506159] mb-1">
              Filter Kegiatan
            </label>
            <select
              value={selectedActivityId}
              onChange={(e) => setSelectedActivityId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#CBD5D0] rounded-lg bg-white"
            >
              <option value="ALL">Semua Kegiatan ({activities.length})</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.kodeKegiatan} - {a.namaKegiatan}
                </option>
              ))}
            </select>
          </div>
          <div className="relative flex-1 max-w-xs sm:mt-5">
            <Search className="w-4 h-4 text-[#60726A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari uraian atau rekening..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#CBD5D0] rounded-lg"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <span className="block text-[#506159]">Pagu Lingkup Ini</span>
            <span className="font-mono tabular-nums font-semibold text-[#14201B]">
              {formatRupiah(selectedActivity ? selectedActivity.pagu : summary.totalPaguKegiatan)}
            </span>
          </div>
          <div>
            <span className="block text-[#506159]">Total RAB</span>
            <span className="font-mono tabular-nums font-semibold text-[#14452F]">
              {formatRupiah(filteredTotal)}
            </span>
          </div>
          <div>
            <span className="block text-[#506159]">Status Pagu</span>
            <StatusTag
              status={
                (selectedActStats ? selectedActStats.rab > selectedActStats.pagu : summary.totalBelanjaRab > summary.totalPaguKegiatan)
                  ? 'PERLU PERBAIKAN'
                  : 'VALID'
              }
              customLabel={
                (selectedActStats ? selectedActStats.rab > selectedActStats.pagu : summary.totalBelanjaRab > summary.totalPaguKegiatan)
                  ? 'Melebihi Pagu'
                  : 'Dalam Pagu'
              }
            />
          </div>
        </div>
      </div>

      {/* RAB Line Form */}
      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Rincian RAB' : 'Tambah Rincian RAB'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kegiatan *</label>
              <select
                required
                value={form.activityId}
                onChange={(e) => {
                  const act = actMap.get(e.target.value);
                  setForm({
                    ...form,
                    activityId: e.target.value,
                    packageId: '',
                    sumberDana: act?.sumberDana || form.sumberDana,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.kodeKegiatan} - {a.namaKegiatan}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Paket Kegiatan</label>
              <select
                value={form.packageId}
                onChange={(e) => setForm({ ...form, packageId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                <option value="">(Tanpa Paket)</option>
                {pkgOptionsForForm.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.namaPaket}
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
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Rekening *</label>
              <input
                list="rab-accounts-list"
                required
                value={form.kodeRekening}
                onChange={(e) => handleSelectAccount(e.target.value)}
                placeholder="Contoh: 5.3.5.03.02"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
              <datalist id="rab-accounts-list">
                {belanjaAccounts.map((a) => (
                  <option key={a.id} value={a.kode}>
                    {a.nama}
                  </option>
                ))}
              </datalist>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Rekening *</label>
              <input
                type="text"
                required
                value={form.namaRekening}
                onChange={(e) => setForm({ ...form, namaRekening: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Uraian Belanja *</label>
              <input
                type="text"
                required
                value={form.uraian}
                onChange={(e) => setForm({ ...form, uraian: e.target.value })}
                placeholder="Contoh: Semen Portland 50 Kg"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Volume *</label>
              <input
                type="number"
                step="any"
                min={0}
                required
                value={form.volume}
                onChange={(e) => setForm({ ...form, volume: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Satuan *</label>
              <input
                list="satuan-list"
                required
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
              <datalist id="satuan-list">
                {satuanOptions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Harga Satuan (Rp) *</label>
              <input
                type="number"
                min={0}
                required
                value={form.hargaSatuan}
                onChange={(e) => setForm({ ...form, hargaSatuan: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
            </div>

            {/* Live Calculation & SHS Check */}
            <div className="md:col-span-3 p-4 rounded-lg bg-[#F9FBFA] border border-[#DCE3DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#506159]">
                  Hasil Perkalian Otomatis ({formatNumber(form.volume)} {form.satuan} ×{' '}
                  {formatRupiah(form.hargaSatuan)})
                </p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#14452F]">
                  {formatRupiah(liveLineTotal)}
                </p>
              </div>
              {liveShsMatch && liveShsDiff > 0 ? (
                <div className="flex items-start gap-2 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#F3D999] px-3 py-2 rounded-lg max-w-md">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Di atas SHS &quot;{liveShsMatch.nama}&quot; ({formatRupiah(liveShsMatch.hargaStandar)}):
                    selisih +{formatRupiah(liveShsDiff)}/{form.satuan}. Mohon verifikasi bukti harga pasar.
                  </span>
                </div>
              ) : liveShsMatch ? (
                <span className="text-xs text-[#14532D]">
                  Acuan SHS &quot;{liveShsMatch.nama}&quot;: {formatRupiah(liveShsMatch.hargaStandar)}
                </span>
              ) : null}
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Keterangan</label>
              <input
                type="text"
                value={form.keterangan}
                onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium bg-white border border-[#DCE3DF] rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan Rincian'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main RAB Table */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-3 py-3 text-center">No</th>
                <th className="px-3 py-3">Kegiatan / Paket</th>
                <th className="px-3 py-3">Kode Rekening</th>
                <th className="px-3 py-3">Uraian Belanja</th>
                <th className="px-3 py-3 text-right">Volume</th>
                <th className="px-3 py-3">Satuan</th>
                <th className="px-3 py-3 text-right">Harga Satuan</th>
                <th className="px-3 py-3 text-right">Jumlah (Rp)</th>
                <th className="px-3 py-3">Sumber</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Belum ada rincian RAB. Klik &quot;Tambah Rincian&quot; atau impor dari Excel.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => {
                  const act = actMap.get(item.activityId);
                  const pkg = item.packageId ? pkgMap.get(item.packageId) : undefined;
                  const shs = findShsMatch(item.uraian, parameters);
                  const overShs =
                    shs?.hargaStandar && item.hargaSatuan > shs.hargaStandar
                      ? item.hargaSatuan - shs.hargaStandar
                      : 0;
                  return (
                    <tr key={item.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-3 py-2.5 text-xs font-mono text-center text-[#506159]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#506159] whitespace-nowrap">
                        <span className="font-mono text-[#14201B]">{act?.kodeKegiatan || '-'}</span>
                        {pkg && <span className="block text-[11px] max-w-[140px] truncate">{pkg.namaPaket}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono text-[#14201B] whitespace-nowrap">
                        {item.kodeRekening}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="text-xs font-medium text-[#14201B]">{item.uraian}</p>
                        {overShs > 0 && (
                          <p className="text-[11px] text-[#92400E] flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            +{formatRupiah(overShs)} di atas SHS ({formatRupiah(shs?.hargaStandar)})
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono tabular-nums text-right">
                        {formatNumber(item.volume)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#506159] whitespace-nowrap">
                        {item.satuan}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                        {formatRupiah(item.hargaSatuan)}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono tabular-nums text-right font-semibold text-[#14201B] whitespace-nowrap">
                        {formatRupiah(item.jumlahAnggaran)}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono text-[#506159]">
                        {item.sumberDana}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {canWrite && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDuplicate(item)}
                              className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                              title="Duplikasi"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                              title="Ubah"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F9FBFA] border-t border-[#DCE3DF] text-xs font-semibold">
                <td colSpan={7} className="px-4 py-3 text-right text-[#14201B]">
                  TOTAL RAB
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-[#14452F] whitespace-nowrap">
                  {formatRupiah(filteredTotal)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Subtotals per Rekening */}
      {subtotalPerRekening.length > 0 && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE3DF]">
            <h3 className="text-sm font-semibold text-[#14201B]">Subtotal per Kode Rekening</h3>
          </div>
          <div className="divide-y divide-[#E7ECE9]">
            {subtotalPerRekening.map((s) => (
              <div key={s.kode} className="px-5 py-2.5 flex items-center justify-between text-xs gap-4">
                <div className="min-w-0">
                  <span className="font-mono text-[#14201B] mr-3">{s.kode}</span>
                  <span className="text-[#506159]">{s.nama}</span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-[#14201B] whitespace-nowrap">
                  {formatRupiah(s.total)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Rincian RAB"
        description={`Yakin ingin menghapus baris "${deleteTarget?.uraian || ''}" (${formatRupiah(deleteTarget?.jumlahAnggaran)})?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
