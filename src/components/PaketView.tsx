import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  ActivityItem,
  PackageItem,
  ParameterItem,
  UserProfile,
  Village,
} from '../types';
import { deletePackage, savePackage } from '../services/firestoreService';
import type { BudgetSummary } from '../utils/budgetEngine';
import { extractErrorMessage, formatRupiah } from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader, StatusTag } from './UiPrimitives';

export function PaketView({
  user,
  village,
  tahunAnggaran,
  activities,
  packages,
  parameters,
  summary,
  canWrite,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  activities: ActivityItem[];
  packages: PackageItem[];
  parameters: ParameterItem[];
  summary: BudgetSummary;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PackageItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PackageItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    activityId: '',
    namaPaket: '',
    paguPaket: 0,
    sumberDana: 'DDS',
    keterangan: '',
  });

  const actMap = useMemo(() => new Map(activities.map((a) => [a.id, a])), [activities]);
  const pkgStatsMap = useMemo(
    () => new Map(summary.perPaket.map((p) => [p.packageId, p])),
    [summary.perPaket]
  );

  const sumberDanaOptions = useMemo(() => {
    const fromParams = parameters.filter((p) => p.jenis === 'sumber_dana').map((p) => p.kode);
    return fromParams.length > 0 ? fromParams : ['DDS', 'ADD', 'PAD', 'PBH', 'PBP', 'PBK'];
  }, [parameters]);

  if (!village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Buka menu Data Desa untuk memilih desa."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    const firstAct = activities[0];
    setForm({
      activityId: firstAct?.id || '',
      namaPaket: '',
      paguPaket: firstAct?.pagu || 0,
      sumberDana: firstAct?.sumberDana || sumberDanaOptions[0] || 'DDS',
      keterangan: '',
    });
    setShowForm(true);
  };

  const openEdit = (p: PackageItem) => {
    setEditing(p);
    setForm({
      activityId: p.activityId,
      namaPaket: p.namaPaket,
      paguPaket: p.paguPaket,
      sumberDana: p.sumberDana,
      keterangan: p.keterangan || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.activityId || !form.namaPaket.trim()) {
      notify('error', 'Kegiatan induk dan nama paket wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await savePackage(
        user,
        village.id,
        { ...form, tahunAnggaran },
        editing?.id,
        editing || undefined
      );
      await onRefresh();
      setShowForm(false);
      notify('success', editing ? 'Paket kegiatan diperbarui.' : 'Paket kegiatan ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePackage(user, village.id, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Paket kegiatan dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={`Paket Kegiatan · TA ${tahunAnggaran}`}
        subtitle={`${village.namaDesa} — Pengelompokan pekerjaan dan pengadaan di bawah masing-masing kegiatan.`}
        actions={
          canWrite && (
            <button
              type="button"
              disabled={activities.length === 0}
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Paket
            </button>
          )
        }
      />

      {activities.length === 0 && (
        <div className="mb-6 p-4 rounded-xl bg-[#FFFBEB] border border-[#F3D999] text-xs text-[#92400E]">
          Tambahkan kegiatan terlebih dahulu di menu Data Kegiatan sebelum membuat paket kegiatan.
        </div>
      )}

      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Paket Kegiatan' : 'Tambah Paket Kegiatan'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kegiatan Induk *</label>
              <select
                required
                value={form.activityId}
                onChange={(e) => {
                  const act = actMap.get(e.target.value);
                  setForm({
                    ...form,
                    activityId: e.target.value,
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
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Paket Kegiatan *</label>
              <input
                type="text"
                required
                value={form.namaPaket}
                onChange={(e) => setForm({ ...form, namaPaket: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Pagu Paket (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.paguPaket}
                onChange={(e) => setForm({ ...form, paguPaket: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Sumber Dana</label>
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
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Keterangan</label>
              <input
                type="text"
                value={form.keterangan}
                onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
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
                {saving ? 'Menyimpan...' : 'Simpan Paket'}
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
                <th className="px-4 py-3">Kegiatan Induk</th>
                <th className="px-4 py-3">Nama Paket</th>
                <th className="px-4 py-3">Sumber</th>
                <th className="px-4 py-3 text-right">Pagu Paket</th>
                <th className="px-4 py-3 text-right">Total RAB</th>
                <th className="px-4 py-3">Status Pagu</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {packages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Belum ada paket kegiatan.
                  </td>
                </tr>
              ) : (
                packages.map((p) => {
                  const act = actMap.get(p.activityId);
                  const rabVal = pkgStatsMap.get(p.id)?.rab || 0;
                  const over = p.paguPaket > 0 && rabVal > p.paguPaket;
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-4 py-3 text-xs text-[#506159]">
                        <span className="font-mono text-[#14201B]">{act?.kodeKegiatan || '-'}</span>
                        <span className="block text-[11px]">{act?.namaKegiatan || ''}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#14201B]">{p.namaPaket}</td>
                      <td className="px-4 py-3 text-xs font-mono text-[#506159]">{p.sumberDana}</td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                        {formatRupiah(p.paguPaket)}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-right font-medium whitespace-nowrap">
                        {formatRupiah(rabVal)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusTag status={over ? 'PERLU PERBAIKAN' : 'VALID'} customLabel={over ? 'Melebihi Pagu' : 'Sesuai Pagu'} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canWrite && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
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
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Paket Kegiatan"
        description={`Yakin ingin menghapus paket "${deleteTarget?.namaPaket || ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
