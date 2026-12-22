import React, { useState } from 'react';
import { Database, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import type { BudgetYearConfig, UserProfile, Village } from '../types';
import {
  deleteVillage,
  saveBudgetConfig,
  saveVillage,
} from '../services/firestoreService';
import { extractErrorMessage } from '../utils/formatters';
import { ConfirmModal, EmptyState, PageHeader } from './UiPrimitives';

export function DataDesaView({
  user,
  villages,
  selectedVillage,
  tahunAnggaran,
  budgetConfig,
  canWrite,
  isSuperAdmin,
  onSelectVillage,
  onRefresh,
  onLoadSample,
  seeding,
  notify,
}: {
  user: UserProfile;
  villages: Village[];
  selectedVillage: Village | null;
  tahunAnggaran: number;
  budgetConfig: BudgetYearConfig | null;
  canWrite: boolean;
  isSuperAdmin: boolean;
  onSelectVillage: (id: string) => void;
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  seeding: boolean;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Village | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Village | null>(null);

  const [form, setForm] = useState({
    kodeDesa: '',
    namaDesa: '',
    namaKecamatan: 'Kecamatan Bringin',
    namaKabupaten: 'Kabupaten Semarang',
    kepalaDesa: '',
    sekdes: '',
    kaurKeuangan: '',
    alamatKantor: '',
    statusAktif: true,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      kodeDesa: '',
      namaDesa: '',
      namaKecamatan: user.kecamatan || 'Kecamatan Bringin',
      namaKabupaten: user.kabupaten || 'Kabupaten Semarang',
      kepalaDesa: '',
      sekdes: '',
      kaurKeuangan: '',
      alamatKantor: '',
      statusAktif: true,
    });
    setShowForm(true);
  };

  const openEdit = (v: Village) => {
    setEditing(v);
    setForm({
      kodeDesa: v.kodeDesa,
      namaDesa: v.namaDesa,
      namaKecamatan: v.namaKecamatan,
      namaKabupaten: v.namaKabupaten,
      kepalaDesa: v.kepalaDesa || '',
      sekdes: v.sekdes || '',
      kaurKeuangan: v.kaurKeuangan || '',
      alamatKantor: v.alamatKantor || '',
      statusAktif: v.statusAktif,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kodeDesa.trim() || !form.namaDesa.trim()) {
      notify('error', 'Kode desa dan nama desa wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const id = await saveVillage(user, form, editing?.id, editing || undefined);
      await onRefresh();
      onSelectVillage(id);
      setShowForm(false);
      notify('success', editing ? 'Identitas desa berhasil diperbarui.' : 'Desa baru berhasil ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async () => {
    if (!selectedVillage) return;
    try {
      const nextLock = !(budgetConfig?.lockRakValidation ?? true);
      await saveBudgetConfig(
        user,
        selectedVillage.id,
        tahunAnggaran,
        { lockRakValidation: nextLock },
        budgetConfig
      );
      await onRefresh();
      notify(
        'success',
        `Penguncian validasi RAB vs RAK TA ${tahunAnggaran} ${nextLock ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteVillage(user, deleteTarget.id, deleteTarget.namaDesa);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Data desa berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Data Desa & Tahun Anggaran"
        subtitle="Kelola identitas kabupaten, kecamatan, desa, perangkat keuangan, serta pengaturan kunci validasi SISKEUDES 2.0.9.1."
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Desa
            </button>
          )
        }
      />

      {/* Siskeudes 2.0.9.1 Config for selected village */}
      {selectedVillage && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#14201B]">
                Pengendalian Tahun Anggaran {tahunAnggaran} · {selectedVillage.namaDesa}
              </h3>
              <p className="text-xs text-[#506159] mt-0.5 leading-relaxed">
                Versi acuan: SISKEUDES {budgetConfig?.versiSiskeudes || '2.0.9.1'} · Jika penguncian
                aktif, APBDes tidak akan mendapat status LAYAK bila terdapat selisih antara RAB dan RAK.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canWrite && (
              <>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onLoadSample()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5" />
                  {seeding ? 'Memuat...' : 'Muat Contoh Simulasi'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleLock()}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    (budgetConfig?.lockRakValidation ?? true)
                      ? 'bg-[#14452F] text-white border-[#14452F]'
                      : 'bg-white text-[#14201B] border-[#DCE3DF]'
                  }`}
                >
                  Kunci RAK: {(budgetConfig?.lockRakValidation ?? true) ? 'Aktif' : 'Nonaktif'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Village Form Modal/Panel */}
      {showForm && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? `Ubah Data ${editing.namaDesa}` : 'Tambah Identitas Desa Baru'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Desa *</label>
              <input
                type="text"
                required
                value={form.kodeDesa}
                onChange={(e) => setForm({ ...form, kodeDesa: e.target.value })}
                placeholder="Contoh: 3322.14.2001"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Desa *</label>
              <input
                type="text"
                required
                value={form.namaDesa}
                onChange={(e) => setForm({ ...form, namaDesa: e.target.value })}
                placeholder="Contoh: Desa Bringin"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Kecamatan *</label>
              <input
                type="text"
                required
                value={form.namaKecamatan}
                onChange={(e) => setForm({ ...form, namaKecamatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Kabupaten *</label>
              <input
                type="text"
                required
                value={form.namaKabupaten}
                onChange={(e) => setForm({ ...form, namaKabupaten: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Kepala Desa</label>
              <input
                type="text"
                value={form.kepalaDesa}
                onChange={(e) => setForm({ ...form, kepalaDesa: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Sekretaris Desa</label>
              <input
                type="text"
                value={form.sekdes}
                onChange={(e) => setForm({ ...form, sekdes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama Kaur Keuangan</label>
              <input
                type="text"
                value={form.kaurKeuangan}
                onChange={(e) => setForm({ ...form, kaurKeuangan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Alamat Kantor Desa</label>
              <input
                type="text"
                value={form.alamatKantor}
                onChange={(e) => setForm({ ...form, alamatKantor: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14452F]/20 focus:border-[#14452F]"
              />
            </div>
            <div className="md:col-span-2 flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Data Desa'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Village List */}
      {villages.length === 0 ? (
        <EmptyState
          title="Belum Ada Desa Terdaftar"
          description="Tambahkan desa pertama Anda untuk mulai menyusun APBDes, RAB, dan RAK terpisah per tahun anggaran."
          action={
            canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524]"
              >
                <Plus className="w-4 h-4" />
                Tambah Desa Pertama
              </button>
            )
          }
        />
      ) : (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Desa</th>
                  <th className="px-4 py-3">Kecamatan / Kabupaten</th>
                  <th className="px-4 py-3">Kepala Desa</th>
                  <th className="px-4 py-3">Kaur Keuangan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE9]">
                {villages.map((v) => {
                  const isActive = selectedVillage?.id === v.id;
                  return (
                    <tr
                      key={v.id}
                      className={isActive ? 'bg-[#ECF6F0]/60' : 'hover:bg-[#F9FBFA]'}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[#14201B] whitespace-nowrap">
                        {v.kodeDesa}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#14201B]">
                        <button
                          type="button"
                          onClick={() => onSelectVillage(v.id)}
                          className="text-left hover:text-[#14452F] cursor-pointer"
                        >
                          {v.namaDesa}
                          {isActive && (
                            <span className="ml-2 text-[11px] font-medium text-[#14532D]">
                              (Aktif)
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#506159]">
                        {v.namaKecamatan} · {v.namaKabupaten}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#14201B]">{v.kepalaDesa || '-'}</td>
                      <td className="px-4 py-3 text-xs text-[#14201B]">{v.kaurKeuangan || '-'}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => openEdit(v)}
                              className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                              title="Ubah"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(v)}
                              className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Desa"
        description={`Yakin ingin menghapus data identitas ${deleteTarget?.namaDesa || ''}? Tindakan ini dicatat pada audit log.`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
