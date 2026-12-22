import { FileSpreadsheet, FileText } from 'lucide-react';
import {
  exportReportToExcel,
  generatePdfReport,
  type ReportContextData,
  type ReportType,
} from '../utils/exportUtils';
import { EmptyState, PageHeader } from './UiPrimitives';

const REPORT_CATALOG: { id: ReportType; title: string; desc: string }[] = [
  { id: 'ringkasan_apbdes', title: 'Ringkasan APBDes', desc: 'Rekap lengkap Pendapatan, Belanja per bidang, Pembiayaan, dan status kelayakan.' },
  { id: 'rekap_pendapatan', title: 'Rekap Pendapatan Desa', desc: 'Rincian PAD, Transfer, dan Pendapatan Lain-lain beserta sumber dana.' },
  { id: 'rekap_belanja', title: 'Rekap Belanja Desa', desc: 'Ringkasan belanja per bidang dibanding pagu anggaran.' },
  { id: 'rekap_pembiayaan', title: 'Rekap Pembiayaan Desa', desc: 'Penerimaan, pengeluaran, penyertaan modal, dan pembiayaan netto.' },
  { id: 'rekap_bidang', title: 'Rekap Anggaran per Bidang', desc: 'Distribusi anggaran 5 Bidang resmi Permendagri 20/2018.' },
  { id: 'rekap_kegiatan', title: 'Rekap Anggaran per Kegiatan', desc: 'Daftar kegiatan lengkap dengan pagu, RAB, RAK, dan status.' },
  { id: 'rincian_rab', title: 'Rincian RAB', desc: 'Seluruh baris volume, satuan, harga satuan, dan jumlah anggaran.' },
  { id: 'rincian_rak', title: 'Rincian RAK 12 Bulan', desc: 'Jadwal penarikan kas bulanan Januari sampai Desember.' },
  { id: 'perbandingan_rab_rak', title: 'Perbandingan RAB dan RAK', desc: 'Pemeriksaan selisih dan status kepatuhan kunci SISKEUDES 2.0.9.1.' },
  { id: 'rekap_sumber_dana', title: 'Rekap Sumber Dana', desc: 'Proporsi belanja berdasarkan kode sumber dana (DDS, ADD, PAD, dll.).' },
  { id: 'hasil_validasi', title: 'Hasil Pemeriksaan Anggaran', desc: 'Seluruh hasil pemeriksaan 5 tahap termasuk status VALID.' },
  { id: 'daftar_kesalahan', title: 'Daftar Kesalahan dan Rekomendasi', desc: 'Khusus temuan Perlu Perbaikan dan Perlu Verifikasi untuk bahan koreksi.' },
];

export function LaporanView({
  ctx,
  notify,
}: {
  ctx: ReportContextData;
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  if (!ctx.village) {
    return (
      <EmptyState
        title="Pilih Desa Terlebih Dahulu"
        description="Pilih data desa pada menu Data Desa agar kop laporan dan identitas penandatangan dapat dicetak."
      />
    );
  }

  const handlePdf = (id: ReportType) => {
    try {
      generatePdfReport(id, ctx);
      notify('success', 'Laporan PDF berhasil diunduh.');
    } catch {
      notify('error', 'Gagal membuat file PDF.');
    }
  };

  const handleExcel = (id: ReportType) => {
    try {
      exportReportToExcel(id, ctx);
      notify('success', 'Laporan Excel berhasil diunduh.');
    } catch {
      notify('error', 'Gagal membuat file Excel.');
    }
  };

  return (
    <div>
      <PageHeader
        title={`Laporan PDF & Excel · TA ${ctx.tahunAnggaran}`}
        subtitle={`Seluruh dokumen PDF otomatis dilengkapi Kop Pemerintah ${ctx.village.namaDesa}, tahun anggaran, tanggal cetak, halaman, dan kolom tanda tangan.`}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_CATALOG.map((rep, idx) => (
          <div
            key={rep.id}
            className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <p className="text-[11px] font-mono text-[#60726A] mb-1">
                {String(idx + 1).padStart(2, '0')}
              </p>
              <h3 className="text-sm font-semibold text-[#14201B]">{rep.title}</h3>
              <p className="text-xs text-[#506159] mt-1 leading-relaxed">{rep.desc}</p>
            </div>
            <div className="flex items-center gap-2 pt-3 border-t border-[#E7ECE9]">
              <button
                type="button"
                onClick={() => handlePdf(rep.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => handleExcel(rep.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] text-[#14201B] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
