import type {
  ActivityItem,
  FinancingItem,
  IncomeItem,
  PackageItem,
  RabItem,
  RakPlan,
} from '../types';
import { BIDANG_RESMI, MONTHS } from '../types';

export function calcLineTotal(volume: number, hargaSatuan: number): number {
  const v = Number.isFinite(volume) && volume >= 0 ? volume : 0;
  const h = Number.isFinite(hargaSatuan) && hargaSatuan >= 0 ? hargaSatuan : 0;
  return Math.round(v * h);
}

export function sumRakMonths(rak: Partial<RakPlan>): number {
  return MONTHS.reduce((acc, m) => acc + Math.round(Number(rak[m.key] || 0)), 0);
}

export interface BudgetSummary {
  padTotal: number;
  transferTotal: number;
  lainLainTotal: number;
  totalPendapatan: number;
  totalBelanjaRab: number;
  totalPaguKegiatan: number;
  penerimaanPembiayaan: number;
  pengeluaranPembiayaan: number;
  penyertaanModal: number;
  pembiayaanLainnya: number;
  pembiayaanNetto: number;
  silpaSurplusDefisit: number;
  totalRak: number;
  selisihRabRak: number;
  statusRabRak: 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH';
  sisaAnggaran: number;
  perBidang: { kode: string; nama: string; pagu: number; rab: number; kegiatanCount: number }[];
  perSumberDana: { sumberDana: string; jumlah: number }[];
  perBulan: { key: string; bulan: string; short: string; rak: number }[];
  perKegiatan: {
    activityId: string;
    kodeKegiatan: string;
    namaKegiatan: string;
    kodeBidang: string;
    sumberDana: string;
    pagu: number;
    rab: number;
    rak: number;
    selisihPagu: number;
    selisihRabRak: number;
    statusRabRak: 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH';
  }[];
  perRekening: { kodeRekening: string; namaRekening: string; jumlah: number; count: number }[];
  perPaket: { packageId: string; activityId: string; namaPaket: string; paguPaket: number; rab: number }[];
}

export function computeBudgetSummary(
  incomes: IncomeItem[],
  financings: FinancingItem[],
  activities: ActivityItem[],
  packages: PackageItem[],
  rabItems: RabItem[],
  rakPlans: RakPlan[]
): BudgetSummary {
  let padTotal = 0;
  let transferTotal = 0;
  let lainLainTotal = 0;
  for (const inc of incomes) {
    const val = Math.round(Number(inc.anggaran || 0));
    if (inc.kelompok === 'PAD') padTotal += val;
    else if (inc.kelompok === 'TRANSFER') transferTotal += val;
    else lainLainTotal += val;
  }
  const totalPendapatan = padTotal + transferTotal + lainLainTotal;

  let penerimaanPembiayaan = 0;
  let pengeluaranPembiayaan = 0;
  let penyertaanModal = 0;
  let pembiayaanLainnya = 0;
  for (const f of financings) {
    const val = Math.round(Number(f.anggaran || 0));
    if (f.jenis === 'PENERIMAAN') penerimaanPembiayaan += val;
    else if (f.jenis === 'PENGELUARAN') pengeluaranPembiayaan += val;
    else if (f.jenis === 'PENYERTAAN_MODAL') penyertaanModal += val;
    else pembiayaanLainnya += val;
  }
  const pembiayaanNetto =
    penerimaanPembiayaan - (pengeluaranPembiayaan + penyertaanModal) + pembiayaanLainnya;

  const rabByActivity = new Map<string, number>();
  const rabByPackage = new Map<string, number>();
  const sumberDanaMap = new Map<string, number>();
  const rekeningMap = new Map<string, { kodeRekening: string; namaRekening: string; jumlah: number; count: number }>();

  let totalBelanjaRab = 0;
  for (const item of rabItems) {
    const amount = Math.round(Number(item.jumlahAnggaran || 0));
    totalBelanjaRab += amount;
    rabByActivity.set(item.activityId, (rabByActivity.get(item.activityId) || 0) + amount);
    if (item.packageId) {
      rabByPackage.set(item.packageId, (rabByPackage.get(item.packageId) || 0) + amount);
    }
    const sd = item.sumberDana || 'Belum Diisi';
    sumberDanaMap.set(sd, (sumberDanaMap.get(sd) || 0) + amount);

    const existingRek = rekeningMap.get(item.kodeRekening);
    if (existingRek) {
      existingRek.jumlah += amount;
      existingRek.count += 1;
    } else {
      rekeningMap.set(item.kodeRekening, {
        kodeRekening: item.kodeRekening,
        namaRekening: item.namaRekening,
        jumlah: amount,
        count: 1,
      });
    }
  }

  const rakByActivity = new Map<string, number>();
  const perBulanTotals = MONTHS.map((m) => ({ key: m.key, bulan: m.label, short: m.short, rak: 0 }));
  let totalRak = 0;

  for (const rak of rakPlans) {
    let rowSum = 0;
    MONTHS.forEach((m, idx) => {
      const val = Math.round(Number(rak[m.key] || 0));
      perBulanTotals[idx].rak += val;
      rowSum += val;
    });
    rakByActivity.set(rak.activityId, (rakByActivity.get(rak.activityId) || 0) + rowSum);
    totalRak += rowSum;
  }

  const selisihRabRak = totalBelanjaRab - totalRak;
  const statusRabRak: 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH' =
    selisihRabRak === 0 ? 'SESUAI' : selisihRabRak > 0 ? 'RAK KURANG' : 'RAK LEBIH';

  const totalPaguKegiatan = activities.reduce((a, b) => a + Math.round(Number(b.pagu || 0)), 0);

  const perBidangMap = new Map<string, { kode: string; nama: string; pagu: number; rab: number; kegiatanCount: number }>();
  for (const b of BIDANG_RESMI) {
    perBidangMap.set(b.kode, { kode: b.kode, nama: b.nama, pagu: 0, rab: 0, kegiatanCount: 0 });
  }

  const perKegiatan = activities.map((act) => {
    const rab = rabByActivity.get(act.id) || 0;
    const rak = rakByActivity.get(act.id) || 0;
    const pagu = Math.round(Number(act.pagu || 0));
    const diff = rab - rak;
    const status: 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH' =
      diff === 0 ? 'SESUAI' : diff > 0 ? 'RAK KURANG' : 'RAK LEBIH';

    const bid = perBidangMap.get(act.kodeBidang) || {
      kode: act.kodeBidang,
      nama: act.namaBidang,
      pagu: 0,
      rab: 0,
      kegiatanCount: 0,
    };
    bid.pagu += pagu;
    bid.rab += rab;
    bid.kegiatanCount += 1;
    perBidangMap.set(act.kodeBidang, bid);

    return {
      activityId: act.id,
      kodeKegiatan: act.kodeKegiatan,
      namaKegiatan: act.namaKegiatan,
      kodeBidang: act.kodeBidang,
      sumberDana: act.sumberDana,
      pagu,
      rab,
      rak,
      selisihPagu: pagu - rab,
      selisihRabRak: diff,
      statusRabRak: status,
    };
  });

  const perPaket = packages.map((pkg) => ({
    packageId: pkg.id,
    activityId: pkg.activityId,
    namaPaket: pkg.namaPaket,
    paguPaket: Math.round(Number(pkg.paguPaket || 0)),
    rab: rabByPackage.get(pkg.id) || 0,
  }));

  const silpaSurplusDefisit = totalPendapatan + pembiayaanNetto - totalBelanjaRab;
  const sisaAnggaran = totalPendapatan + pembiayaanNetto - totalBelanjaRab;

  return {
    padTotal,
    transferTotal,
    lainLainTotal,
    totalPendapatan,
    totalBelanjaRab,
    totalPaguKegiatan,
    penerimaanPembiayaan,
    pengeluaranPembiayaan,
    penyertaanModal,
    pembiayaanLainnya,
    pembiayaanNetto,
    silpaSurplusDefisit,
    totalRak,
    selisihRabRak,
    statusRabRak,
    sisaAnggaran,
    perBidang: Array.from(perBidangMap.values()),
    perSumberDana: Array.from(sumberDanaMap.entries())
      .map(([sumberDana, jumlah]) => ({ sumberDana, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah),
    perBulan: perBulanTotals,
    perKegiatan,
    perRekening: Array.from(rekeningMap.values()).sort((a, b) =>
      a.kodeRekening.localeCompare(b.kodeRekening)
    ),
    perPaket,
  };
}

export function getAccountLevel(kode: string): number {
  const clean = kode.trim();
  if (!clean) return 0;
  const parts = clean.split('.').filter(Boolean);
  return Math.min(5, Math.max(1, parts.length));
}

export function distributeRakEqually(total: number): number[] {
  const rounded = Math.max(0, Math.round(total));
  const base = Math.floor(rounded / 12);
  const remainder = rounded - base * 12;
  return Array.from({ length: 12 }, (_, idx) => (idx === 11 ? base + remainder : base));
}

export function distributeRakByPercentages(total: number, percentages: number[]): number[] {
  const rounded = Math.max(0, Math.round(total));
  const raw = percentages.slice(0, 12).map((p) => (Math.max(0, p) / 100) * rounded);
  const floored = raw.map((v) => Math.floor(v));
  const sumFloored = floored.reduce((a, b) => a + b, 0);
  const diff = rounded - sumFloored;
  if (percentages.length > 0 && sumFloored >= 0) {
    // put remainder in last non-zero month or December
    let targetIdx = 11;
    for (let i = 11; i >= 0; i--) {
      if ((percentages[i] || 0) > 0) {
        targetIdx = i;
        break;
      }
    }
    floored[targetIdx] = Math.max(0, floored[targetIdx] + diff);
  }
  return floored;
}
