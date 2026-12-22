import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  FinancingItem,
  FinancingJenis,
  ParameterItem,
  UserProfile,
  Village,
} from '../types';
import { deleteFinancing, saveFinancing } from '../services/firestoreService';
import type { BudgetSummary } from '../utils/budgetEngine';
import { extractErrorMessage, formatRupiah } from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader } from './UiPrimitives';

const JENIS_LABELS: Record<FinancingJenis, string> = {
  PENERIMAAN: 'Penerimaan Pembiayaan',
  PENGELUARAN: 'Pengeluaran Pembiayaan',
  PENYERTAAN_MODAL: 'Penyertaan Modal Desa',
  LAINNYA: 'Pembiayaan Lainnya',
};

export function PembiayaanView({
  user,
  village,
  tahunAnggaran,
  financings,
  parameters,
  summary,
  canWrite,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  financings: FinancingItem[];
  parameters: ParameterItem[];
  summary: BudgetSummary;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FinancingItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinancingItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    jenis: 'PENERIMAAN' as FinancingJenis,
    kodeRekening: '',
    namaRekening: '',
    uraian: '',
    anggaran: 0,
    keterangan: '',
  });

  const financingAccounts = useMemo(
    () => parameters.filter((p) => p.jenis === 'rekening' && p.kode.startsWith('6')),
    [parameters]
  );

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih desa sebelum mengelola Pembiayaan Desa."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm({
      jenis: 'PENERIMAAN',
      kodeRekening: '',
      namaRekening: '',
      uraian: '',
      anggaran: 0,
      keterangan: '',
    });
    setShowForm(true);
  };

  const openEdit = (f: FinancingItem) => {
    setEditing(f);
    setForm({
      jenis: f.jenis,
      kodeRekening: f.kodeRekening,
      namaRekening: f.namaRekening,
      uraian: f.uraian,
      anggaran: f.anggaran,
      keterangan: f.keterangan || '',
    });
    setShowForm(true);
  };

  const handleAccountSelect = (kode: string) => {
    const found = financingAccounts.find((a) => a.kode === kode);
    setForm((prev) => ({
      ...prev,
      kodeRekening: kode,
      namaRekening: found ? found.nama : prev.namaRekening,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kodeRekening.trim() || !form.uraian.trim()) {
      notify('error', 'Kode rekening dan uraian wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await saveFinancing(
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
      notify('success', editing ? 'Data pembiayaan diperbarui.' : 'Data pembiayaan ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteFinancing(user, village.id, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Data pembiayaan berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={`Pembiayaan Desa · TA ${tahunAnggaran}`}
        subtitle={`${village.namaDesa} — Pencatatan SiLPA tahun sebelumnya, pengeluaran pembiayaan, dan penyertaan modal desa.`}
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Pembiayaan
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Total Penerimaan Pembiayaan</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.penerimaanPembiayaan + summary.pembiayaanLainnya)}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Pengeluaran & Penyertaan Modal</p>
          <p className="text-lg font-semibold font-mono tabular-nums text-[#14201B] mt-1">
            {formatRupiah(summary.pengeluaranPembiayaan + summary.penyertaanModal)}
          </p>
        </div>
        <div className="bg-[#14452F] text-white rounded-xl p-4">
          <p className="text-xs text-[#CFE4D8]">Pembiayaan Netto</p>
          <p className="text-lg font-semibold font-mono tabular-nums mt-1">
            {formatRupiah(summary.pembiayaanNetto)}
          </p>
        </div>
      </div>

      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Rincian Pembiayaan' : 'Tambah Rincian Pembiayaan'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Jenis Pembiayaan *</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value as FinancingJenis })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {Object.entries(JENIS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Rekening *</label>
              <input
                list="financing-accounts-list"
                required
                value={form.kodeRekening}
                onChange={(e) => handleAccountSelect(e.target.value)}
                placeholder="Contoh: 6.1.1.01.01"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
              <datalist id="financing-accounts-list">
                {financingAccounts.map((a) => (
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
              <label className="block text-xs font-medium text-[#42524B] mb-1">Uraian *</label>
              <input
                type="text"
                required
                value={form.uraian}
                onChange={(e) => setForm({ ...form, uraian: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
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
                disabled={saving}
                className="px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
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
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Kode Rekening</th>
                <th className="px-4 py-3">Uraian</th>
                <th className="px-4 py-3 text-right">Anggaran (Rp)</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {financings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Belum ada catatan pembiayaan desa.
                  </td>
                </tr>
              ) : (
                financings.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F9FBFA]">
                    <td className="px-4 py-3 text-xs text-[#506159] whitespace-nowrap">
                      {JENIS_LABELS[f.jenis]}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-[#14201B] whitespace-nowrap">
                      {f.kodeRekening}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-[#14201B]">{f.uraian}</p>
                      <p className="text-[11px] text-[#60726A]">{f.namaRekening}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-[#14201B] whitespace-nowrap">
                      {formatRupiah(f.anggaran)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(f)}
                            className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(f)}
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
                <td colSpan={3} className="px-4 py-3 text-right text-[#14201B]">
                  PEMBIAYAAN NETTO
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-[#14452F]">
                  {formatRupiah(summary.pembiayaanNetto)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Pembiayaan"
        description={`Yakin ingin menghapus "${deleteTarget?.uraian || ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
