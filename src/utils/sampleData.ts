import type { ParameterJenis } from '../types';

export interface SampleParameterDef {
  jenis: ParameterJenis;
  kode: string;
  nama: string;
  parentKode?: string;
  level?: number;
  satuan?: string;
  hargaStandar?: number;
  referensi: string;
}

// Data contoh / simulasi pengujian — BUKAN database resmi Siskeudes.
// Admin tetap wajib mengunggah parameter resmi kabupaten untuk penggunaan sebenarnya.
export const SAMPLE_PARAMETERS: SampleParameterDef[] = [
  // Bidang resmi
  { jenis: 'bidang', kode: '01', nama: 'Bidang Penyelenggaraan Pemerintahan Desa', level: 1, referensi: 'Struktur Umum Permendagri 20/2018' },
  { jenis: 'bidang', kode: '02', nama: 'Bidang Pelaksanaan Pembangunan Desa', level: 1, referensi: 'Struktur Umum Permendagri 20/2018' },
  { jenis: 'bidang', kode: '03', nama: 'Bidang Pembinaan Kemasyarakatan', level: 1, referensi: 'Struktur Umum Permendagri 20/2018' },
  { jenis: 'bidang', kode: '04', nama: 'Bidang Pemberdayaan Masyarakat', level: 1, referensi: 'Struktur Umum Permendagri 20/2018' },
  { jenis: 'bidang', kode: '05', nama: 'Bidang Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa', level: 1, referensi: 'Struktur Umum Permendagri 20/2018' },

  // Sumber Dana
  { jenis: 'sumber_dana', kode: 'DDS', nama: 'Dana Desa (DD)', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'sumber_dana', kode: 'ADD', nama: 'Alokasi Dana Desa (ADD)', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'sumber_dana', kode: 'PAD', nama: 'Pendapatan Asli Desa (PAD)', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'sumber_dana', kode: 'PBH', nama: 'Bagi Hasil Pajak dan Retribusi', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'sumber_dana', kode: 'PBP', nama: 'Bantuan Keuangan Provinsi', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'sumber_dana', kode: 'PBK', nama: 'Bantuan Keuangan Kabupaten', level: 1, referensi: 'Contoh Simulasi' },

  // Satuan
  { jenis: 'satuan', kode: 'SAT-SAK', nama: 'Sak', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-M3', nama: 'M3', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-BH', nama: 'Buah', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-HOK', nama: 'HOK', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-OB', nama: 'OB', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-LS', nama: 'Ls', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-PKT', nama: 'Paket', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'satuan', kode: 'SAT-KG', nama: 'Kg', level: 1, referensi: 'Contoh Simulasi' },

  // Rekening Pendapatan (contoh 5 level)
  { jenis: 'rekening', kode: '4', nama: 'PENDAPATAN', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.1', nama: 'Pendapatan Asli Desa', parentKode: '4', level: 2, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.1.1', nama: 'Hasil Usaha Desa', parentKode: '4.1', level: 3, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.1.1.01', nama: 'Bagi Hasil BUMDes', parentKode: '4.1.1', level: 4, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.1.1.01.01', nama: 'Bagi Hasil BUMDes', parentKode: '4.1.1.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.2.1.01.01', nama: 'Dana Desa', parentKode: '4.2.1.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.2.2.01.01', nama: 'Bagi Hasil Pajak dan Retribusi', parentKode: '4.2.2.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.2.3.01.01', nama: 'Alokasi Dana Desa', parentKode: '4.2.3.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '4.3.6.01.01', nama: 'Pendapatan Lain-lain (Bunga Bank)', parentKode: '4.3.6.01', level: 5, referensi: 'Contoh Simulasi' },

  // Rekening Belanja (contoh 5 level)
  { jenis: 'rekening', kode: '5', nama: 'BELANJA', level: 1, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.1.1.01.01', nama: 'Penghasilan Tetap Kepala Desa', parentKode: '5.1.1.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.1.2.01.01', nama: 'Penghasilan Tetap Perangkat Desa', parentKode: '5.1.2.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.2.1.01.01', nama: 'Belanja Alat Tulis Kantor dan Benda Pos', parentKode: '5.2.1.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.2.1.06.01', nama: 'Belanja Barang Konsumsi (Makan/Minum)', parentKode: '5.2.1.06', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.3.5.03.01', nama: 'Belanja Modal Jalan - Upah Tenaga Kerja', parentKode: '5.3.5.03', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.3.5.03.02', nama: 'Belanja Modal Jalan - Bahan Baku/Material', parentKode: '5.3.5.03', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '5.4.1.01.01', nama: 'Belanja Tidak Terduga / BLT Desa', parentKode: '5.4.1.01', level: 5, referensi: 'Contoh Simulasi' },

  // Rekening Pembiayaan
  { jenis: 'rekening', kode: '6.1.1.01.01', nama: 'SILPA Tahun Sebelumnya', parentKode: '6.1.1.01', level: 5, referensi: 'Contoh Simulasi' },
  { jenis: 'rekening', kode: '6.2.2.01.01', nama: 'Penyertaan Modal Desa (BUMDes)', parentKode: '6.2.2.01', level: 5, referensi: 'Contoh Simulasi' },

  // Standar Harga Satuan (contoh)
  { jenis: 'shs', kode: 'SHS-001', nama: 'Semen', satuan: 'Sak', hargaStandar: 65000, referensi: 'SHS Contoh Simulasi' },
  { jenis: 'shs', kode: 'SHS-002', nama: 'Pasir', satuan: 'M3', hargaStandar: 300000, referensi: 'SHS Contoh Simulasi' },
  { jenis: 'shs', kode: 'SHS-003', nama: 'Batu bata', satuan: 'Buah', hargaStandar: 1000, referensi: 'SHS Contoh Simulasi' },
  { jenis: 'shs', kode: 'SHS-004', nama: 'Batu split', satuan: 'M3', hargaStandar: 340000, referensi: 'SHS Contoh Simulasi' },
  { jenis: 'shs', kode: 'SHS-005', nama: 'HOK Tukang', satuan: 'HOK', hargaStandar: 120000, referensi: 'SHS Contoh Simulasi' },
  { jenis: 'shs', kode: 'SHS-006', nama: 'HOK Pekerja', satuan: 'HOK', hargaStandar: 95000, referensi: 'SHS Contoh Simulasi' },
];
