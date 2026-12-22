import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  IncomeItem,
  IncomeKelompok,
  ParameterItem,
  UserProfile,
  Village,
} from '../types';
import { deleteIncome, saveIncome } from '../services/firestoreService';
import type { BudgetSummary } from '../utils/budgetEngine';
import { extractErrorMessage, formatRupiah } from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader } from './UiPrimitives';

const KELOMPOK_LABELS: Record<IncomeKelompok, string> = {
  PAD: 'Pendapatan Asli Desa (PAD)',
  TRANSFER: 'Pendapatan Transfer',
  LAIN_LAIN: 'Pendapatan Lain-lain',
};

export function PendapatanView({
  user,
  village,
  tahunAnggaran,
  incomes,
  parameters,
  summary,
  canWrite,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  incomes: IncomeItem[];
  parameters: ParameterItem[];
  summary: BudgetSummary;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filterKelompok, setFilterKelompok] = useState<IncomeKelompok | 'ALL'>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<IncomeItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IncomeItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    kelompok: 'TRANSFER' as IncomeKelompok,
    kodeRekening: '',
    namaRekening: '',
    uraian: '',
    sumberDana: 'DDS',
    anggaran: 0,
    keterangan: '',
  });

  const incomeAccounts = useMemo(
    () => parameters.filter((p) => p.jenis === 'rekening' && p.kode.startsWith('4')),
    [parameters]
  );

  const sumberDanaOptions = useMemo(() => {
    const fromParams = parameters.filter((p) => p.jenis === 'sumber_dana').map((p) => p.kode);
    return fromParams.length > 0 ? fromParams : ['DDS', 'ADD', 'PAD', 'PBH', 'PBP', 'PBK', 'DLL'];
  }, [parameters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incomes.filter((item) => {
      if (filterKelompok !== 'ALL' && item.kelompok !== filterKelompok) return false;
      if (!q) return true;
      return (
        item.kodeRekening.toLowerCase().includes(q) ||
        item.namaRekening.toLowerCase().includes(q) ||
        item.uraian.toLowerCase().includes(q)
      );
    });
  }, [incomes, search, filterKelompok]);

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih atau membuat desa sebelum menginput Pendapatan Desa."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm({
      kelompok: 'TRANSFER',
      kodeRekening: '',
      namaRekening: '',
      uraian: '',
      sumberDana: sumberDanaOptions[0] || 'DDS',
      anggaran: 0,
      keterangan: '',
    });
    setShowForm(true);
  };

  const openEdit = (item: IncomeItem) => {
    setEditing(item);
    setForm({
      kelompok: item.kelompok,
      kodeRekening: item.kodeRekening,
      namaRekening: item.namaRekening,
      uraian: item.uraian,
      sumberDana: item.sumberDana,
      anggaran: item.anggaran,
      keterangan: item.keterangan || '',
    });
    setShowForm(true);
  };

  const handleSelectAccount = (kode: string) => {
    const found = incomeAccounts.find((a) => a.kode === kode);
    setForm((prev) => ({
      ...prev,
      kodeRekening: kode,
      namaRekening: found ? found.nama : prev.namaRekening,
      kelompok: kode.startsWith('4.1') ? 'PAD' : kode.startsWith('4.2') ? 'TRANSFER' : kode.startsWith('4.3') ? 'LAIN_LAIN' : prev.kelompok,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kodeRekening.trim() || !form.uraian.trim()) {
      notify('error', 'Kode rekening dan uraian pendapatan wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await saveIncome(
        user,
        village.id,
        {
          ...form,
          namaRekening: form.namaRekening || form.uraian,
          tahunAnggaran,
        },
        editing?.id,
        editing || undefined
      );
      await onRefresh();
      setShowForm(false);
      notify('success', editing ? 'Pendapatan berhasil diperbarui.' : 'Pendapatan berhasil ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteIncome(user, village.id, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Rincian pendapatan berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={`Pendapatan Desa · TA ${tahunAnggaran}`}
        subtitle={`${village.namaDesa} — Perencanaan Pendapatan Asli Desa (PAD), Transfer, dan Pendapatan Lain-lain.`}
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Pendapatan
            </button>
          )
        }
      />

      {/* Group Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Pendapatan Asli Desa (PAD)</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.padTotal)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Pendapatan Transfer</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.transferTotal)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Pendapatan Lain-lain</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.lainLainTotal)}
          </p>
        </div>
        <div className="bg-[#14452F] text-white rounded-xl p-4">
          <p className="text-xs text-[#CFE4D8]">Total Pendapatan Desa</p>
          <p className="text-lg font-semibold font-mono tabular-nums mt-1">
            {formatRupiah(summary.totalPendapatan)}
          </p>
        </div>
      </div>

      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Rincian Pendapatan' : 'Tambah Rincian Pendapatan'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kelompok *</label>
              <select
                value={form.kelompok}
                onChange={(e) => setForm({ ...form, kelompok: e.target.value as IncomeKelompok })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                <option value="PAD">PAD</option>
                <option value="TRANSFER">Transfer</option>
                <option value="LAIN_LAIN">Lain-lain</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Rekening *</label>
              <input
                list="income-accounts-list"
                required
                value={form.kodeRekening}
                onChange={(e) => handleSelectAccount(e.target.value)}
                placeholder="Contoh: 4.2.1.01.01"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
              <datalist id="income-accounts-list">
                {incomeAccounts.map((a) => (
                  <option key={a.id} value={a.kode}>
                    {a.nama}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Rekening *</label>
              <input
                type="text"
                required
                value={form.namaRekening}
                onChange={(e) => setForm({ ...form, namaRekening: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Uraian Pendapatan *</label>
              <input
                type="text"
                required
                value={form.uraian}
                onChange={(e) => setForm({ ...form, uraian: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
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
              <label className="block text-xs font-medium text-[#42524B] mb-1">Anggaran (Rp) *</label>
              <input
                type="number"
                min={0}
                required
                value={form.anggaran}
                onChange={(e) => setForm({ ...form, anggaran: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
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
                {saving ? 'Menyimpan...' : 'Simpan Pendapatan'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#DCE3DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#60726A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari uraian atau kode rekening..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#CBD5D0] rounded-lg"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {(['ALL', 'PAD', 'TRANSFER', 'LAIN_LAIN'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKelompok(k)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  filterKelompok === k
                    ? 'bg-[#14452F] text-white'
                    : 'bg-[#F4F6F5] text-[#506159] hover:text-[#14201B]'
                }`}
              >
                {k === 'ALL' ? 'Semua' : k === 'LAIN_LAIN' ? 'Lain-lain' : k}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-4 py-3">Kelompok</th>
                <th className="px-4 py-3">Kode Rekening</th>
                <th className="px-4 py-3">Uraian Pendapatan</th>
                <th className="px-4 py-3">Sumber</th>
                <th className="px-4 py-3 text-right">Anggaran (Rp)</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Belum ada data pendapatan desa untuk filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F9FBFA]">
                    <td className="px-4 py-3 text-xs text-[#506159] whitespace-nowrap">
                      {KELOMPOK_LABELS[item.kelompok]}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-[#14201B] whitespace-nowrap">
                      {item.kodeRekening}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-[#14201B]">{item.uraian}</p>
                      <p className="text-[11px] text-[#60726A]">{item.namaRekening}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-[#506159]">{item.sumberDana}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-right font-medium text-[#14201B] whitespace-nowrap">
                      {formatRupiah(item.anggaran)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F9FBFA] border-t border-[#DCE3DF] text-xs font-semibold">
                <td colSpan={4} className="px-4 py-3 text-right text-[#14201B]">
                  TOTAL PENDAPATAN DESA
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#14452F] whitespace-nowrap">
                  {formatRupiah(summary.totalPendapatan)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Pendapatan"
        description={`Yakin ingin menghapus "${deleteTarget?.uraian || ''}" sebesar ${formatRupiah(deleteTarget?.anggaran)}?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
