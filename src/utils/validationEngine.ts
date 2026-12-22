import type {
  ActivityItem,
  BudgetYearConfig,
  FinancingItem,
  IncomeItem,
  PackageItem,
  ParameterItem,
  RabItem,
  RakPlan,
  ValidationFinding,
  ValidationStatus,
  Village,
} from '../types';
import { calcLineTotal, computeBudgetSummary, sumRakMonths } from './budgetEngine';
import { formatRupiah } from './formatters';

export interface ValidationReport {
  overallStatus: ValidationStatus;
  layakInputSiskeudes: boolean;
  lockRakValidation: boolean;
  counts: {
    valid: number;
    perluPerbaikan: number;
    perluVerifikasi: number;
    belumDiperiksa: number;
  };
  findings: ValidationFinding[];
}

export function runBudgetValidation(params: {
  village: Village | null;
  budgetConfig: BudgetYearConfig | null;
  tahunAnggaran: number;
  parameters: ParameterItem[];
  incomes: IncomeItem[];
  financings: FinancingItem[];
  activities: ActivityItem[];
  packages: PackageItem[];
  rabItems: RabItem[];
  rakPlans: RakPlan[];
}): ValidationReport {
  const {
    village,
    budgetConfig,
    tahunAnggaran,
    parameters,
    incomes,
    financings,
    activities,
    packages,
    rabItems,
    rakPlans,
  } = params;

  const lockRakValidation = budgetConfig ? budgetConfig.lockRakValidation : true;
  const findings: ValidationFinding[] = [];
  let seq = 1;
  const push = (
    stage: 1 | 2 | 3 | 4 | 5,
    jenisPemeriksaan: string,
    komponen: string,
    nilaiAnggaran: number,
    hasil: ValidationStatus,
    keterangan: string,
    rekomendasi: string
  ) => {
    findings.push({
      id: `val_${seq++}`,
      stage,
      jenisPemeriksaan,
      komponen,
      nilaiAnggaran,
      hasil,
      keterangan,
      rekomendasi,
    });
  };

  const rekeningSet = new Set(
    parameters.filter((p) => p.jenis === 'rekening').map((p) => p.kode.trim())
  );
  const shsList = parameters.filter((p) => p.jenis === 'shs' && Number(p.hargaStandar || 0) > 0);
  const summary = computeBudgetSummary(incomes, financings, activities, packages, rabItems, rakPlans);

  // ==================== PEMERIKSAAN 1: KELENGKAPAN DATA ====================
  if (!village) {
    push(
      1,
      'Kelengkapan Data',
      'Identitas Desa',
      0,
      'BELUM DIPERIKSA',
      'Data desa aktif belum dipilih atau belum dibuat.',
      'Tambahkan dan pilih identitas desa pada modul Data Desa.'
    );
  } else {
    const missing: string[] = [];
    if (!village.kodeDesa) missing.push('Kode Desa');
    if (!village.namaDesa) missing.push('Nama Desa');
    if (!village.namaKecamatan) missing.push('Kecamatan');
    if (!village.namaKabupaten) missing.push('Kabupaten');
    if (!village.kepalaDesa) missing.push('Kepala Desa');
    if (!village.sekdes) missing.push('Sekretaris Desa');
    if (!village.kaurKeuangan) missing.push('Kaur Keuangan');

    if (missing.length > 0) {
      push(
        1,
        'Kelengkapan Data',
        `Identitas ${village.namaDesa}`,
        0,
        'PERLU PERBAIKAN',
        `Kolom belum lengkap: ${missing.join(', ')}.`,
        'Lengkapi seluruh identitas desa dan perangkat keuangan untuk kop laporan resmi.'
      );
    } else {
      push(
        1,
        'Kelengkapan Data',
        `Identitas ${village.namaDesa} (TA ${tahunAnggaran})`,
        0,
        'VALID',
        'Seluruh identitas desa, kode desa, dan pejabat penandatangan sudah terisi.',
        'Tidak diperlukan tindakan.'
      );
    }
  }

  if (activities.length === 0) {
    push(
      1,
      'Kelengkapan Data',
      'Struktur Kegiatan Desa',
      0,
      'BELUM DIPERIKSA',
      'Belum ada kegiatan yang diinput untuk tahun anggaran ini.',
      'Tambahkan kegiatan sesuai Bidang dan Subbidang pada modul Data Kegiatan.'
    );
  } else {
    const incompleteActs = activities.filter(
      (a) => !a.kodeBidang || !a.kodeSubbidang || !a.kodeKegiatan || !a.sumberDana
    );
    if (incompleteActs.length > 0) {
      push(
        1,
        'Kelengkapan Data',
        'Kelengkapan Kode Kegiatan & Sumber Dana',
        0,
        'PERLU PERBAIKAN',
        `${incompleteActs.length} kegiatan belum memiliki kode bidang/subbidang/sumber dana lengkap.`,
        'Lengkapi atribut klasifikasi kegiatan sesuai parameter resmi.'
      );
    } else {
      push(
        1,
        'Kelengkapan Data',
        `Daftar Kegiatan (${activities.length} kegiatan)`,
        summary.totalPaguKegiatan,
        'VALID',
        'Seluruh kegiatan memiliki bidang, subbidang, kode kegiatan, dan sumber dana.',
        'Tidak diperlukan tindakan.'
      );
    }
  }

  // Validasi kode rekening terhadap master parameter (jika master sudah diunggah)
  if (rekeningSet.size === 0 && (incomes.length > 0 || rabItems.length > 0)) {
    push(
      1,
      'Kelengkapan Data',
      'Master Parameter Kode Rekening',
      0,
      'PERLU VERIFIKASI',
      'Master parameter kode rekening resmi kabupaten belum tersedia pada tahun anggaran ini.',
      'Impor file Excel/CSV parameter resmi Siskeudes melalui modul Parameter Anggaran.'
    );
  } else if (rekeningSet.size > 0) {
    const unknownRabAccounts = rabItems.filter((item) => !rekeningSet.has(item.kodeRekening.trim()));
    const unknownIncAccounts = incomes.filter((item) => !rekeningSet.has(item.kodeRekening.trim()));
    if (unknownRabAccounts.length > 0 || unknownIncAccounts.length > 0) {
      const sample = [...unknownRabAccounts, ...unknownIncAccounts]
        .slice(0, 3)
        .map((x) => x.kodeRekening)
        .join(', ');
      push(
        1,
        'Kelengkapan Data',
        'Validasi Kode Rekening terhadap Parameter',
        unknownRabAccounts.reduce((a, b) => a + b.jumlahAnggaran, 0) +
          unknownIncAccounts.reduce((a, b) => a + b.anggaran, 0),
        'PERLU PERBAIKAN',
        `Ditemukan ${unknownRabAccounts.length + unknownIncAccounts.length} kode rekening yang tidak terdaftar di parameter master (contoh: ${sample}).`,
        'Perbaiki kode rekening sesuai hierarki Akun-Kelompok-Jenis-Objek-Rincian Objek atau perbarui master parameter.'
      );
    } else {
      push(
        1,
        'Kelengkapan Data',
        'Validasi Kode Rekening',
        summary.totalPendapatan + summary.totalBelanjaRab,
        'VALID',
        'Seluruh kode rekening pendapatan dan rincian RAB cocok dengan parameter master.',
        'Tidak diperlukan tindakan.'
      );
    }
  }

  // Check paket kegiatan linkage
  const rabWithoutPaket = rabItems.filter((r) => !r.packageId);
  if (packages.length > 0 && rabWithoutPaket.length > 0) {
    push(
      1,
      'Kelengkapan Data',
      'Keterkaitan Rincian RAB ke Paket Kegiatan',
      rabWithoutPaket.reduce((a, b) => a + b.jumlahAnggaran, 0),
      'PERLU VERIFIKASI',
      `${rabWithoutPaket.length} rincian RAB belum dikaitkan dengan paket kegiatan tertentu.`,
      'Pastikan rincian belanja fisik/pengadaan telah dikelompokkan dalam paket kegiatan bila diperlukan di Siskeudes.'
    );
  }

  // ==================== PEMERIKSAAN 2: PERHITUNGAN ====================
  const mathErrors = rabItems.filter((item) => {
    const expected = calcLineTotal(item.volume, item.hargaSatuan);
    return Math.round(item.jumlahAnggaran) !== expected;
  });

  if (mathErrors.length > 0) {
    push(
      2,
      'Perhitungan',
      'Perkalian Volume × Harga Satuan pada RAB',
      mathErrors.reduce((a, b) => a + b.jumlahAnggaran, 0),
      'PERLU PERBAIKAN',
      `Terdapat ${mathErrors.length} baris RAB dengan hasil perkalian tidak sesuai (contoh: ${mathErrors[0].uraian}).`,
      'Edit dan simpan ulang baris RAB agar Jumlah Anggaran sama persis dengan Volume × Harga Satuan.'
    );
  } else if (rabItems.length > 0) {
    push(
      2,
      'Perhitungan',
      `Perhitungan ${rabItems.length} Baris RAB`,
      summary.totalBelanjaRab,
      'VALID',
      'Seluruh baris RAB memenuhi rumus Jumlah Anggaran = Volume × Harga Satuan secara tepat.',
      'Tidak diperlukan tindakan.'
    );
  }

  const rakMathErrors = rakPlans.filter(
    (rak) => Math.round(rak.totalRak) !== sumRakMonths(rak)
  );
  if (rakMathErrors.length > 0) {
    push(
      2,
      'Perhitungan',
      'Penjumlahan 12 Bulan pada RAK',
      rakMathErrors.reduce((a, b) => a + b.totalRak, 0),
      'PERLU PERBAIKAN',
      `${rakMathErrors.length} jadwal RAK memiliki total tersimpan yang berbeda dari jumlah Januari–Desember.`,
      'Buka modul RAK dan simpan ulang distribusi bulanan kegiatan terkait.'
    );
  }

  // APBDes Balance check
  if (incomes.length > 0 || rabItems.length > 0) {
    if (summary.silpaSurplusDefisit < 0) {
      push(
        2,
        'Perhitungan',
        'Keseimbangan APBDes (Pendapatan + Pembiayaan Netto - Belanja)',
        summary.silpaSurplusDefisit,
        'PERLU PERBAIKAN',
        `APBDes mengalami DEFISIT sebesar ${formatRupiah(Math.abs(summary.silpaSurplusDefisit))}. Total belanja melampaui pendapatan dan pembiayaan netto.`,
        'Kurangi rincian belanja, sesuaikan pendapatan, atau pastikan penerimaan pembiayaan (SiLPA tahun lalu) telah diinput.'
      );
    } else if (summary.silpaSurplusDefisit > 0) {
      push(
        2,
        'Perhitungan',
        'Keseimbangan APBDes (Surplus / Sisa Anggaran)',
        summary.silpaSurplusDefisit,
        'PERLU VERIFIKASI',
        `Terdapat surplus/sisa anggaran sebesar ${formatRupiah(summary.silpaSurplusDefisit)} yang belum teralokasikan ke belanja atau pengeluaran pembiayaan.`,
        'Pastikan surplus ditutup melalui penyertaan modal/pengeluaran pembiayaan atau alokasi kegiatan sesuai ketentuan.'
      );
    } else {
      push(
        2,
        'Perhitungan',
        'Keseimbangan APBDes',
        summary.totalBelanjaRab,
        'VALID',
        'APBDes berimbang (Pendapatan + Pembiayaan Netto = Belanja).',
        'Tidak diperlukan tindakan.'
      );
    }
  }

  // ==================== PEMERIKSAAN 3: PAGU ANGGARAN ====================
  for (const act of summary.perKegiatan) {
    if (act.rab > act.pagu) {
      push(
        3,
        'Pagu Anggaran',
        `Pagu Kegiatan: ${act.kodeKegiatan} ${act.namaKegiatan}`,
        act.rab - act.pagu,
        'PERLU PERBAIKAN',
        `Total RAB (${formatRupiah(act.rab)}) melebihi Pagu Kegiatan (${formatRupiah(act.pagu)}) sebesar ${formatRupiah(act.rab - act.pagu)}.`,
        'Kurangi rincian RAB atau sesuaikan pagu kegiatan berdasarkan hasil Musdes/RKPDes.'
      );
    }
  }
  const overBudgetCount = summary.perKegiatan.filter((a) => a.rab > a.pagu).length;
  if (activities.length > 0 && overBudgetCount === 0) {
    push(
      3,
      'Pagu Anggaran',
      'Kesesuaian Pagu Seluruh Kegiatan',
      summary.totalBelanjaRab,
      'VALID',
      'Tidak ada kegiatan yang total RAB-nya melebihi pagu.',
      'Tidak diperlukan tindakan.'
    );
  }

  const rabMissingDetail = rabItems.filter((r) => !r.uraian.trim() || !r.sumberDana.trim());
  if (rabMissingDetail.length > 0) {
    push(
      3,
      'Pagu Anggaran',
      'Kelengkapan Uraian & Sumber Dana RAB',
      rabMissingDetail.reduce((a, b) => a + b.jumlahAnggaran, 0),
      'PERLU PERBAIKAN',
      `${rabMissingDetail.length} rincian RAB belum memiliki uraian belanja atau sumber dana.`,
      'Isi uraian dan sumber dana pada setiap baris RAB.'
    );
  }

  // Detect potential duplicate line items (same activity + same account + same description)
  const dupTracker = new Map<string, RabItem[]>();
  for (const item of rabItems) {
    const key = `${item.activityId}|${item.kodeRekening.trim().toLowerCase()}|${item.uraian.trim().toLowerCase()}`;
    const list = dupTracker.get(key) || [];
    list.push(item);
    dupTracker.set(key, list);
  }
  const duplicateGroups = Array.from(dupTracker.values()).filter((g) => g.length > 1);
  if (duplicateGroups.length > 0) {
    for (const grp of duplicateGroups.slice(0, 5)) {
      push(
        3,
        'Pagu Anggaran',
        `Potensi Penganggaran Ganda: ${grp[0].uraian}`,
        grp.reduce((a, b) => a + b.jumlahAnggaran, 0),
        'PERLU VERIFIKASI',
        `Ditemukan ${grp.length} rincian dengan kegiatan, kode rekening (${grp[0].kodeRekening}), dan uraian yang sama.`,
        'Periksa apakah item tersebut benar-benar berbeda tahapan/lokasi atau merupakan input ganda.'
      );
    }
  }

  // ==================== PEMERIKSAAN 4: RAB DAN RAK (KUNCI SISKEUDES 2.0.9.1) ====================
  if (summary.totalBelanjaRab === 0 && summary.totalRak === 0) {
    push(
      4,
      'RAB dan RAK',
      'Keseimbangan RAB vs RAK',
      0,
      'BELUM DIPERIKSA',
      'Belum ada data RAB maupun RAK yang diinput.',
      'Susun RAB kegiatan terlebih dahulu lalu bagi penarikan ke 12 bulan pada modul RAK.'
    );
  } else {
    if (summary.selisihRabRak === 0) {
      push(
        4,
        'RAB dan RAK',
        'Total RAB vs Total RAK Keseluruhan',
        summary.totalBelanjaRab,
        'VALID',
        `SESUAI. Total RAB (${formatRupiah(summary.totalBelanjaRab)}) sama persis dengan Total RAK (${formatRupiah(summary.totalRak)}).`,
        'Tidak diperlukan tindakan.'
      );
    } else if (summary.selisihRabRak > 0) {
      push(
        4,
        'RAB dan RAK',
        'Total RAB vs Total RAK Keseluruhan',
        summary.selisihRabRak,
        lockRakValidation ? 'PERLU PERBAIKAN' : 'PERLU VERIFIKASI',
        `RAK KURANG sebesar ${formatRupiah(summary.selisihRabRak)} (RAB: ${formatRupiah(summary.totalBelanjaRab)} | RAK: ${formatRupiah(summary.totalRak)}). ${
          lockRakValidation ? 'Penguncian Siskeudes 2.0.9.1 aktif: tidak dapat dinyatakan LAYAK.' : ''
        }`,
        'Alokasikan sisa nominal ke bulan Januari–Desember pada modul RAK agar selisih menjadi Rp0.'
      );
    } else {
      push(
        4,
        'RAB dan RAK',
        'Total RAB vs Total RAK Keseluruhan',
        Math.abs(summary.selisihRabRak),
        lockRakValidation ? 'PERLU PERBAIKAN' : 'PERLU VERIFIKASI',
        `RAK LEBIH sebesar ${formatRupiah(Math.abs(summary.selisihRabRak))} (RAB: ${formatRupiah(summary.totalBelanjaRab)} | RAK: ${formatRupiah(summary.totalRak)}). ${
          lockRakValidation ? 'Penguncian Siskeudes 2.0.9.1 aktif: tidak dapat dinyatakan LAYAK.' : ''
        }`,
        'Kurangi nominal alokasi bulanan RAK agar tepat sama dengan total RAB.'
      );
    }

    // Per-activity RAB vs RAK mismatch
    for (const act of summary.perKegiatan) {
      if (act.rab > 0 || act.rak > 0) {
        if (act.selisihRabRak !== 0) {
          push(
            4,
            'RAB dan RAK',
            `Kegiatan ${act.kodeKegiatan}: ${act.namaKegiatan}`,
            Math.abs(act.selisihRabRak),
            'PERLU PERBAIKAN',
            `${act.statusRabRak} sebesar ${formatRupiah(Math.abs(act.selisihRabRak))} (RAB: ${formatRupiah(act.rab)}, RAK: ${formatRupiah(act.rak)}).`,
            'Sesuaikan distribusi kas 12 bulan untuk kegiatan ini pada modul RAK.'
          );
        }
      }
    }
  }

  // ==================== PEMERIKSAAN 5: KEWAJARAN ANGGARAN ====================
  const zeroVolItems = rabItems.filter((r) => r.volume <= 0 || r.hargaSatuan <= 0);
  if (zeroVolItems.length > 0) {
    push(
      5,
      'Kewajaran Anggaran',
      'Volume atau Harga Satuan Bernilai Nol',
      0,
      'PERLU PERBAIKAN',
      `${zeroVolItems.length} baris RAB memiliki volume atau harga satuan bernilai 0.`,
      'Hapus baris yang tidak terpakai atau lengkapi volume serta harga satuan riil.'
    );
  }

  if (shsList.length === 0 && rabItems.length > 0) {
    push(
      5,
      'Kewajaran Anggaran',
      'Perbandingan Standar Harga Satuan (SHS)',
      summary.totalBelanjaRab,
      'PERLU VERIFIKASI',
      'Belum ada data Standar Harga Satuan (SHS) resmi yang diunggah untuk pembanding otomatis.',
      'Unggah data SHS kabupaten pada modul Parameter Anggaran agar kewajaran harga dapat diuji otomatis.'
    );
  } else if (shsList.length > 0) {
    let shsWarnings = 0;
    for (const item of rabItems) {
      const desc = item.uraian.trim().toLowerCase();
      const matchedShs = shsList.find(
        (s) =>
          desc.includes(s.nama.trim().toLowerCase()) ||
          s.nama.trim().toLowerCase().includes(desc)
      );
      if (matchedShs && matchedShs.hargaStandar && item.hargaSatuan > matchedShs.hargaStandar) {
        shsWarnings++;
        const diffPerUnit = item.hargaSatuan - matchedShs.hargaStandar;
        const totalDiff = Math.round(diffPerUnit * item.volume);
        push(
          5,
          'Kewajaran Anggaran',
          `Harga Melebihi SHS: ${item.uraian}`,
          totalDiff,
          'PERLU VERIFIKASI',
          `Harga input ${formatRupiah(item.hargaSatuan)}/${item.satuan} lebih tinggi ${formatRupiah(diffPerUnit)} dari SHS "${matchedShs.nama}" (${formatRupiah(matchedShs.hargaStandar)}/${matchedShs.satuan || item.satuan}). Dampak total: +${formatRupiah(totalDiff)}.`,
          'Perlu verifikasi dasar harga pasar, spesifikasi teknis, pajak, atau ongkos angkut. Peringatan ini bukan vonis pelanggaran regulasi.'
        );
      }
    }
    if (shsWarnings === 0 && rabItems.length > 0) {
      push(
        5,
        'Kewajaran Anggaran',
        'Perbandingan Harga Satuan terhadap SHS',
        summary.totalBelanjaRab,
        'VALID',
        'Tidak ditemukan harga satuan RAB yang melampaui data SHS yang terunggah.',
        'Tetap lakukan verifikasi kewajaran harga survei lokal sebelum pengadaan.'
      );
    }
  }

  // Also check activities without keluaran
  const missingKeluaran = activities.filter((a) => !a.keluaran || !a.keluaran.trim());
  if (missingKeluaran.length > 0) {
    push(
      5,
      'Kewajaran Anggaran',
      'Keluaran (Output) Kegiatan',
      missingKeluaran.reduce((a, b) => a + b.pagu, 0),
      'PERLU VERIFIKASI',
      `${missingKeluaran.length} kegiatan belum mencantumkan target keluaran/output terukur.`,
      'Isi indikator keluaran kegiatan agar kesesuaian antara belanja dan hasil dapat dievaluasi.'
    );
  }

  const counts = {
    valid: findings.filter((f) => f.hasil === 'VALID').length,
    perluPerbaikan: findings.filter((f) => f.hasil === 'PERLU PERBAIKAN').length,
    perluVerifikasi: findings.filter((f) => f.hasil === 'PERLU VERIFIKASI').length,
    belumDiperiksa: findings.filter((f) => f.hasil === 'BELUM DIPERIKSA').length,
  };

  let overallStatus: ValidationStatus = 'VALID';
  if (counts.perluPerbaikan > 0) overallStatus = 'PERLU PERBAIKAN';
  else if (counts.belumDiperiksa > 0) overallStatus = 'BELUM DIPERIKSA';
  else if (counts.perluVerifikasi > 0) overallStatus = 'PERLU VERIFIKASI';

  // Critical Siskeudes 2.0.9.1 rule: never mark LAYAK if RAB != RAK when lock enabled
  const rakMismatchBlocking = lockRakValidation && summary.selisihRabRak !== 0;
  const layakInputSiskeudes =
    counts.perluPerbaikan === 0 &&
    counts.belumDiperiksa === 0 &&
    !rakMismatchBlocking &&
    summary.totalBelanjaRab > 0;

  return {
    overallStatus,
    layakInputSiskeudes,
    lockRakValidation,
    counts,
    findings,
  };
}

export function findShsMatch(
  uraian: string,
  parameters: ParameterItem[]
): ParameterItem | null {
  const clean = uraian.trim().toLowerCase();
  if (clean.length < 3) return null;
  const shsList = parameters.filter((p) => p.jenis === 'shs' && Number(p.hargaStandar || 0) > 0);
  return (
    shsList.find((s) => clean.includes(s.nama.trim().toLowerCase())) ||
    shsList.find((s) => s.nama.trim().toLowerCase().includes(clean)) ||
    null
  );
}
