import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ActivityItem,
  AuditAction,
  AuditLog,
  BudgetYearConfig,
  FinancingItem,
  IncomeItem,
  PackageItem,
  ParameterItem,
  ParameterLog,
  RabItem,
  RakPlan,
  ReviewNote,
  UserProfile,
  UserRole,
  ValidationStatus,
  Village,
} from '../types';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../types';
import { safeId, safeJsonPreview, truncateStr } from '../utils/formatters';
import { authEmailToLabel, formatVillageDisplayName } from '../utils/authHelpers';
import { SAMPLE_PARAMETERS } from '../utils/sampleData';

// ======================== USER PROFILE ========================
export async function ensureUserProfile(
  authUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
  },
  initialMeta?: {
    displayName?: string;
    desaId?: string;
    kabupaten?: string;
    kecamatan?: string;
  }
): Promise<UserProfile> {
  const path = `users/${authUser.uid}`;
  try {
    const ref = doc(db, 'users', authUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = authUser.email || '';
    const isBootstrap = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const role: UserRole = isBootstrap ? 'super_admin' : 'operator_desa';

    const fallbackName = authEmailToLabel(email);
    const profileData = {
      uid: authUser.uid,
      email: truncateStr(email, 200),
      displayName: truncateStr(
        initialMeta?.displayName || authUser.displayName || fallbackName || 'Pengguna',
        120
      ),
      role,
      desaId: truncateStr(initialMeta?.desaId || '', 128),
      kabupaten: truncateStr(initialMeta?.kabupaten || 'Kabupaten Semarang', 120),
      kecamatan: truncateStr(initialMeta?.kecamatan || 'Kecamatan Bringin', 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profileData);
    return {
      uid: authUser.uid,
      email: profileData.email,
      displayName: profileData.displayName,
      role,
      desaId: profileData.desaId,
      kabupaten: profileData.kabupaten,
      kecamatan: profileData.kecamatan,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function registerVillageAccount(
  authUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
  },
  meta: {
    namaDesa: string;
    kodeDesa: string;
    namaKecamatan: string;
    namaKabupaten: string;
  }
): Promise<{ user: UserProfile; villageId: string }> {
  const formattedDesa = formatVillageDisplayName(meta.namaDesa);
  const kecamatan = truncateStr(meta.namaKecamatan || 'Kecamatan Bringin', 120);
  const kabupaten = truncateStr(meta.namaKabupaten || 'Kabupaten Semarang', 120);
  const kodeDesa = truncateStr(meta.kodeDesa, 40);

  // 1. Pastikan dokumen /users/{uid} ada terlebih dahulu agar rule create /villages/{id} lolos cek userRole() == 'operator_desa'
  const profile = await ensureUserProfile(authUser, {
    displayName: formattedDesa,
    kabupaten,
    kecamatan,
  });

  // 2. Buat dokumen desa baru jika user belum memiliki desaId
  if (profile.desaId) {
    return { user: profile, villageId: profile.desaId };
  }

  const villageId = safeId('desa');
  const villagePath = `villages/${villageId}`;
  try {
    await setDoc(doc(db, 'villages', villageId), {
      kodeDesa,
      namaDesa: truncateStr(formattedDesa, 120),
      namaKecamatan: kecamatan,
      namaKabupaten: kabupaten,
      kepalaDesa: '',
      sekdes: '',
      kaurKeuangan: '',
      alamatKantor: '',
      ownerUid: authUser.uid,
      statusAktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, villagePath);
  }

  // 3. Tautkan desaId ke profil user
  await updateUserProfile(
    authUser.uid,
    {
      displayName: formattedDesa,
      desaId: villageId,
      kecamatan,
      kabupaten,
    },
    false
  );

  const updatedProfile: UserProfile = {
    ...profile,
    displayName: formattedDesa,
    desaId: villageId,
    kecamatan,
    kabupaten,
  };

  await logAuditEvent({
    user: updatedProfile,
    villageId,
    modul: 'Data Desa',
    aksi: 'CREATE',
    targetId: villageId,
    ringkasan: `Registrasi akun desa baru ${formattedDesa} (${kodeDesa})`,
    sesudah: { namaDesa: formattedDesa, kodeDesa, namaKecamatan: kecamatan, namaKabupaten: kabupaten },
  });

  return { user: updatedProfile, villageId };
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; role?: UserRole; desaId?: string; kabupaten?: string; kecamatan?: string },
  isAdmin: boolean
) {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) payload.displayName = truncateStr(updates.displayName, 120);
    if (updates.desaId !== undefined) payload.desaId = truncateStr(updates.desaId, 128);
    if (updates.kabupaten !== undefined) payload.kabupaten = truncateStr(updates.kabupaten, 120);
    if (updates.kecamatan !== undefined) payload.kecamatan = truncateStr(updates.kecamatan, 120);
    if (isAdmin && updates.role !== undefined) payload.role = updates.role;
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ======================== AUDIT LOG ========================
export async function logAuditEvent(params: {
  user: UserProfile;
  villageId: string;
  modul: string;
  aksi: AuditAction;
  targetId: string;
  ringkasan: string;
  sebelum?: unknown;
  sesudah?: unknown;
}) {
  const logId = safeId('log');
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      userId: params.user.uid,
      userEmail: truncateStr(params.user.email, 200),
      userRole: params.user.role,
      villageId: truncateStr(params.villageId || 'global', 128),
      modul: truncateStr(params.modul, 80),
      aksi: params.aksi,
      targetId: truncateStr(params.targetId, 128),
      ringkasan: truncateStr(params.ringkasan, 400),
      sebelum: params.sebelum !== undefined ? safeJsonPreview(params.sebelum, 1900) : '',
      sesudah: params.sesudah !== undefined ? safeJsonPreview(params.sesudah, 1900) : '',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log skipped:', error);
  }
}

export async function listAuditLogs(user: UserProfile): Promise<AuditLog[]> {
  const path = 'audit_logs';
  try {
    const isAdmin = user.role === 'super_admin' || user.role === 'admin_kecamatan';
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, path),
          where('userId', '==', user.uid),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as AuditLog)
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ======================== VILLAGES ========================
export async function listVillages(user: UserProfile): Promise<Village[]> {
  const path = 'villages';
  try {
    const isPrivileged =
      user.role === 'super_admin' ||
      user.role === 'admin_kecamatan' ||
      user.role === 'viewer';

    const q = isPrivileged
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('ownerUid', '==', user.uid), limit(50));

    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Village);

    if (!isPrivileged && user.desaId && !rows.some((v) => v.id === user.desaId)) {
      const assignedSnap = await getDoc(doc(db, 'villages', user.desaId));
      if (assignedSnap.exists()) {
        rows.push({ id: assignedSnap.id, ...assignedSnap.data() } as Village);
      }
    }

    return rows.sort((a, b) => a.namaDesa.localeCompare(b.namaDesa));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVillage(
  user: UserProfile,
  data: Omit<Village, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: Village
): Promise<string> {
  const id = existingId || safeId('desa');
  const path = `villages/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'villages', id), {
        kodeDesa: truncateStr(data.kodeDesa, 40),
        namaDesa: truncateStr(data.namaDesa, 120),
        namaKecamatan: truncateStr(data.namaKecamatan, 120),
        namaKabupaten: truncateStr(data.namaKabupaten, 120),
        kepalaDesa: truncateStr(data.kepalaDesa, 120),
        sekdes: truncateStr(data.sekdes, 120),
        kaurKeuangan: truncateStr(data.kaurKeuangan, 120),
        alamatKantor: truncateStr(data.alamatKantor, 300),
        statusAktif: Boolean(data.statusAktif),
        updatedAt: serverTimestamp(),
      });
      await logAuditEvent({
        user,
        villageId: id,
        modul: 'Data Desa',
        aksi: 'UPDATE',
        targetId: id,
        ringkasan: `Memperbarui identitas ${data.namaDesa}`,
        sebelum: prev,
        sesudah: data,
      });
    } else {
      await setDoc(doc(db, 'villages', id), {
        kodeDesa: truncateStr(data.kodeDesa, 40),
        namaDesa: truncateStr(data.namaDesa, 120),
        namaKecamatan: truncateStr(data.namaKecamatan, 120),
        namaKabupaten: truncateStr(data.namaKabupaten, 120),
        kepalaDesa: truncateStr(data.kepalaDesa, 120),
        sekdes: truncateStr(data.sekdes, 120),
        kaurKeuangan: truncateStr(data.kaurKeuangan, 120),
        alamatKantor: truncateStr(data.alamatKantor, 300),
        ownerUid: user.uid,
        statusAktif: Boolean(data.statusAktif),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAuditEvent({
        user,
        villageId: id,
        modul: 'Data Desa',
        aksi: 'CREATE',
        targetId: id,
        ringkasan: `Menambahkan desa baru ${data.namaDesa}`,
        sesudah: data,
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteVillage(user: UserProfile, id: string, namaDesa: string) {
  const path = `villages/${id}`;
  try {
    await deleteDoc(doc(db, 'villages', id));
    await logAuditEvent({
      user,
      villageId: id,
      modul: 'Data Desa',
      aksi: 'DELETE',
      targetId: id,
      ringkasan: `Menghapus desa ${namaDesa}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ======================== BUDGET YEAR CONFIG ========================
export async function getBudgetConfig(
  villageId: string,
  tahunAnggaran: number
): Promise<BudgetYearConfig | null> {
  const path = `villages/${villageId}/budgets/${tahunAnggaran}`;
  try {
    const snap = await getDoc(doc(db, 'villages', villageId, 'budgets', String(tahunAnggaran)));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as BudgetYearConfig;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBudgetConfig(
  user: UserProfile,
  villageId: string,
  tahunAnggaran: number,
  updates: {
    versiSiskeudes?: string;
    lockRakValidation?: boolean;
    statusValidasi?: ValidationStatus;
    catatanKecamatan?: string;
  },
  existing: BudgetYearConfig | null
) {
  const docId = String(tahunAnggaran);
  const path = `villages/${villageId}/budgets/${docId}`;
  try {
    const ref = doc(db, 'villages', villageId, 'budgets', docId);
    if (existing) {
      await updateDoc(ref, {
        versiSiskeudes: truncateStr(updates.versiSiskeudes ?? existing.versiSiskeudes, 30),
        lockRakValidation: updates.lockRakValidation ?? existing.lockRakValidation,
        statusValidasi: updates.statusValidasi ?? existing.statusValidasi,
        catatanKecamatan: truncateStr(updates.catatanKecamatan ?? existing.catatanKecamatan ?? '', 1000),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        tahunAnggaran,
        versiSiskeudes: truncateStr(updates.versiSiskeudes ?? '2.0.9.1', 30),
        lockRakValidation: updates.lockRakValidation ?? true,
        statusValidasi: updates.statusValidasi ?? 'BELUM DIPERIKSA',
        catatanKecamatan: truncateStr(updates.catatanKecamatan ?? '', 1000),
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditEvent({
      user,
      villageId,
      modul: 'Konfigurasi Tahun Anggaran',
      aksi: existing ? 'UPDATE' : 'CREATE',
      targetId: docId,
      ringkasan: `Pengaturan TA ${tahunAnggaran} diperbarui`,
      sesudah: updates,
    });
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// ======================== PARAMETERS ========================
export async function listParameters(tahunAnggaran: number): Promise<ParameterItem[]> {
  const path = 'parameters';
  try {
    const q = query(
      collection(db, path),
      where('tahunAnggaran', '==', tahunAnggaran),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as ParameterItem)
      .sort((a, b) => a.jenis.localeCompare(b.jenis) || a.kode.localeCompare(b.kode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listParameterLogs(user: UserProfile): Promise<ParameterLog[]> {
  const path = 'parameter_logs';
  try {
    const isAdmin = user.role === 'super_admin' || user.role === 'admin_kecamatan';
    const q = isAdmin
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('userId', '==', user.uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as ParameterLog)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logParameterChange(
  user: UserProfile,
  parameterId: string,
  aksi: 'CREATE' | 'UPDATE' | 'DELETE' | 'IMPORT',
  ringkasan: string
) {
  const logId = safeId('plog');
  try {
    await setDoc(doc(db, 'parameter_logs', logId), {
      parameterId: truncateStr(parameterId, 128),
      aksi,
      ringkasan: truncateStr(ringkasan, 300),
      userEmail: truncateStr(user.email, 200),
      userId: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Parameter log skipped:', error);
  }
}

export async function saveParameter(
  user: UserProfile,
  data: Omit<ParameterItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('prm');
  const path = `parameters/${id}`;
  try {
    const payload = {
      jenis: data.jenis,
      kode: truncateStr(data.kode, 60),
      nama: truncateStr(data.nama, 240),
      parentKode: truncateStr(data.parentKode, 60),
      level: Math.min(5, Math.max(1, Math.round(Number(data.level || 1)))),
      satuan: truncateStr(data.satuan, 40),
      hargaStandar: Math.max(0, Math.round(Number(data.hargaStandar || 0))),
      tahunAnggaran: data.tahunAnggaran,
      referensi: truncateStr(data.referensi, 200),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'parameters', id), payload);
      await logParameterChange(user, id, 'UPDATE', `Ubah ${data.jenis} ${data.kode} - ${data.nama}`);
    } else {
      await setDoc(doc(db, 'parameters', id), { ...payload, createdAt: serverTimestamp() });
      await logParameterChange(user, id, 'CREATE', `Tambah ${data.jenis} ${data.kode} - ${data.nama}`);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteParameter(user: UserProfile, item: ParameterItem) {
  const path = `parameters/${item.id}`;
  try {
    await deleteDoc(doc(db, 'parameters', item.id));
    await logParameterChange(user, item.id, 'DELETE', `Hapus ${item.jenis} ${item.kode} - ${item.nama}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchImportParameters(
  user: UserProfile,
  tahunAnggaran: number,
  rows: Omit<ParameterItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>[]
): Promise<number> {
  const cleanRows = rows.filter((r) => r.kode.trim() && r.nama.trim()).slice(0, 250);
  if (cleanRows.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    for (const r of cleanRows) {
      const id = safeId('prm');
      batch.set(doc(db, 'parameters', id), {
        jenis: r.jenis,
        kode: truncateStr(r.kode, 60),
        nama: truncateStr(r.nama, 240),
        parentKode: truncateStr(r.parentKode, 60),
        level: Math.min(5, Math.max(1, Math.round(Number(r.level || 1)))),
        satuan: truncateStr(r.satuan, 40),
        hargaStandar: Math.max(0, Math.round(Number(r.hargaStandar || 0))),
        tahunAnggaran,
        referensi: truncateStr(r.referensi || 'Impor Excel', 200),
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logParameterChange(user, 'bulk_import', 'IMPORT', `Impor ${cleanRows.length} parameter TA ${tahunAnggaran}`);
    return cleanRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'parameters');
  }
}

export async function seedSampleParameters(user: UserProfile, tahunAnggaran: number): Promise<number> {
  const rows = SAMPLE_PARAMETERS.map((p) => ({
    ...p,
    tahunAnggaran,
    parentKode: p.parentKode || '',
    level: p.level || 1,
    satuan: p.satuan || '',
    hargaStandar: p.hargaStandar || 0,
  }));
  return batchImportParameters(user, tahunAnggaran, rows);
}

// ======================== VILLAGE BUDGET COLLECTIONS ========================
export interface VillageBudgetData {
  budgetConfig: BudgetYearConfig | null;
  incomes: IncomeItem[];
  financings: FinancingItem[];
  activities: ActivityItem[];
  packages: PackageItem[];
  rabItems: RabItem[];
  rakPlans: RakPlan[];
  reviewNotes: ReviewNote[];
}

export async function loadVillageBudgetData(
  villageId: string,
  tahunAnggaran: number
): Promise<VillageBudgetData> {
  const base = `villages/${villageId}`;
  try {
    const [cfg, incSnap, finSnap, actSnap, pkgSnap, rabSnap, rakSnap, noteSnap] =
      await Promise.all([
        getBudgetConfig(villageId, tahunAnggaran),
        getDocs(query(collection(db, base, 'incomes'), where('tahunAnggaran', '==', tahunAnggaran), limit(200))),
        getDocs(query(collection(db, base, 'financings'), where('tahunAnggaran', '==', tahunAnggaran), limit(200))),
        getDocs(query(collection(db, base, 'activities'), where('tahunAnggaran', '==', tahunAnggaran), limit(200))),
        getDocs(query(collection(db, base, 'packages'), where('tahunAnggaran', '==', tahunAnggaran), limit(200))),
        getDocs(query(collection(db, base, 'rab_items'), where('tahunAnggaran', '==', tahunAnggaran), limit(500))),
        getDocs(query(collection(db, base, 'rak_plans'), where('tahunAnggaran', '==', tahunAnggaran), limit(200))),
        getDocs(query(collection(db, base, 'review_notes'), where('tahunAnggaran', '==', tahunAnggaran), limit(100))),
      ]);

    return {
      budgetConfig: cfg,
      incomes: incSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as IncomeItem)
        .sort((a, b) => a.kodeRekening.localeCompare(b.kodeRekening)),
      financings: finSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as FinancingItem)
        .sort((a, b) => a.kodeRekening.localeCompare(b.kodeRekening)),
      activities: actSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as ActivityItem)
        .sort((a, b) => a.kodeKegiatan.localeCompare(b.kodeKegiatan)),
      packages: pkgSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as PackageItem)
        .sort((a, b) => a.namaPaket.localeCompare(b.namaPaket)),
      rabItems: rabSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as RabItem)
        .sort((a, b) => a.kodeRekening.localeCompare(b.kodeRekening)),
      rakPlans: rakSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as RakPlan),
      reviewNotes: noteSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as ReviewNote)
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, base);
  }
}

// Generic save/delete helpers for village subcollections
export async function saveIncome(
  user: UserProfile,
  villageId: string,
  data: Omit<IncomeItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: IncomeItem
) {
  const id = existingId || safeId('inc');
  const path = `villages/${villageId}/incomes/${id}`;
  try {
    const payload = {
      kelompok: data.kelompok,
      kodeRekening: truncateStr(data.kodeRekening, 60),
      namaRekening: truncateStr(data.namaRekening, 200),
      uraian: truncateStr(data.uraian, 240),
      sumberDana: truncateStr(data.sumberDana, 60),
      anggaran: Math.max(0, Math.round(Number(data.anggaran || 0))),
      keterangan: truncateStr(data.keterangan, 300),
      tahunAnggaran: data.tahunAnggaran,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'incomes', id);
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    await logAuditEvent({
      user,
      villageId,
      modul: 'Pendapatan Desa',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `${existingId ? 'Ubah' : 'Tambah'} pendapatan ${data.uraian} (${data.kodeRekening})`,
      sebelum: prev,
      sesudah: data,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteIncome(user: UserProfile, villageId: string, item: IncomeItem) {
  const path = `villages/${villageId}/incomes/${item.id}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'incomes', item.id));
    await logAuditEvent({
      user,
      villageId,
      modul: 'Pendapatan Desa',
      aksi: 'DELETE',
      targetId: item.id,
      ringkasan: `Hapus pendapatan ${item.uraian}`,
      sebelum: item,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFinancing(
  user: UserProfile,
  villageId: string,
  data: Omit<FinancingItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: FinancingItem
) {
  const id = existingId || safeId('fin');
  const path = `villages/${villageId}/financings/${id}`;
  try {
    const payload = {
      jenis: data.jenis,
      kodeRekening: truncateStr(data.kodeRekening, 60),
      namaRekening: truncateStr(data.namaRekening, 200),
      uraian: truncateStr(data.uraian, 240),
      anggaran: Math.max(0, Math.round(Number(data.anggaran || 0))),
      keterangan: truncateStr(data.keterangan, 300),
      tahunAnggaran: data.tahunAnggaran,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'financings', id);
    if (existingId) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    await logAuditEvent({
      user,
      villageId,
      modul: 'Pembiayaan Desa',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `${existingId ? 'Ubah' : 'Tambah'} pembiayaan ${data.uraian}`,
      sebelum: prev,
      sesudah: data,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteFinancing(user: UserProfile, villageId: string, item: FinancingItem) {
  const path = `villages/${villageId}/financings/${item.id}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'financings', item.id));
    await logAuditEvent({
      user,
      villageId,
      modul: 'Pembiayaan Desa',
      aksi: 'DELETE',
      targetId: item.id,
      ringkasan: `Hapus pembiayaan ${item.uraian}`,
      sebelum: item,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveActivity(
  user: UserProfile,
  villageId: string,
  data: Omit<ActivityItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: ActivityItem
) {
  const id = existingId || safeId('act');
  const path = `villages/${villageId}/activities/${id}`;
  try {
    const payload = {
      kodeBidang: truncateStr(data.kodeBidang, 20),
      namaBidang: truncateStr(data.namaBidang, 160),
      kodeSubbidang: truncateStr(data.kodeSubbidang, 30),
      namaSubbidang: truncateStr(data.namaSubbidang, 180),
      kodeKegiatan: truncateStr(data.kodeKegiatan, 40),
      namaKegiatan: truncateStr(data.namaKegiatan, 220),
      lokasi: truncateStr(data.lokasi, 160),
      waktuPelaksanaan: truncateStr(data.waktuPelaksanaan, 100),
      pelaksana: truncateStr(data.pelaksana, 120),
      keluaran: truncateStr(data.keluaran, 240),
      pagu: Math.max(0, Math.round(Number(data.pagu || 0))),
      sumberDana: truncateStr(data.sumberDana, 60),
      tahunAnggaran: data.tahunAnggaran,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'activities', id);
    if (existingId) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    await logAuditEvent({
      user,
      villageId,
      modul: 'Data Kegiatan',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `${existingId ? 'Ubah' : 'Tambah'} kegiatan ${data.kodeKegiatan} - ${data.namaKegiatan}`,
      sebelum: prev,
      sesudah: data,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteActivity(user: UserProfile, villageId: string, item: ActivityItem) {
  const path = `villages/${villageId}/activities/${item.id}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'activities', item.id));
    await logAuditEvent({
      user,
      villageId,
      modul: 'Data Kegiatan',
      aksi: 'DELETE',
      targetId: item.id,
      ringkasan: `Hapus kegiatan ${item.kodeKegiatan} - ${item.namaKegiatan}`,
      sebelum: item,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePackage(
  user: UserProfile,
  villageId: string,
  data: Omit<PackageItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: PackageItem
) {
  const id = existingId || safeId('pkg');
  const path = `villages/${villageId}/packages/${id}`;
  try {
    const payload = {
      activityId: data.activityId,
      namaPaket: truncateStr(data.namaPaket, 220),
      paguPaket: Math.max(0, Math.round(Number(data.paguPaket || 0))),
      sumberDana: truncateStr(data.sumberDana, 60),
      keterangan: truncateStr(data.keterangan, 300),
      tahunAnggaran: data.tahunAnggaran,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'packages', id);
    if (existingId) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    await logAuditEvent({
      user,
      villageId,
      modul: 'Paket Kegiatan',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `${existingId ? 'Ubah' : 'Tambah'} paket ${data.namaPaket}`,
      sebelum: prev,
      sesudah: data,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePackage(user: UserProfile, villageId: string, item: PackageItem) {
  const path = `villages/${villageId}/packages/${item.id}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'packages', item.id));
    await logAuditEvent({
      user,
      villageId,
      modul: 'Paket Kegiatan',
      aksi: 'DELETE',
      targetId: item.id,
      ringkasan: `Hapus paket ${item.namaPaket}`,
      sebelum: item,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRabItem(
  user: UserProfile,
  villageId: string,
  data: Omit<RabItem, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  prev?: RabItem
) {
  const id = existingId || safeId('rab');
  const path = `villages/${villageId}/rab_items/${id}`;
  try {
    const vol = Math.max(0, Number(data.volume || 0));
    const harga = Math.max(0, Math.round(Number(data.hargaSatuan || 0)));
    const jumlah = Math.round(vol * harga);
    const payload = {
      activityId: data.activityId,
      packageId: truncateStr(data.packageId, 128),
      kodeRekening: truncateStr(data.kodeRekening, 60),
      namaRekening: truncateStr(data.namaRekening, 200),
      uraian: truncateStr(data.uraian, 260),
      volume: vol,
      satuan: truncateStr(data.satuan, 40),
      hargaSatuan: harga,
      jumlahAnggaran: jumlah,
      sumberDana: truncateStr(data.sumberDana, 60),
      keterangan: truncateStr(data.keterangan, 300),
      tahunAnggaran: data.tahunAnggaran,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'rab_items', id);
    if (existingId) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    await logAuditEvent({
      user,
      villageId,
      modul: 'RAB',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `${existingId ? 'Ubah' : 'Tambah'} RAB "${data.uraian}"`,
      sebelum: prev,
      sesudah: { ...data, jumlahAnggaran: jumlah },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteRabItem(user: UserProfile, villageId: string, item: RabItem) {
  const path = `villages/${villageId}/rab_items/${item.id}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'rab_items', item.id));
    await logAuditEvent({
      user,
      villageId,
      modul: 'RAB',
      aksi: 'DELETE',
      targetId: item.id,
      ringkasan: `Hapus rincian RAB "${item.uraian}"`,
      sebelum: item,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRakPlan(
  user: UserProfile,
  villageId: string,
  activityId: string,
  tahunAnggaran: number,
  months: number[],
  existingId?: string
) {
  const id = existingId || `rak_${activityId}_${tahunAnggaran}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `villages/${villageId}/rak_plans/${id}`;
  try {
    const clean = Array.from({ length: 12 }, (_, i) => Math.max(0, Math.round(Number(months[i] || 0))));
    const totalRak = clean.reduce((a, b) => a + b, 0);
    const payload = {
      activityId,
      tahunAnggaran,
      m1: clean[0],
      m2: clean[1],
      m3: clean[2],
      m4: clean[3],
      m5: clean[4],
      m6: clean[5],
      m7: clean[6],
      m8: clean[7],
      m9: clean[8],
      m10: clean[9],
      m11: clean[10],
      m12: clean[11],
      totalRak,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'villages', villageId, 'rak_plans', id);
    if (existingId) {
      await updateDoc(ref, {
        m1: payload.m1,
        m2: payload.m2,
        m3: payload.m3,
        m4: payload.m4,
        m5: payload.m5,
        m6: payload.m6,
        m7: payload.m7,
        m8: payload.m8,
        m9: payload.m9,
        m10: payload.m10,
        m11: payload.m11,
        m12: payload.m12,
        totalRak: payload.totalRak,
        tahunAnggaran: payload.tahunAnggaran,
        updatedBy: payload.updatedBy,
        updatedAt: payload.updatedAt,
      });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    await logAuditEvent({
      user,
      villageId,
      modul: 'RAK',
      aksi: existingId ? 'UPDATE' : 'CREATE',
      targetId: id,
      ringkasan: `Simpan RAK 12 bulan untuk kegiatan ${activityId}`,
      sesudah: { totalRak, months: clean },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveReviewNote(
  user: UserProfile,
  villageId: string,
  tahunAnggaran: number,
  data: { modul: string; status: ValidationStatus; catatan: string }
) {
  const id = safeId('note');
  const path = `villages/${villageId}/review_notes/${id}`;
  try {
    await setDoc(doc(db, 'villages', villageId, 'review_notes', id), {
      tahunAnggaran,
      modul: truncateStr(data.modul, 80),
      status: data.status,
      catatan: truncateStr(data.catatan, 1000),
      authorUid: user.uid,
      authorName: truncateStr(user.displayName, 120),
      authorRole: user.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      user,
      villageId,
      modul: 'Catatan Pemeriksaan',
      aksi: 'VALIDATE',
      targetId: id,
      ringkasan: `Catatan (${data.status}) pada ${data.modul}`,
      sesudah: data,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReviewNote(user: UserProfile, villageId: string, noteId: string) {
  const path = `villages/${villageId}/review_notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'villages', villageId, 'review_notes', noteId));
    await logAuditEvent({
      user,
      villageId,
      modul: 'Catatan Pemeriksaan',
      aksi: 'DELETE',
      targetId: noteId,
      ringkasan: `Hapus catatan pemeriksaan ${noteId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Explicit sample simulation dataset loader for one village (never auto-runs on mount)
export async function seedSampleVillageBudget(
  user: UserProfile,
  villageId: string,
  tahunAnggaran: number
) {
  try {
    const batch = writeBatch(db);

    const cfgRef = doc(db, 'villages', villageId, 'budgets', String(tahunAnggaran));
    batch.set(cfgRef, {
      tahunAnggaran,
      versiSiskeudes: '2.0.9.1',
      lockRakValidation: true,
      statusValidasi: 'PERLU PERBAIKAN',
      catatanKecamatan: 'Data simulasi awal untuk pengujian validasi RAB dan RAK.',
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const inc1 = safeId('inc');
    batch.set(doc(db, 'villages', villageId, 'incomes', inc1), {
      kelompok: 'PAD',
      kodeRekening: '4.1.1.01.01',
      namaRekening: 'Bagi Hasil BUMDes',
      uraian: 'Bagi Hasil Usaha BUMDes (Simulasi)',
      sumberDana: 'PAD',
      anggaran: 35000000,
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const inc2 = safeId('inc');
    batch.set(doc(db, 'villages', villageId, 'incomes', inc2), {
      kelompok: 'TRANSFER',
      kodeRekening: '4.2.1.01.01',
      namaRekening: 'Dana Desa',
      uraian: 'Dana Desa (DDS) TA ' + tahunAnggaran,
      sumberDana: 'DDS',
      anggaran: 780000000,
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const inc3 = safeId('inc');
    batch.set(doc(db, 'villages', villageId, 'incomes', inc3), {
      kelompok: 'TRANSFER',
      kodeRekening: '4.2.3.01.01',
      namaRekening: 'Alokasi Dana Desa',
      uraian: 'Alokasi Dana Desa (ADD) TA ' + tahunAnggaran,
      sumberDana: 'ADD',
      anggaran: 320000000,
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const fin1 = safeId('fin');
    batch.set(doc(db, 'villages', villageId, 'financings', fin1), {
      jenis: 'PENERIMAAN',
      kodeRekening: '6.1.1.01.01',
      namaRekening: 'SILPA Tahun Sebelumnya',
      uraian: 'SiLPA Tahun Sebelumnya (Simulasi)',
      anggaran: 15000000,
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const act1 = safeId('act');
    batch.set(doc(db, 'villages', villageId, 'activities', act1), {
      kodeBidang: '01',
      namaBidang: 'Bidang Penyelenggaraan Pemerintahan Desa',
      kodeSubbidang: '01.01',
      namaSubbidang: 'Penyelenggaraan Belanja Siltap, Tunjangan dan Operasional',
      kodeKegiatan: '01.01.01',
      namaKegiatan: 'Penyediaan Penghasilan Tetap dan Tunjangan Kepala Desa',
      lokasi: 'Kantor Desa',
      waktuPelaksanaan: '12 Bulan',
      pelaksana: 'Kaur Keuangan',
      keluaran: '12 Bulan Siltap Kepala Desa',
      pagu: 36000000,
      sumberDana: 'ADD',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const act2 = safeId('act');
    batch.set(doc(db, 'villages', villageId, 'activities', act2), {
      kodeBidang: '02',
      namaBidang: 'Bidang Pelaksanaan Pembangunan Desa',
      kodeSubbidang: '02.03',
      namaSubbidang: 'Sub Bidang Pekerjaan Umum dan Penataan Ruang',
      kodeKegiatan: '02.03.01',
      namaKegiatan: 'Pembangunan Jalan Beton Dusun Krajan',
      lokasi: 'Dusun Krajan RT 02 RW 01',
      waktuPelaksanaan: '3 Bulan',
      pelaksana: 'TPK Desa',
      keluaran: 'Rabat Beton P=120m L=3m T=0.15m',
      pagu: 100000000,
      sumberDana: 'DDS',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const pkg1 = safeId('pkg');
    batch.set(doc(db, 'villages', villageId, 'packages', pkg1), {
      activityId: act2,
      namaPaket: 'Paket Material & Upah Rabat Beton Krajan',
      paguPaket: 100000000,
      sumberDana: 'DDS',
      keterangan: 'Contoh paket simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // RAB Items for act1
    const r1 = safeId('rab');
    batch.set(doc(db, 'villages', villageId, 'rab_items', r1), {
      activityId: act1,
      packageId: '',
      kodeRekening: '5.1.1.01.01',
      namaRekening: 'Penghasilan Tetap Kepala Desa',
      uraian: 'Siltap Kepala Desa (12 Bulan)',
      volume: 12,
      satuan: 'OB',
      hargaSatuan: 3000000,
      jumlahAnggaran: 36000000,
      sumberDana: 'ADD',
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // RAB Items for act2 (matching example in prompt: Semen, Pasir, Batu bata + deliberate SHS warning test)
    const r2 = safeId('rab');
    batch.set(doc(db, 'villages', villageId, 'rab_items', r2), {
      activityId: act2,
      packageId: pkg1,
      kodeRekening: '5.3.5.03.02',
      namaRekening: 'Belanja Modal Jalan - Bahan Baku/Material',
      uraian: 'Semen Portland 50 Kg',
      volume: 300,
      satuan: 'Sak',
      hargaSatuan: 68000, // Deliberately 3.000 above SHS 65.000 to show SHS warning!
      jumlahAnggaran: 20400000,
      sumberDana: 'DDS',
      keterangan: 'Contoh: harga sedikit di atas SHS simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const r3 = safeId('rab');
    batch.set(doc(db, 'villages', villageId, 'rab_items', r3), {
      activityId: act2,
      packageId: pkg1,
      kodeRekening: '5.3.5.03.02',
      namaRekening: 'Belanja Modal Jalan - Bahan Baku/Material',
      uraian: 'Pasir Pasang',
      volume: 60,
      satuan: 'M3',
      hargaSatuan: 300000,
      jumlahAnggaran: 18000000,
      sumberDana: 'DDS',
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const r4 = safeId('rab');
    batch.set(doc(db, 'villages', villageId, 'rab_items', r4), {
      activityId: act2,
      packageId: pkg1,
      kodeRekening: '5.3.5.03.02',
      namaRekening: 'Belanja Modal Jalan - Bahan Baku/Material',
      uraian: 'Batu split 1/2',
      volume: 100,
      satuan: 'M3',
      hargaSatuan: 340000,
      jumlahAnggaran: 34000000,
      sumberDana: 'DDS',
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const r5 = safeId('rab');
    batch.set(doc(db, 'villages', villageId, 'rab_items', r5), {
      activityId: act2,
      packageId: pkg1,
      kodeRekening: '5.3.5.03.01',
      namaRekening: 'Belanja Modal Jalan - Upah Tenaga Kerja',
      uraian: 'HOK Pekerja',
      volume: 240,
      satuan: 'HOK',
      hargaSatuan: 95000,
      jumlahAnggaran: 22800000,
      sumberDana: 'DDS',
      keterangan: 'Contoh simulasi',
      tahunAnggaran,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // RAK for act1: balanced (36jt = 12 * 3jt)
    batch.set(doc(db, 'villages', villageId, 'rak_plans', `rak_${act1}_${tahunAnggaran}`), {
      activityId: act1,
      tahunAnggaran,
      m1: 3000000, m2: 3000000, m3: 3000000, m4: 3000000,
      m5: 3000000, m6: 3000000, m7: 3000000, m8: 3000000,
      m9: 3000000, m10: 3000000, m11: 3000000, m12: 3000000,
      totalRak: 36000000,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // RAK for act2: DELIBERATELY short Rp 5.200.000 (90jt vs 95.2jt RAB) to demonstrate Siskeudes 2.0.9.1 lock!
    batch.set(doc(db, 'villages', villageId, 'rak_plans', `rak_${act2}_${tahunAnggaran}`), {
      activityId: act2,
      tahunAnggaran,
      m1: 0, m2: 0, m3: 30000000, m4: 30000000,
      m5: 30000000, m6: 0, m7: 0, m8: 0,
      m9: 0, m10: 0, m11: 0, m12: 0,
      totalRak: 90000000,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await logAuditEvent({
      user,
      villageId,
      modul: 'Data Simulasi',
      aksi: 'IMPORT',
      targetId: villageId,
      ringkasan: `Memuat paket data simulasi awal TA ${tahunAnggaran} (dengan selisih RAK & SHS untuk uji validasi)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `villages/${villageId}`);
  }
}
