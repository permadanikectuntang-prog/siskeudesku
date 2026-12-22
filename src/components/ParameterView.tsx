import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ParameterItem, ParameterJenis, ParameterLog, UserProfile } from '../types';
import {
  batchImportParameters,
  deleteParameter,
  listParameterLogs,
  saveParameter,
  seedSampleParameters,
} from '../services/firestoreService';
import {
  downloadParameterTemplate,
  exportToExcel,
  parseSpreadsheetFile,
} from '../utils/exportUtils';
import { authEmailToLabel } from '../utils/authHelpers';
import {
  extractErrorMessage,
  formatRupiah,
  formatTanggalWaktuIndonesia,
  parseNumericInput,
} from '../utils/formatters';
import { getAccountLevel } from '../utils/budgetEngine';
import { ConfirmModal, EmptyState, PageHeader } from './UiPrimitives';

const JENIS_OPTIONS: { value: ParameterJenis | 'all'; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'rekening', label: 'Rekening (L1–L5)' },
  { value: 'bidang', label: 'Bidang' },
  { value: 'subbidang', label: 'Subbidang' },
  { value: 'kegiatan', label: 'Kegiatan' },
  { value: 'sumber_dana', label: 'Sumber Dana' },
  { value: 'satuan', label: 'Satuan' },
  { value: 'shs', label: 'Standar Harga (SHS)' },
];

export function ParameterView({
  user,
  tahunAnggaran,
  parameters,
  canWrite,
  isAdmin,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  tahunAnggaran: number;
  parameters: ParameterItem[];
  canWrite: boolean;
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [tab, setTab] = useState<'data' | 'riwayat'>('data');
  const [filterJenis, setFilterJenis] = useState<ParameterJenis | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ParameterItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParameterItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<ParameterLog[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    jenis: 'rekening' as ParameterJenis,
    kode: '',
    nama: '',
    parentKode: '',
    level: 5,
    satuan: '',
    hargaStandar: 0,
    referensi: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parameters.filter((p) => {
      if (filterJenis !== 'all' && p.jenis !== filterJenis) return false;
      if (!q) return true;
      return (
        p.kode.toLowerCase().includes(q) ||
        p.nama.toLowerCase().includes(q) ||
        (p.referensi || '').toLowerCase().includes(q)
      );
    });
  }, [parameters, filterJenis, search]);

  const openLogs = async () => {
    setTab('riwayat');
    try {
      const list = await listParameterLogs(user);
      setLogs(list);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      jenis: filterJenis === 'all' ? 'rekening' : filterJenis,
      kode: '',
      nama: '',
      parentKode: '',
      level: 5,
      satuan: '',
      hargaStandar: 0,
      referensi: '',
    });
    setShowForm(true);
  };

  const openEdit = (p: ParameterItem) => {
    setEditing(p);
    setForm({
      jenis: p.jenis,
      kode: p.kode,
      nama: p.nama,
      parentKode: p.parentKode || '',
      level: p.level || getAccountLevel(p.kode) || 1,
      satuan: p.satuan || '',
      hargaStandar: p.hargaStandar || 0,
      referensi: p.referensi || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kode.trim() || !form.nama.trim()) {
      notify('error', 'Kode dan nama parameter wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const autoLevel = form.jenis === 'rekening' ? getAccountLevel(form.kode) : form.level;
      await saveParameter(
        user,
        {
          ...form,
          level: autoLevel,
          tahunAnggaran,
        },
        editing?.id
      );
      await onRefresh();
      setShowForm(false);
      notify('success', editing ? 'Parameter berhasil diperbarui.' : 'Parameter berhasil ditambahkan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteParameter(user, deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
      notify('success', 'Parameter berhasil dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const rows = await parseSpreadsheetFile(file);
      const validJenis: ParameterJenis[] = [
        'bidang',
        'subbidang',
        'kegiatan',
        'rekening',
        'sumber_dana',
        'satuan',
        'shs',
      ];
      const mapped = rows
        .map((r) => {
          const rawJenis = String(r.jenis || r.Jenis || 'rekening').trim().toLowerCase() as ParameterJenis;
          const jenis: ParameterJenis = validJenis.includes(rawJenis) ? rawJenis : 'rekening';
          const kode = String(r.kode || r.Kode || '').trim();
          const nama = String(r.nama || r.Nama || '').trim();
          const level =
            Number(r.level || r.Level) || (jenis === 'rekening' ? getAccountLevel(kode) : 1);
          return {
            jenis,
            kode,
            nama,
            parentKode: String(r.parentKode || r.ParentKode || '').trim(),
            level: Math.min(5, Math.max(1, level)),
            satuan: String(r.satuan || r.Satuan || '').trim(),
            hargaStandar: Math.max(0, Math.round(parseNumericInput(String(r.hargaStandar || r.HargaStandar || 0)))),
            tahunAnggaran,
            referensi: String(r.referensi || r.Referensi || file.name).trim(),
          };
        })
        .filter((r) => r.kode && r.nama);

      if (mapped.length === 0) {
        notify('warning', 'Tidak ditemukan baris valid. Pastikan kolom sesuai template.');
        return;
      }
      const count = await batchImportParameters(user, tahunAnggaran, mapped);
      await onRefresh();
      notify('success', `Berhasil mengimpor ${count} parameter untuk TA ${tahunAnggaran}.`);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleLoadSample = async () => {
    setBusy(true);
    try {
      const count = await seedSampleParameters(user, tahunAnggaran);
      await onRefresh();
      notify(
        'success',
        `Memuat ${count} parameter contoh simulasi TA ${tahunAnggaran}. Ganti/lengkapi dengan parameter resmi kabupaten.`
      );
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToExcel(
      `Parameter_Anggaran_TA${tahunAnggaran}.xlsx`,
      'Parameter',
      filtered.map((p) => ({
        jenis: p.jenis,
        kode: p.kode,
        nama: p.nama,
        parentKode: p.parentKode || '',
        level: p.level || 1,
        satuan: p.satuan || '',
        hargaStandar: p.hargaStandar || 0,
        referensi: p.referensi || '',
        tahunAnggaran: p.tahunAnggaran,
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title={`Parameter Anggaran · TA ${tahunAnggaran}`}
        subtitle="Master kode bidang, kegiatan, kode rekening (Level 1–5), sumber dana, satuan, dan Standar Harga Satuan (SHS)."
        actions={
          <>
            <button
              type="button"
              onClick={downloadParameterTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Template Excel
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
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
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor Excel/CSV
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Parameter
                </button>
              </>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 bg-[#E7ECE9] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('data')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'data' ? 'bg-white text-[#14201B] shadow-xs' : 'text-[#506159] hover:text-[#14201B]'
            }`}
          >
            Daftar Parameter ({parameters.length})
          </button>
          <button
            type="button"
            onClick={() => void openLogs()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'riwayat' ? 'bg-white text-[#14201B] shadow-xs' : 'text-[#506159] hover:text-[#14201B]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat Perubahan
          </button>
        </div>

        {canWrite && parameters.length === 0 && tab === 'data' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLoadSample()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#FFFBEB] border border-[#F3D999] text-[#92400E] rounded-lg hover:bg-[#FEF3C7] whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            Muat Contoh Parameter Simulasi
          </button>
        )}
      </div>

      {/* Add/Edit Form */}
      {showForm && tab === 'data' && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 mb-6">
          <h3 className="text-base font-semibold text-[#14201B] mb-4">
            {editing ? 'Ubah Parameter Anggaran' : 'Tambah Parameter Anggaran'}
          </h3>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Jenis Parameter *</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value as ParameterJenis })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg bg-white"
              >
                {JENIS_OPTIONS.filter((o) => o.value !== 'all').map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode *</label>
              <input
                type="text"
                required
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                placeholder="Contoh: 5.3.5.03.02"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Nama / Uraian Resmi *</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Kode Induk</label>
              <input
                type="text"
                value={form.parentKode}
                onChange={(e) => setForm({ ...form, parentKode: e.target.value })}
                placeholder="Opsional"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Satuan (untuk SHS)</label>
              <input
                type="text"
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                placeholder="Sak / M3 / HOK"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#42524B] mb-1">Harga Standar (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.hargaStandar}
                onChange={(e) => setForm({ ...form, hargaStandar: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg font-mono tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#42524B] mb-1">Sumber Referensi / Perbup</label>
              <input
                type="text"
                value={form.referensi}
                onChange={(e) => setForm({ ...form, referensi: e.target.value })}
                placeholder="Contoh: Perbup SHS Kabupaten TA 2026"
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-lg"
              />
            </div>
            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'data' ? (
        <>
          <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#DCE3DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#60726A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode rekening atau nama..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#CBD5D0] rounded-lg focus:outline-none focus:border-[#14452F]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {JENIS_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setFilterJenis(o.value)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      filterJenis === o.value
                        ? 'bg-[#14452F] text-white'
                        : 'bg-[#F4F6F5] text-[#506159] hover:text-[#14201B]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="Data Parameter Kosong"
                  description="Impor file Excel/CSV parameter resmi Siskeudes sesuai tahun anggaran atau gunakan tombol contoh parameter simulasi untuk pengujian awal."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                      <th className="px-4 py-3">Jenis</th>
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Level</th>
                      <th className="px-4 py-3">Nama / Nomenklatur</th>
                      <th className="px-4 py-3 text-right">Standar Harga</th>
                      <th className="px-4 py-3">Referensi</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECE9]">
                    {filtered.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F9FBFA]">
                        <td className="px-4 py-2.5 text-xs text-[#506159] whitespace-nowrap">
                          {p.jenis.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono text-[#14201B] whitespace-nowrap">
                          {p.kode}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono tabular-nums text-[#506159]">
                          L{p.level || 1}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium text-[#14201B]">{p.nama}</td>
                        <td className="px-4 py-2.5 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                          {p.hargaStandar && p.hargaStandar > 0
                            ? `${formatRupiah(p.hargaStandar)}${p.satuan ? ` / ${p.satuan}` : ''}`
                            : p.satuan || '-'}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#60726A]">{p.referensi || '-'}</td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {canWrite && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="p-1.5 text-[#506159] hover:text-[#14452F] rounded hover:bg-[#EEF2F0]"
                                title="Ubah"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(p)}
                                  className="p-1.5 text-[#506159] hover:text-[#991B1B] rounded hover:bg-[#FEF2F2]"
                                  title="Hapus"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-[#60726A]">
            Catatan: Jangan menggunakan kode rekening asumsi. Gunakan parameter resmi yang diunggah
            administrator sesuai tahun anggaran dan ketentuan kabupaten setempat.
          </p>
        </>
      ) : (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Ringkasan Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE9]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#60726A]">
                      Belum ada riwayat perubahan parameter.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 text-xs font-mono text-[#506159] whitespace-nowrap">
                        {formatTanggalWaktuIndonesia(l.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-medium text-[#14201B]">{l.aksi}</td>
                      <td className="px-4 py-2.5 text-xs text-[#506159]">
                        {authEmailToLabel(l.userEmail)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#14201B]">{l.ringkasan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Parameter"
        description={`Yakin ingin menghapus parameter "${deleteTarget?.kode || ''} - ${deleteTarget?.nama || ''}"?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
