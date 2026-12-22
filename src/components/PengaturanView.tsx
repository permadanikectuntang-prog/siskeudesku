import { useEffect, useState } from 'react';
import { Download, Shield, Users } from 'lucide-react';
import type {
  ActivityItem,
  AuditLog,
  FinancingItem,
  IncomeItem,
  PackageItem,
  ParameterItem,
  RabItem,
  RakPlan,
  UserProfile,
  UserRole,
  Village,
} from '../types';
import { ROLE_LABELS } from '../types';
import {
  listAllUsers,
  listAuditLogs,
  updateUserProfile,
} from '../services/firestoreService';
import {
  extractErrorMessage,
  formatTanggalWaktuIndonesia,
} from '../utils/formatters';
import { authEmailToLabel } from '../utils/authHelpers';
import { PageHeader } from './UiPrimitives';

export function PengaturanView({
  user,
  villages,
  selectedVillage,
  tahunAnggaran,
  backupPayload,
  notify,
}: {
  user: UserProfile;
  villages: Village[];
  selectedVillage: Village | null;
  tahunAnggaran: number;
  backupPayload: {
    incomes: IncomeItem[];
    financings: FinancingItem[];
    activities: ActivityItem[];
    packages: PackageItem[];
    rabItems: RabItem[];
    rakPlans: RakPlan[];
    parameters: ParameterItem[];
  };
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const isSuperAdmin = user.role === 'super_admin';
  const isAdmin = isSuperAdmin || user.role === 'admin_kecamatan';

  const [tab, setTab] = useState<'audit' | 'users' | 'backup'>('audit');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const logList = await listAuditLogs(user);
      setLogs(logList);
      if (isAdmin) {
        const userList = await listAllUsers();
        setUsers(userList);
      }
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleRoleChange = async (targetUid: string, role: UserRole) => {
    try {
      await updateUserProfile(targetUid, { role }, isSuperAdmin);
      await loadData();
      notify('success', 'Peran pengguna berhasil diperbarui.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleAssignDesa = async (targetUid: string, desaId: string) => {
    try {
      await updateUserProfile(targetUid, { desaId }, isSuperAdmin);
      await loadData();
      notify('success', 'Kewenangan desa pengguna berhasil diperbarui.');
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const handleDownloadBackup = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      aplikasi: 'E-ANGGARAN DESA – SIMULATOR APBDESA',
      versiAcuan: 'SISKEUDES 2.0.9.1',
      village: selectedVillage,
      tahunAnggaran,
      ...backupPayload,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_${(selectedVillage?.namaDesa || 'Desa').replace(/\s+/g, '_')}_TA${tahunAnggaran}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Backup data JSON berhasil diunduh.');
  };

  return (
    <div>
      <PageHeader
        title="Pengaturan, Hak Akses & Audit Log"
        subtitle="Kelola peran pengguna, pantau riwayat perubahan anggaran secara transparan, dan unduh cadangan data."
      />

      <div className="inline-flex items-center gap-1 p-1 bg-[#E7ECE9] rounded-lg mb-6">
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
            tab === 'audit' ? 'bg-white text-[#14201B]' : 'text-[#506159]'
          }`}
        >
          Audit Log Pengguna
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'users' ? 'bg-white text-[#14201B]' : 'text-[#506159]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Manajemen Pengguna
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('backup')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
            tab === 'backup' ? 'bg-white text-[#14201B]' : 'text-[#506159]'
          }`}
        >
          Cadangan Data (Backup)
        </button>
      </div>

      {tab === 'audit' && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Ringkasan Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE9]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#60726A]">
                      Memuat audit log...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#60726A]">
                      Belum ada aktivitas tercatat.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-4 py-2.5 text-xs font-mono text-[#506159] whitespace-nowrap">
                        {formatTanggalWaktuIndonesia(l.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span className="block font-medium text-[#14201B]">
                          {authEmailToLabel(l.userEmail)}
                        </span>
                        <span className="text-[11px] text-[#60726A]">
                          {ROLE_LABELS[l.userRole] || l.userRole}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#14201B] whitespace-nowrap">{l.modul}</td>
                      <td className="px-4 py-2.5 text-xs font-mono text-[#14452F] whitespace-nowrap">
                        {l.aksi}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#42524B]">{l.ringkasan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && isAdmin && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FBFA] border-b border-[#DCE3DF] text-left text-xs font-medium text-[#506159]">
                  <th className="px-4 py-3">Nama & Akun</th>
                  <th className="px-4 py-3">Peran (RBAC)</th>
                  <th className="px-4 py-3">Kewenangan Desa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE9]">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-[#14201B]">{u.displayName}</p>
                      <p className="text-[11px] text-[#60726A]">{authEmailToLabel(u.email)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={!isSuperAdmin}
                        value={u.role}
                        onChange={(e) => void handleRoleChange(u.uid, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 text-xs border border-[#CBD5D0] rounded-lg bg-white disabled:opacity-60"
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="admin_kecamatan">Admin Kecamatan</option>
                        <option value="operator_desa">Operator Desa</option>
                        <option value="viewer">Pimpinan / Viewer</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={!isSuperAdmin}
                        value={u.desaId || ''}
                        onChange={(e) => void handleAssignDesa(u.uid, e.target.value)}
                        className="px-2.5 py-1.5 text-xs border border-[#CBD5D0] rounded-lg bg-white disabled:opacity-60"
                      >
                        <option value="">(Semua / Belum ditentukan)</option>
                        {villages.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.namaDesa}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'backup' && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 max-w-2xl">
          <div className="flex items-start gap-3 mb-4">
            <Shield className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#14201B]">
                Unduh Backup Data Desa (JSON)
              </h3>
              <p className="text-xs text-[#506159] mt-1 leading-relaxed">
                Simpan arsip seluruh Pendapatan, Pembiayaan, Kegiatan, Paket, RAB, RAK, dan
                Parameter untuk {selectedVillage?.namaDesa || 'desa terpilih'} Tahun Anggaran{' '}
                {tahunAnggaran}. Tidak menyentuh database internal SISKEUDES pemerintah.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524]"
          >
            <Download className="w-4 h-4" />
            Unduh Backup JSON
          </button>
        </div>
      )}
    </div>
  );
}
