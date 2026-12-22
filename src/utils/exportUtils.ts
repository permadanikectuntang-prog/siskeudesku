import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ActivityItem,
  FinancingItem,
  IncomeItem,
  ParameterItem,
  RabItem,
  RakPlan,
  ValidationFinding,
  Village,
} from '../types';
import { MONTHS } from '../types';
import type { BudgetSummary } from './budgetEngine';
import type { ValidationReport } from './validationEngine';
import { formatNumber, formatRupiah, formatTanggalIndonesia } from './formatters';

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
}

export function downloadParameterTemplate() {
  exportToExcel('Template_Parameter_Siskeudes.xlsx', 'Parameter', [
    {
      jenis: 'rekening',
      kode: '4.1.1.01.01',
      nama: 'Bagi Hasil BUMDes',
      parentKode: '4.1.1.01',
      level: 5,
      satuan: '',
      hargaStandar: 0,
      referensi: 'Contoh Referensi Perbup',
    },
    {
      jenis: 'rekening',
      kode: '5.3.5.03.01',
      nama: 'Belanja Modal Jalan/Prasarana Jalan - Upah Tenaga Kerja',
      parentKode: '5.3.5.03',
      level: 5,
      satuan: '',
      hargaStandar: 0,
      referensi: 'Contoh Referensi Perbup',
    },
    {
      jenis: 'shs',
      kode: 'SHS-MAT-001',
      nama: 'Semen Portland 50 Kg',
      parentKode: '',
      level: 1,
      satuan: 'Sak',
      hargaStandar: 65000,
      referensi: 'Contoh SHS Kabupaten',
    },
    {
      jenis: 'sumber_dana',
      kode: 'DDS',
      nama: 'Dana Desa (DD)',
      parentKode: '',
      level: 1,
      satuan: '',
      hargaStandar: 0,
      referensi: 'Sumber Dana APBDes',
    },
  ]);
}

export function downloadRabTemplate() {
  exportToExcel('Template_RAB_Kegiatan.xlsx', 'RAB', [
    {
      kodeKegiatan: '02.03.01',
      kodeRekening: '5.3.5.03.02',
      namaRekening: 'Belanja Modal Jalan/Prasarana Jalan - Bahan Baku/Material',
      uraian: 'Semen Portland 50 Kg',
      volume: 100,
      satuan: 'Sak',
      hargaSatuan: 65000,
      sumberDana: 'DDS',
      keterangan: 'Contoh baris RAB',
    },
    {
      kodeKegiatan: '02.03.01',
      kodeRekening: '5.3.5.03.02',
      namaRekening: 'Belanja Modal Jalan/Prasarana Jalan - Bahan Baku/Material',
      uraian: 'Pasir Pasang',
      volume: 15,
      satuan: 'M3',
      hargaSatuan: 300000,
      sumberDana: 'DDS',
      keterangan: 'Contoh baris RAB',
    },
  ]);
}

export function downloadActivityTemplate() {
  exportToExcel('Template_Kegiatan_Desa.xlsx', 'Kegiatan', [
    {
      kodeBidang: '02',
      namaBidang: 'Bidang Pelaksanaan Pembangunan Desa',
      kodeSubbidang: '02.03',
      namaSubbidang: 'Sub Bidang Pekerjaan Umum dan Penataan Ruang',
      kodeKegiatan: '02.03.01',
      namaKegiatan: 'Pembangunan/Rehabilitasi/Peningkatan/Pengerasan Jalan Desa',
      lokasi: 'Dusun Krajan RT 02',
      waktuPelaksanaan: '3 Bulan',
      pelaksana: 'TPK Desa',
      keluaran: 'Jalan Beton P=150m L=3m',
      pagu: 120000000,
      sumberDana: 'DDS',
    },
  ]);
}

export function downloadRakTemplate() {
  exportToExcel('Template_RAK_12_Bulan.xlsx', 'RAK', [
    {
      kodeKegiatan: '02.03.01',
      Januari: 0,
      Februari: 0,
      Maret: 40000000,
      April: 40000000,
      Mei: 40000000,
      Juni: 0,
      Juli: 0,
      Agustus: 0,
      September: 0,
      Oktober: 0,
      November: 0,
      Desember: 0,
    },
  ]);
}

function addVillageHeader(
  doc: jsPDF,
  village: Village | null,
  tahunAnggaran: number,
  reportTitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const kab = (village?.namaKabupaten || 'KABUPATEN').toUpperCase();
  const kec = (village?.namaKecamatan || 'KECAMATAN').toUpperCase();
  const desa = (village?.namaDesa || 'DESA').toUpperCase();

  doc.text(`PEMERINTAH ${kab}`, pageWidth / 2, 14, { align: 'center' });
  doc.text(`${kec}`, pageWidth / 2, 19.5, { align: 'center' });
  doc.setFontSize(14);
  doc.text(`${desa}`, pageWidth / 2, 25.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${village?.alamatKantor || 'Alamat Kantor Desa belum dilengkapi'} · Kode Desa: ${village?.kodeDesa || '-'}`,
    pageWidth / 2,
    30.5,
    { align: 'center' }
  );

  doc.setLineWidth(0.7);
  doc.setDrawColor(20, 69, 47);
  doc.line(14, 33, pageWidth - 14, 33);
  doc.setLineWidth(0.2);
  doc.line(14, 34, pageWidth - 14, 34);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 32, 27);
  doc.text(reportTitle.toUpperCase(), pageWidth / 2, 41, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 97, 89);
  doc.text(
    `Tahun Anggaran ${tahunAnggaran} · Dokumen Simulasi Pendamping SISKEUDES 2.0.9.1 (Bukan Dokumen Resmi Pemerintah)`,
    pageWidth / 2,
    46,
    { align: 'center' }
  );
  doc.setTextColor(20, 32, 27);
  return 52;
}

function addFootersAndSignatures(doc: jsPDF, village: Village | null) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const today = formatTanggalIndonesia(new Date());

  // Signature block on final page
  doc.setPage(pageCount);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lastY = (doc as any).lastAutoTable?.finalY || 60;
  let sigY = lastY + 12;
  if (sigY > pageHeight - 40) {
    doc.addPage();
    sigY = 24;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Dicetak pada: ${today}`, 14, sigY);
  doc.text('Mengetahui,', 34, sigY + 8, { align: 'center' });
  doc.text('Kepala Desa', 34, sigY + 13, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(village?.kepalaDesa || '( ........................ )', 34, sigY + 32, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.text('Disusun oleh,', pageWidth - 42, sigY + 8, { align: 'center' });
  doc.text('Kaur Keuangan', pageWidth - 42, sigY + 13, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(village?.kaurKeuangan || '( ........................ )', pageWidth - 42, sigY + 32, { align: 'center' });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 110, 105);
    doc.text(
      `E-ANGGARAN DESA – SIMULATOR APBDESA · Tanggal cetak ${today}`,
      14,
      pageHeight - 8
    );
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

export type ReportType =
  | 'ringkasan_apbdes'
  | 'rekap_pendapatan'
  | 'rekap_belanja'
  | 'rekap_pembiayaan'
  | 'rekap_bidang'
  | 'rekap_kegiatan'
  | 'rincian_rab'
  | 'rincian_rak'
  | 'perbandingan_rab_rak'
  | 'rekap_sumber_dana'
  | 'hasil_validasi'
  | 'daftar_kesalahan';

export interface ReportContextData {
  village: Village | null;
  tahunAnggaran: number;
  summary: BudgetSummary;
  validation: ValidationReport;
  incomes: IncomeItem[];
  financings: FinancingItem[];
  activities: ActivityItem[];
  rabItems: RabItem[];
  rakPlans: RakPlan[];
  parameters: ParameterItem[];
}

export function generatePdfReport(type: ReportType, ctx: ReportContextData) {
  const isLandscape = type === 'rincian_rak' || type === 'rincian_rab' || type === 'hasil_validasi' || type === 'daftar_kesalahan';
  const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const headStyles = { fillColor: [20, 69, 47] as [number, number, number], textColor: 255, fontSize: 8.5 };
  const actMap = new Map(ctx.activities.map((a) => [a.id, a]));
  const desaSlug = (ctx.village?.namaDesa || 'Desa').replace(/\s+/g, '_');

  let title = 'Laporan APBDes';
  let startY = 52;

  switch (type) {
    case 'ringkasan_apbdes': {
      title = 'Ringkasan APBDes (Simulasi)';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['Kelompok', 'Uraian', 'Jumlah (Rp)']],
        body: [
          ['4', 'PENDAPATAN DESA', formatRupiah(ctx.summary.totalPendapatan)],
          ['4.1', '  Pendapatan Asli Desa (PAD)', formatRupiah(ctx.summary.padTotal)],
          ['4.2', '  Pendapatan Transfer', formatRupiah(ctx.summary.transferTotal)],
          ['4.3', '  Pendapatan Lain-lain', formatRupiah(ctx.summary.lainLainTotal)],
          ['5', 'BELANJA DESA (TOTAL RAB)', formatRupiah(ctx.summary.totalBelanjaRab)],
          ...ctx.summary.perBidang.map((b) => [b.kode, `  ${b.nama}`, formatRupiah(b.rab)]),
          ['', 'SURPLUS / (DEFISIT)', formatRupiah(ctx.summary.totalPendapatan - ctx.summary.totalBelanjaRab)],
          ['6', 'PEMBIAYAAN NETTO', formatRupiah(ctx.summary.pembiayaanNetto)],
          ['6.1', '  Penerimaan Pembiayaan', formatRupiah(ctx.summary.penerimaanPembiayaan)],
          ['6.2', '  Pengeluaran Pembiayaan & Penyertaan Modal', formatRupiah(ctx.summary.pengeluaranPembiayaan + ctx.summary.penyertaanModal)],
          ['', 'SISA ANGGARAN / SiLPA AKHIR', formatRupiah(ctx.summary.sisaAnggaran)],
          ['', 'TOTAL RAK (12 BULAN)', formatRupiah(ctx.summary.totalRak)],
          ['', 'SELISIH RAB - RAK', `${formatRupiah(ctx.summary.selisihRabRak)} (${ctx.summary.statusRabRak})`],
          ['', 'STATUS KELAYAKAN INPUT SISKEUDES 2.0.9.1', ctx.validation.layakInputSiskeudes ? 'LAYAK' : 'BELUM LAYAK'],
        ],
        columnStyles: { 2: { halign: 'right' } },
        styles: { fontSize: 8.5 },
      });
      break;
    }
    case 'rekap_pendapatan': {
      title = 'Rekapitulasi Pendapatan Desa';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['No', 'Kelompok', 'Kode Rekening', 'Uraian', 'Sumber Dana', 'Anggaran (Rp)']],
        body: ctx.incomes.map((i, idx) => [
          idx + 1,
          i.kelompok,
          i.kodeRekening,
          i.uraian,
          i.sumberDana,
          formatRupiah(i.anggaran),
        ]),
        foot: [['', '', '', 'TOTAL PENDAPATAN DESA', '', formatRupiah(ctx.summary.totalPendapatan)]],
        columnStyles: { 5: { halign: 'right' } },
        styles: { fontSize: 8 },
      });
      break;
    }
    case 'rekap_pembiayaan': {
      title = 'Rekapitulasi Pembiayaan Desa';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['No', 'Jenis', 'Kode Rekening', 'Uraian', 'Anggaran (Rp)']],
        body: ctx.financings.map((f, idx) => [
          idx + 1,
          f.jenis,
          f.kodeRekening,
          f.uraian,
          formatRupiah(f.anggaran),
        ]),
        foot: [['', '', '', 'PEMBIAYAAN NETTO', formatRupiah(ctx.summary.pembiayaanNetto)]],
        columnStyles: { 4: { halign: 'right' } },
        styles: { fontSize: 8 },
      });
      break;
    }
    case 'rekap_bidang':
    case 'rekap_belanja': {
      title = type === 'rekap_bidang' ? 'Rekap Anggaran per Bidang' : 'Rekap Belanja Desa';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['Kode', 'Nama Bidang', 'Jml Kegiatan', 'Pagu (Rp)', 'Total RAB (Rp)', 'Sisa Pagu (Rp)']],
        body: ctx.summary.perBidang.map((b) => [
          b.kode,
          b.nama,
          b.kegiatanCount,
          formatRupiah(b.pagu),
          formatRupiah(b.rab),
          formatRupiah(b.pagu - b.rab),
        ]),
        foot: [[
          '',
          'TOTAL',
          ctx.activities.length,
          formatRupiah(ctx.summary.totalPaguKegiatan),
          formatRupiah(ctx.summary.totalBelanjaRab),
          formatRupiah(ctx.summary.totalPaguKegiatan - ctx.summary.totalBelanjaRab),
        ]],
        columnStyles: { 2: { halign: 'center' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
        styles: { fontSize: 8 },
      });
      break;
    }
    case 'rekap_kegiatan': {
      title = 'Rekap Anggaran per Kegiatan';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['Kode', 'Kegiatan', 'Sumber Dana', 'Pagu (Rp)', 'RAB (Rp)', 'RAK (Rp)', 'Status']],
        body: ctx.summary.perKegiatan.map((k) => [
          k.kodeKegiatan,
          k.namaKegiatan,
          k.sumberDana,
          formatRupiah(k.pagu),
          formatRupiah(k.rab),
          formatRupiah(k.rak),
          k.statusRabRak,
        ]),
        columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
        styles: { fontSize: 7.5 },
      });
      break;
    }
    case 'rincian_rab': {
      title = 'Rincian Rencana Anggaran Biaya (RAB)';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['No', 'Kegiatan', 'Kode Rekening', 'Uraian Belanja', 'Volume', 'Satuan', 'Harga Satuan', 'Jumlah (Rp)', 'Sumber']],
        body: ctx.rabItems.map((r, idx) => [
          idx + 1,
          actMap.get(r.activityId)?.kodeKegiatan || '-',
          r.kodeRekening,
          r.uraian,
          formatNumber(r.volume),
          r.satuan,
          formatRupiah(r.hargaSatuan),
          formatRupiah(r.jumlahAnggaran),
          r.sumberDana,
        ]),
        foot: [['', '', '', 'TOTAL RAB BELANJA DESA', '', '', '', formatRupiah(ctx.summary.totalBelanjaRab), '']],
        columnStyles: { 4: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
        styles: { fontSize: 7.5 },
      });
      break;
    }
    case 'rincian_rak': {
      title = 'Rincian Rencana Anggaran Kas (RAK) 12 Bulan';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['Kegiatan', ...MONTHS.map((m) => m.short), 'Total']],
        body: ctx.rakPlans.map((r) => [
          actMap.get(r.activityId)?.kodeKegiatan || r.activityId,
          ...MONTHS.map((m) => formatNumber(r[m.key])),
          formatNumber(r.totalRak),
        ]),
        foot: [[
          'TOTAL',
          ...ctx.summary.perBulan.map((b) => formatNumber(b.rak)),
          formatNumber(ctx.summary.totalRak),
        ]],
        styles: { fontSize: 6.5, cellPadding: 1.5 },
        columnStyles: Object.fromEntries(
          Array.from({ length: 13 }, (_, i) => [i + 1, { halign: 'right' as const }])
        ),
      });
      break;
    }
    case 'perbandingan_rab_rak': {
      title = 'Perbandingan RAB dan RAK';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['Kode', 'Nama Kegiatan', 'Total RAB (Rp)', 'Total RAK (Rp)', 'Selisih (Rp)', 'Status']],
        body: ctx.summary.perKegiatan.map((k) => [
          k.kodeKegiatan,
          k.namaKegiatan,
          formatRupiah(k.rab),
          formatRupiah(k.rak),
          formatRupiah(k.selisihRabRak),
          k.statusRabRak,
        ]),
        foot: [[
          '',
          'TOTAL KESELURUHAN',
          formatRupiah(ctx.summary.totalBelanjaRab),
          formatRupiah(ctx.summary.totalRak),
          formatRupiah(ctx.summary.selisihRabRak),
          ctx.summary.statusRabRak,
        ]],
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
        styles: { fontSize: 8 },
      });
      break;
    }
    case 'rekap_sumber_dana': {
      title = 'Rekapitulasi Sumber Dana';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['No', 'Sumber Dana', 'Total Belanja RAB (Rp)', 'Persentase']],
        body: ctx.summary.perSumberDana.map((s, idx) => [
          idx + 1,
          s.sumberDana,
          formatRupiah(s.jumlah),
          ctx.summary.totalBelanjaRab > 0
            ? `${((s.jumlah / ctx.summary.totalBelanjaRab) * 100).toFixed(1)}%`
            : '0%',
        ]),
        foot: [['', 'TOTAL', formatRupiah(ctx.summary.totalBelanjaRab), '100%']],
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
        styles: { fontSize: 8.5 },
      });
      break;
    }
    case 'hasil_validasi':
    case 'daftar_kesalahan': {
      const list: ValidationFinding[] =
        type === 'daftar_kesalahan'
          ? ctx.validation.findings.filter((f) => f.hasil !== 'VALID')
          : ctx.validation.findings;
      title = type === 'daftar_kesalahan' ? 'Daftar Kesalahan dan Rekomendasi' : 'Hasil Pemeriksaan Anggaran';
      startY = addVillageHeader(doc, ctx.village, ctx.tahunAnggaran, title);
      autoTable(doc, {
        startY,
        headStyles,
        head: [['No', 'Jenis Pemeriksaan', 'Komponen', 'Nilai (Rp)', 'Hasil', 'Keterangan', 'Rekomendasi']],
        body: list.map((f, idx) => [
          idx + 1,
          f.jenisPemeriksaan,
          f.komponen,
          formatRupiah(f.nilaiAnggaran),
          f.hasil,
          f.keterangan,
          f.rekomendasi,
        ]),
        columnStyles: { 3: { halign: 'right' } },
        styles: { fontSize: 7 },
      });
      break;
    }
  }

  addFootersAndSignatures(doc, ctx.village);
  doc.save(`${type}_${desaSlug}_TA${ctx.tahunAnggaran}.pdf`);
}

export function exportReportToExcel(type: ReportType, ctx: ReportContextData) {
  const actMap = new Map(ctx.activities.map((a) => [a.id, a]));
  const desaSlug = (ctx.village?.namaDesa || 'Desa').replace(/\s+/g, '_');

  switch (type) {
    case 'ringkasan_apbdes':
      exportToExcel(`Ringkasan_APBDes_${desaSlug}_${ctx.tahunAnggaran}.xlsx`, 'Ringkasan', [
        { Uraian: 'Total Pendapatan Desa', Jumlah: ctx.summary.totalPendapatan },
        { Uraian: 'Pendapatan Asli Desa (PAD)', Jumlah: ctx.summary.padTotal },
        { Uraian: 'Pendapatan Transfer', Jumlah: ctx.summary.transferTotal },
        { Uraian: 'Pendapatan Lain-lain', Jumlah: ctx.summary.lainLainTotal },
        { Uraian: 'Total Belanja Desa (RAB)', Jumlah: ctx.summary.totalBelanjaRab },
        { Uraian: 'Pembiayaan Netto', Jumlah: ctx.summary.pembiayaanNetto },
        { Uraian: 'Sisa Anggaran / SiLPA Akhir', Jumlah: ctx.summary.sisaAnggaran },
        { Uraian: 'Total RAK', Jumlah: ctx.summary.totalRak },
        { Uraian: 'Selisih RAB - RAK', Jumlah: ctx.summary.selisihRabRak },
      ]);
      break;
    case 'rekap_pendapatan':
      exportToExcel(
        `Pendapatan_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'Pendapatan',
        ctx.incomes.map((i) => ({
          Kelompok: i.kelompok,
          KodeRekening: i.kodeRekening,
          NamaRekening: i.namaRekening,
          Uraian: i.uraian,
          SumberDana: i.sumberDana,
          Anggaran: i.anggaran,
          Keterangan: i.keterangan || '',
        }))
      );
      break;
    case 'rekap_pembiayaan':
      exportToExcel(
        `Pembiayaan_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'Pembiayaan',
        ctx.financings.map((f) => ({
          Jenis: f.jenis,
          KodeRekening: f.kodeRekening,
          NamaRekening: f.namaRekening,
          Uraian: f.uraian,
          Anggaran: f.anggaran,
          Keterangan: f.keterangan || '',
        }))
      );
      break;
    case 'rekap_bidang':
    case 'rekap_belanja':
      exportToExcel(
        `Rekap_Bidang_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'Bidang',
        ctx.summary.perBidang.map((b) => ({
          KodeBidang: b.kode,
          NamaBidang: b.nama,
          JumlahKegiatan: b.kegiatanCount,
          Pagu: b.pagu,
          TotalRAB: b.rab,
          SisaPagu: b.pagu - b.rab,
        }))
      );
      break;
    case 'rekap_kegiatan':
    case 'perbandingan_rab_rak':
      exportToExcel(
        `Perbandingan_RAB_RAK_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'RAB_RAK',
        ctx.summary.perKegiatan.map((k) => ({
          KodeKegiatan: k.kodeKegiatan,
          NamaKegiatan: k.namaKegiatan,
          SumberDana: k.sumberDana,
          Pagu: k.pagu,
          TotalRAB: k.rab,
          TotalRAK: k.rak,
          SelisihRAB_RAK: k.selisihRabRak,
          Status: k.statusRabRak,
        }))
      );
      break;
    case 'rincian_rab':
      exportToExcel(
        `Rincian_RAB_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'RAB',
        ctx.rabItems.map((r) => ({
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
      break;
    case 'rincian_rak':
      exportToExcel(
        `Rincian_RAK_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'RAK',
        ctx.rakPlans.map((r) => ({
          KodeKegiatan: actMap.get(r.activityId)?.kodeKegiatan || r.activityId,
          Januari: r.m1,
          Februari: r.m2,
          Maret: r.m3,
          April: r.m4,
          Mei: r.m5,
          Juni: r.m6,
          Juli: r.m7,
          Agustus: r.m8,
          September: r.m9,
          Oktober: r.m10,
          November: r.m11,
          Desember: r.m12,
          TotalRAK: r.totalRak,
        }))
      );
      break;
    case 'rekap_sumber_dana':
      exportToExcel(
        `Sumber_Dana_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'SumberDana',
        ctx.summary.perSumberDana.map((s) => ({
          SumberDana: s.sumberDana,
          Jumlah: s.jumlah,
        }))
      );
      break;
    case 'hasil_validasi':
    case 'daftar_kesalahan':
      exportToExcel(
        `Validasi_${desaSlug}_${ctx.tahunAnggaran}.xlsx`,
        'Validasi',
        (type === 'daftar_kesalahan'
          ? ctx.validation.findings.filter((f) => f.hasil !== 'VALID')
          : ctx.validation.findings
        ).map((f) => ({
          Tahap: f.stage,
          JenisPemeriksaan: f.jenisPemeriksaan,
          Komponen: f.komponen,
          NilaiAnggaran: f.nilaiAnggaran,
          Hasil: f.hasil,
          Keterangan: f.keterangan,
          Rekomendasi: f.rekomendasi,
        }))
      );
      break;
  }
}
