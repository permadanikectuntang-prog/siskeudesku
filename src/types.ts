import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'super_admin' | 'admin_kecamatan' | 'operator_desa' | 'viewer';

export type ValidationStatus =
  | 'VALID'
  | 'PERLU PERBAIKAN'
  | 'PERLU VERIFIKASI'
  | 'BELUM DIPERIKSA';

export type ParameterJenis =
  | 'bidang'
  | 'subbidang'
  | 'kegiatan'
  | 'rekening'
  | 'sumber_dana'
  | 'satuan'
  | 'shs';

export type IncomeKelompok = 'PAD' | 'TRANSFER' | 'LAIN_LAIN';

export type FinancingJenis =
  | 'PENERIMAAN'
  | 'PENGELUARAN'
  | 'PENYERTAAN_MODAL'
  | 'LAINNYA';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'IMPORT'
  | 'EXPORT'
  | 'VALIDATE';

export type MenuKey =
  | 'dashboard'
  | 'data_desa'
  | 'parameter'
  | 'pendapatan'
  | 'belanja'
  | 'pembiayaan'
  | 'kegiatan'
  | 'paket'
  | 'rab'
  | 'rak'
  | 'validasi'
  | 'analisis_ai'
  | 'perbandingan'
  | 'laporan'
  | 'pengaturan';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  desaId?: string;
  kabupaten?: string;
  kecamatan?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Village {
  id: string;
  kodeDesa: string;
  namaDesa: string;
  namaKecamatan: string;
  namaKabupaten: string;
  kepalaDesa?: string;
  sekdes?: string;
  kaurKeuangan?: string;
  alamatKantor?: string;
  ownerUid: string;
  statusAktif: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BudgetYearConfig {
  id: string;
  tahunAnggaran: number;
  versiSiskeudes: string;
  lockRakValidation: boolean;
  statusValidasi: ValidationStatus;
  catatanKecamatan?: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ParameterItem {
  id: string;
  jenis: ParameterJenis;
  kode: string;
  nama: string;
  parentKode?: string;
  level?: number;
  satuan?: string;
  hargaStandar?: number;
  tahunAnggaran: number;
  referensi?: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ParameterLog {
  id: string;
  parameterId: string;
  aksi: 'CREATE' | 'UPDATE' | 'DELETE' | 'IMPORT';
  ringkasan: string;
  userEmail: string;
  userId: string;
  createdAt?: Timestamp;
}

export interface IncomeItem {
  id: string;
  kelompok: IncomeKelompok;
  kodeRekening: string;
  namaRekening: string;
  uraian: string;
  sumberDana: string;
  anggaran: number;
  keterangan?: string;
  tahunAnggaran: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FinancingItem {
  id: string;
  jenis: FinancingJenis;
  kodeRekening: string;
  namaRekening: string;
  uraian: string;
  anggaran: number;
  keterangan?: string;
  tahunAnggaran: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityItem {
  id: string;
  kodeBidang: string;
  namaBidang: string;
  kodeSubbidang: string;
  namaSubbidang: string;
  kodeKegiatan: string;
  namaKegiatan: string;
  lokasi?: string;
  waktuPelaksanaan?: string;
  pelaksana?: string;
  keluaran?: string;
  pagu: number;
  sumberDana: string;
  tahunAnggaran: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PackageItem {
  id: string;
  activityId: string;
  namaPaket: string;
  paguPaket: number;
  sumberDana: string;
  keterangan?: string;
  tahunAnggaran: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RabItem {
  id: string;
  activityId: string;
  packageId?: string;
  kodeRekening: string;
  namaRekening: string;
  uraian: string;
  volume: number;
  satuan: string;
  hargaSatuan: number;
  jumlahAnggaran: number;
  sumberDana: string;
  keterangan?: string;
  tahunAnggaran: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RakPlan {
  id: string;
  activityId: string;
  tahunAnggaran: number;
  m1: number;
  m2: number;
  m3: number;
  m4: number;
  m5: number;
  m6: number;
  m7: number;
  m8: number;
  m9: number;
  m10: number;
  m11: number;
  m12: number;
  totalRak: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReviewNote {
  id: string;
  tahunAnggaran: number;
  modul: string;
  status: ValidationStatus;
  catatan: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  userRole: UserRole;
  villageId: string;
  modul: string;
  aksi: AuditAction;
  targetId: string;
  ringkasan: string;
  sebelum?: string;
  sesudah?: string;
  createdAt?: Timestamp;
}

export interface ValidationFinding {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5;
  jenisPemeriksaan: string;
  komponen: string;
  nilaiAnggaran: number;
  hasil: ValidationStatus;
  keterangan: string;
  rekomendasi: string;
}

export interface AiAnalysisResult {
  summary: string;
  calculationFindings: string[];
  priceFindings: string[];
  duplicateWarnings: string[];
  accountAlignmentFindings: string[];
  recommendations: string[];
  disclaimer: string;
}

export const MONTHS = [
  { key: 'm1', label: 'Januari', short: 'Jan' },
  { key: 'm2', label: 'Februari', short: 'Feb' },
  { key: 'm3', label: 'Maret', short: 'Mar' },
  { key: 'm4', label: 'April', short: 'Apr' },
  { key: 'm5', label: 'Mei', short: 'Mei' },
  { key: 'm6', label: 'Juni', short: 'Jun' },
  { key: 'm7', label: 'Juli', short: 'Jul' },
  { key: 'm8', label: 'Agustus', short: 'Agu' },
  { key: 'm9', label: 'September', short: 'Sep' },
  { key: 'm10', label: 'Oktober', short: 'Okt' },
  { key: 'm11', label: 'November', short: 'Nov' },
  { key: 'm12', label: 'Desember', short: 'Des' },
] as const;

export const BIDANG_RESMI = [
  { kode: '01', nama: 'Bidang Penyelenggaraan Pemerintahan Desa' },
  { kode: '02', nama: 'Bidang Pelaksanaan Pembangunan Desa' },
  { kode: '03', nama: 'Bidang Pembinaan Kemasyarakatan' },
  { kode: '04', nama: 'Bidang Pemberdayaan Masyarakat' },
  { kode: '05', nama: 'Bidang Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa' },
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin_kecamatan: 'Admin Kecamatan',
  operator_desa: 'Operator Desa',
  viewer: 'Pimpinan / Viewer',
};

export const BOOTSTRAPPED_ADMIN_EMAIL = 'permadanikectuntang@gmail.com';
