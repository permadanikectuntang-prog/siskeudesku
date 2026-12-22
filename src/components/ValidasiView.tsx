import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  MessageSquarePlus,
  Trash2,
} from 'lucide-react';
import type {
  ReviewNote,
  UserProfile,
  ValidationStatus,
  Village,
} from '../types';
import { ROLE_LABELS } from '../types';
import { deleteReviewNote, saveReviewNote } from '../services/firestoreService';
import type { ValidationReport } from '../utils/validationEngine';
import {
  extractErrorMessage,
  formatRupiah,
  formatTanggalWaktuIndonesia,
} from '../utils/formatters';
import { PageHeader, StatusTag } from './UiPrimitives';

const STAGES = [
  { id: 0, label: 'Semua Tahap' },
  { id: 1, label: '1. Kelengkapan' },
  { id: 2, label: '2. Perhitungan' },
  { id: 3, label: '3. Pagu' },
  { id: 4, label: '4. RAB & RAK' },
  { id: 5, label: '5. Kewajaran' },
];

export function ValidasiView({
  user,
  village,
  tahunAnggaran,
  validation,
  reviewNotes,
  canAddNote,
  isAdmin,
  onExportPdf,
  onExportExcel,
  onRefresh,
  notify,
}: {
  user: UserProfile;
  village: Village | null;
  tahunAnggaran: number;
  validation: ValidationReport;
  reviewNotes: ReviewNote[];
  canAddNote: boolean;
  isAdmin: boolean;
  onExportPdf: () => void;
  onExportExcel: () => void;
  onRefresh: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [stageFilter, setStageFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ValidationStatus | 'ALL'>('ALL');
  const [noteForm, setNoteForm] = useState({
    modul: 'RAB & RAK',
    status: 'PERLU PERBAIKAN' as ValidationStatus,
    catatan: '',
  });
  const [savingNote, setSavingNote] = useState(false);

  const filtered = useMemo(() => {
    return validation.findings.filter((f) => {
      if (stageFilter !== 0 && f.stage !== stageFilter) return false;
      if (statusFilter !== 'ALL' && f.hasil !== statusFilter) return false;
      return true;
    });
  }, [validation.findings, stageFilter, statusFilter]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!village || !noteForm.catatan.trim()) {
      notify('error', 'Isi catatan koreksi terlebih dahulu.');
      return;
    }
    setSavingNote(true);
    try {
      await saveReviewNote(user, village.id, tahunAnggaran, noteForm);
      setNoteForm({ ...noteForm, catatan: '' });
      await onRefresh();
      notify('success', 'Catatan pemeriksaan berhasil disimpan.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!village) return;
    try {
      await deleteReviewNote(user, village.id, noteId);
      await onRefresh();
      notify('success', 'Catatan pemeriksaan dihapus.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title={`Validasi Anggaran Otomatis · TA ${tahunAnggaran}`}
        subtitle="Pemeriksaan 5 tahap (Kelengkapan, Perhitungan, Pagu, RAB vs RAK, dan Kewajaran) pendamping SISKEUDES 2.0.9.1."
        actions={
          <>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Excel
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Cetak PDF Hasil
            </button>
          </>
        }
      />

      {/* Overall Result Summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <div className="md:col-span-2 bg-white border border-[#DCE3DF] rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#506159] mb-1">Kelayakan Input SISKEUDES 2.0.9.1</p>
            <StatusTag
              status={validation.layakInputSiskeudes ? 'LAYAK' : 'BELUM LAYAK'}
            />
            <p className="text-[11px] text-[#60726A] mt-2 flex items-center gap-1">
              <Lock className="w-3 h-3 shrink-0" />
              Kunci RAB = RAK: {validation.lockRakValidation ? 'Aktif' : 'Nonaktif'}
            </p>
          </div>
          {validation.layakInputSiskeudes && (
            <CheckCircle2 className="w-8 h-8 text-[#14532D] shrink-0" />
          )}
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Valid</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#14532D] mt-1">
            {validation.counts.valid}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Perlu Perbaikan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#991B1B] mt-1">
            {validation.counts.perluPerbaikan}
          </p>
        </div>
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-4">
          <p className="text-xs text-[#506159]">Perlu Verifikasi</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#92400E] mt-1">
            {validation.counts.perluVerifikasi}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden mb-6">
        <div className="p-4 border-b border-[#DCE3DF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {STAGES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStageFilter(st.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  stageFilter === st.id
                    ? 'bg-[#14452F] text-white'
                    : 'bg-[#F4F6F5] text-[#506159] hover:text-[#14201B]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ValidationStatus | 'ALL')}
            className="px-3 py-1.5 text-xs border border-[#CBD5D0] rounded-lg bg-white"
          >
            <option value="ALL">Semua Hasil</option>
            <option value="VALID">VALID</option>
            <option value="PERLU PERBAIKAN">PERLU PERBAIKAN</option>
            <option value="PERLU VERIFIKASI">PERLU VERIFIKASI</option>
            <option value="BELUM DIPERIKSA">BELUM DIPERIKSA</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                <th className="px-3 py-3 text-center">No</th>
                <th className="px-3 py-3">Jenis Pemeriksaan</th>
                <th className="px-3 py-3">Komponen</th>
                <th className="px-3 py-3 text-right">Nilai Anggaran</th>
                <th className="px-3 py-3">Hasil</th>
                <th className="px-3 py-3">Keterangan</th>
                <th className="px-3 py-3">Rekomendasi Perbaikan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#60726A]">
                    Tidak ada temuan untuk filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((f, idx) => (
                  <tr key={f.id} className="hover:bg-[#F9FBFA]">
                    <td className="px-3 py-3 text-xs font-mono text-center text-[#506159]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-[#14201B] whitespace-nowrap">
                      {f.stage}. {f.jenisPemeriksaan}
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-[#14201B]">
                      {f.komponen}
                    </td>
                    <td className="px-3 py-3 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                      {formatRupiah(f.nilaiAnggaran)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusTag status={f.hasil} />
                    </td>
                    <td className="px-3 py-3 text-xs text-[#506159] max-w-xs leading-relaxed">
                      {f.keterangan}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#14201B] max-w-xs leading-relaxed">
                      {f.rekomendasi}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kecamatan Review Notes */}
      {village && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#14201B] mb-1">
            Catatan Koreksi & Tindak Lanjut Pemeriksa (Kecamatan / Desa)
          </h3>
          <p className="text-xs text-[#506159] mb-4">
            Dokumentasikan hasil telaah dan perbaikan sebelum rancangan diajukan ke input resmi.
          </p>

          {canAddNote && (
            <form onSubmit={(e) => void handleSaveNote(e)} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-5 pb-5 border-b border-[#E7ECE9]">
              <div>
                <label className="block text-[11px] font-medium text-[#506159] mb-1">Modul</label>
                <select
                  value={noteForm.modul}
                  onChange={(e) => setNoteForm({ ...noteForm, modul: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-[#CBD5D0] rounded-lg bg-white"
                >
                  <option>RAB & RAK</option>
                  <option>Pendapatan</option>
                  <option>Belanja / Kegiatan</option>
                  <option>Pembiayaan</option>
                  <option>Kode Rekening</option>
                  <option>SHS / Kewajaran</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#506159] mb-1">Status</label>
                <select
                  value={noteForm.status}
                  onChange={(e) => setNoteForm({ ...noteForm, status: e.target.value as ValidationStatus })}
                  className="w-full px-3 py-2 text-xs border border-[#CBD5D0] rounded-lg bg-white"
                >
                  <option value="PERLU PERBAIKAN">PERLU PERBAIKAN</option>
                  <option value="PERLU VERIFIKASI">PERLU VERIFIKASI</option>
                  <option value="VALID">VALID</option>
                </select>
              </div>
              <div className="md:col-span-2 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-[#506159] mb-1">Catatan Koreksi</label>
                  <input
                    type="text"
                    required
                    value={noteForm.catatan}
                    onChange={(e) => setNoteForm({ ...noteForm, catatan: e.target.value })}
                    placeholder="Tulis temuan atau arahan koreksi..."
                    className="w-full px-3 py-2 text-xs border border-[#CBD5D0] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] whitespace-nowrap disabled:opacity-50"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Simpan
                </button>
              </div>
            </form>
          )}

          {reviewNotes.length === 0 ? (
            <p className="text-xs text-[#60726A] py-4 text-center">
              Belum ada catatan pemeriksaan untuk TA {tahunAnggaran}.
            </p>
          ) : (
            <div className="divide-y divide-[#E7ECE9]">
              {reviewNotes.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <StatusTag status={n.status} />
                      <span className="text-xs font-semibold text-[#14201B]">{n.modul}</span>
                      <span className="text-[11px] text-[#60726A]">
                        {n.authorName} ({ROLE_LABELS[n.authorRole]}) · {formatTanggalWaktuIndonesia(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#42524B] leading-relaxed">{n.catatan}</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteNote(n.id)}
                      className="p-1.5 text-[#60726A] hover:text-[#991B1B] rounded"
                      title="Hapus catatan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
