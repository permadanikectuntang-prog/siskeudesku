import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  CalendarClock,
  CheckSquare,
  FileBarChart2,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { auth, testConnection } from './firebase';
import type {
  ActivityItem,
  BudgetYearConfig,
  FinancingItem,
  IncomeItem,
  MenuKey,
  PackageItem,
  ParameterItem,
  RabItem,
  RakPlan,
  ReviewNote,
  UserProfile,
  Village,
} from './types';
import { ROLE_LABELS } from './types';
import {
  ensureUserProfile,
  listParameters,
  listVillages,
  loadVillageBudgetData,
  registerVillageAccount,
  seedSampleParameters,
  seedSampleVillageBudget,
} from './services/firestoreService';
import { computeBudgetSummary } from './utils/budgetEngine';
import { runBudgetValidation } from './utils/validationEngine';
import { exportReportToExcel, generatePdfReport } from './utils/exportUtils';
import {
  formatVillageDisplayName,
  mapFirebaseAuthError,
  usernameToAuthEmail,
} from './utils/authHelpers';
import { extractErrorMessage } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  LoginView,
  type LoginPayload,
  type RegisterVillagePayload,
} from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { DataDesaView } from './components/DataDesaView';
import { ParameterView } from './components/ParameterView';
import { PendapatanView } from './components/PendapatanView';
import { PembiayaanView } from './components/PembiayaanView';
import { KegiatanView } from './components/KegiatanView';
import { PaketView } from './components/PaketView';
import { RabView } from './components/RabView';
import { RakView } from './components/RakView';
import { ValidasiView } from './components/ValidasiView';
import { AnalisisAiView } from './components/AnalisisAiView';
import { PerbandinganView } from './components/PerbandinganView';
import { LaporanView } from './components/LaporanView';
import { PengaturanView } from './components/PengaturanView';
import { SkeletonTable, ToastBanner, type ToastMessage } from './components/UiPrimitives';

interface NavGroup {
  label: string;
  items: { key: MenuKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Master Data',
    items: [
      { key: 'data_desa', label: 'Data Desa', icon: Building2 },
      { key: 'parameter', label: 'Parameter Anggaran', icon: Layers },
    ],
  },
  {
    label: 'Penganggaran',
    items: [
      { key: 'pendapatan', label: 'Pendapatan Desa', icon: TrendingUp },
      { key: 'belanja', label: 'Belanja Desa', icon: BarChart3 },
      { key: 'pembiayaan', label: 'Pembiayaan Desa', icon: Scale },
      { key: 'kegiatan', label: 'Data Kegiatan', icon: FolderKanban },
      { key: 'paket', label: 'Paket Kegiatan', icon: Briefcase },
      { key: 'rab', label: 'RAB', icon: Calculator },
      { key: 'rak', label: 'RAK (12 Bulan)', icon: CalendarClock },
    ],
  },
  {
    label: 'Pemeriksaan',
    items: [
      { key: 'validasi', label: 'Validasi Anggaran', icon: CheckSquare },
      { key: 'analisis_ai', label: 'Analisis AI', icon: Sparkles },
      { key: 'perbandingan', label: 'Perbandingan Desa', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Output & Sistem',
    items: [
      { key: 'laporan', label: 'Laporan PDF/Excel', icon: FileBarChart2 },
      { key: 'pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
];

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const isRegisteringRef = useRef(false);

  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [rabFocusActivityId, setRabFocusActivityId] = useState<string | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [tahunAnggaran, setTahunAnggaran] = useState<number>(2026);
  const [villages, setVillages] = useState<Village[]>([]);
  const [selectedVillageId, setSelectedVillageId] = useState<string>('');
  const [parameters, setParameters] = useState<ParameterItem[]>([]);
  const [budgetConfig, setBudgetConfig] = useState<BudgetYearConfig | null>(null);
  const [incomes, setIncomes] = useState<IncomeItem[]>([]);
  const [financings, setFinancings] = useState<FinancingItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [rabItems, setRabItems] = useState<RabItem[]>([]);
  const [rakPlans, setRakPlans] = useState<RakPlan[]>([]);
  const [reviewNotes, setReviewNotes] = useState<ReviewNote[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = String(Date.now());
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      if (isRegisteringRef.current) {
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
        });
        setUser(profile);
      } catch (err) {
        setLoginError(mapFirebaseAuthError(err));
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const refreshMaster = useCallback(async (activeUser: UserProfile, year: number) => {
    setDataLoading(true);
    try {
      const [villageList, paramList] = await Promise.all([
        listVillages(activeUser),
        listParameters(year),
      ]);
      setVillages(villageList);
      setParameters(paramList);
      setSelectedVillageId((prev) => {
        if (prev && villageList.some((v) => v.id === prev)) return prev;
        if (activeUser.desaId && villageList.some((v) => v.id === activeUser.desaId)) {
          return activeUser.desaId;
        }
        return villageList[0]?.id || '';
      });
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  const refreshBudget = useCallback(
    async (villageId: string, year: number) => {
      if (!villageId) {
        setBudgetConfig(null);
        setIncomes([]);
        setFinancings([]);
        setActivities([]);
        setPackages([]);
        setRabItems([]);
        setRakPlans([]);
        setReviewNotes([]);
        return;
      }
      setDataLoading(true);
      try {
        const data = await loadVillageBudgetData(villageId, year);
        setBudgetConfig(data.budgetConfig);
        setIncomes(data.incomes);
        setFinancings(data.financings);
        setActivities(data.activities);
        setPackages(data.packages);
        setRabItems(data.rabItems);
        setRakPlans(data.rakPlans);
        setReviewNotes(data.reviewNotes);
      } catch (err) {
        notify('error', extractErrorMessage(err));
      } finally {
        setDataLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    if (user) {
      void refreshMaster(user, tahunAnggaran);
    }
  }, [user, tahunAnggaran, refreshMaster]);

  useEffect(() => {
    if (user) {
      void refreshBudget(selectedVillageId, tahunAnggaran);
    }
  }, [user, selectedVillageId, tahunAnggaran, refreshBudget]);

  const handleLogin = async (payload: LoginPayload) => {
    setLoginLoading(true);
    setLoginError('');
    try {
      const authEmail = usernameToAuthEmail(payload.username);
      if (!authEmail) {
        setLoginError('Masukkan Nama Desa yang valid (contoh: Bringin atau Desa Bringin).');
        return;
      }
      if (!payload.password.trim()) {
        setLoginError('Masukkan Kode Desa sebagai password.');
        return;
      }
      await signInWithEmailAndPassword(auth, authEmail, payload.password);
    } catch (err) {
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (payload: RegisterVillagePayload) => {
    setLoginLoading(true);
    setLoginError('');
    const authEmail = usernameToAuthEmail(payload.namaDesa);
    if (!authEmail) {
      setLoginError('Format Nama Desa tidak valid. Gunakan huruf atau angka.');
      setLoginLoading(false);
      return;
    }
    if (payload.kodeDesa.length < 6) {
      setLoginError('Kode Desa (password) minimal 6 karakter sesuai ketentuan autentikasi.');
      setLoginLoading(false);
      return;
    }

    isRegisteringRef.current = true;
    try {
      const displayName = formatVillageDisplayName(payload.namaDesa);
      const cred = await createUserWithEmailAndPassword(auth, authEmail, payload.kodeDesa);
      await updateProfile(cred.user, { displayName });
      const { user: profile, villageId } = await registerVillageAccount(
        {
          uid: cred.user.uid,
          email: cred.user.email,
          displayName,
        },
        payload
      );
      setSelectedVillageId(villageId);
      setUser(profile);
      notify('success', `Akun ${displayName} berhasil didaftarkan.`);
    } catch (err) {
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      isRegisteringRef.current = false;
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setVillages([]);
    setSelectedVillageId('');
    setActiveMenu('dashboard');
  };

  const selectedVillage = useMemo(
    () => villages.find((v) => v.id === selectedVillageId) || null,
    [villages, selectedVillageId]
  );

  const summary = useMemo(
    () => computeBudgetSummary(incomes, financings, activities, packages, rabItems, rakPlans),
    [incomes, financings, activities, packages, rabItems, rakPlans]
  );

  const validation = useMemo(
    () =>
      runBudgetValidation({
        village: selectedVillage,
        budgetConfig,
        tahunAnggaran,
        parameters,
        incomes,
        financings,
        activities,
        packages,
        rabItems,
        rakPlans,
      }),
    [selectedVillage, budgetConfig, tahunAnggaran, parameters, incomes, financings, activities, packages, rabItems, rakPlans]
  );

  const canWrite = user ? user.role !== 'viewer' : false;
  const isSuperAdmin = user?.role === 'super_admin';
  const isAdmin = isSuperAdmin || user?.role === 'admin_kecamatan';

  const handleLoadSample = async () => {
    if (!user || !selectedVillage) return;
    setSeeding(true);
    try {
      if (parameters.length === 0) {
        await seedSampleParameters(user, tahunAnggaran);
      }
      await seedSampleVillageBudget(user, selectedVillage.id, tahunAnggaran);
      await refreshMaster(user, tahunAnggaran);
      await refreshBudget(selectedVillage.id, tahunAnggaran);
      notify(
        'success',
        'Data simulasi berhasil dimuat (termasuk contoh selisih RAK & SHS untuk uji validasi).'
      );
    } catch (err) {
      notify('error', extractErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleNavigate = (menu: MenuKey, activityId?: string) => {
    setActiveMenu(menu);
    if (menu === 'rab' && activityId) {
      setRabFocusActivityId(activityId);
    } else if (menu !== 'rab') {
      setRabFocusActivityId(undefined);
    }
    setSidebarOpen(false);
  };

  const reportCtx = useMemo(
    () => ({
      village: selectedVillage,
      tahunAnggaran,
      summary,
      validation,
      incomes,
      financings,
      activities,
      rabItems,
      rakPlans,
      parameters,
    }),
    [selectedVillage, tahunAnggaran, summary, validation, incomes, financings, activities, rabItems, rakPlans, parameters]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] flex items-center justify-center">
        <p className="text-sm text-[#506159]">Memuat E-ANGGARAN DESA...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLogin={handleLogin}
        onRegister={handleRegister}
        loading={loginLoading}
        error={loginError}
        onClearError={() => setLoginError('')}
      />
    );
  }

  const refreshAll = async () => {
    await refreshMaster(user, tahunAnggaran);
    if (selectedVillageId) {
      await refreshBudget(selectedVillageId, tahunAnggaran);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[#14452F] text-white flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:inset-auto ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white text-[#14452F] flex items-center justify-center font-bold text-xs shrink-0">
              EA
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-semibold tracking-tight truncate">
                E-ANGGARAN DESA
              </span>
              <span className="block text-[10px] text-[#CFE4D8] truncate">
                Simulator APBDesa
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/80 hover:text-white"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[10px] font-medium tracking-wide text-[#A6CBB7]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleNavigate(item.key)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-[#14452F]'
                          : 'text-[#DCEAE2] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 shrink-0">
          <div className="mb-3">
            <p className="text-xs font-medium text-white truncate">{user.displayName}</p>
            <p className="text-[11px] text-[#CFE4D8] truncate">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#DCE3DF] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-[#14201B] rounded-lg hover:bg-[#F4F6F5]"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#506159] truncate">
              <span className="font-medium text-[#14201B] whitespace-nowrap">
                {selectedVillage ? selectedVillage.namaDesa : 'Belum ada desa'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">TA {tahunAnggaran}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {villages.length > 0 && (
              <select
                value={selectedVillageId}
                onChange={(e) => setSelectedVillageId(e.target.value)}
                aria-label="Pilih Desa"
                className="max-w-[160px] sm:max-w-[210px] px-2.5 py-1.5 text-xs border border-[#CBD5D0] rounded-lg bg-white text-[#14201B]"
              >
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.namaDesa}
                  </option>
                ))}
              </select>
            )}
            <select
              value={tahunAnggaran}
              onChange={(e) => setTahunAnggaran(Number(e.target.value))}
              aria-label="Pilih Tahun Anggaran"
              className="px-2.5 py-1.5 text-xs font-mono border border-[#CBD5D0] rounded-lg bg-white text-[#14201B]"
            >
              <option value={2026}>TA 2026</option>
              <option value={2027}>TA 2027</option>
              <option value={2025}>TA 2025</option>
            </select>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dataLoading && activeMenu === 'dashboard' && !selectedVillage ? (
            <SkeletonTable rows={6} />
          ) : (
            <>
              {activeMenu === 'dashboard' && (
                <DashboardView
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  summary={summary}
                  validation={validation}
                  activities={activities}
                  packages={packages}
                  rabItems={rabItems}
                  onNavigate={handleNavigate}
                  onLoadSample={handleLoadSample}
                  canWrite={canWrite}
                  seeding={seeding}
                />
              )}

              {activeMenu === 'data_desa' && (
                <DataDesaView
                  user={user}
                  villages={villages}
                  selectedVillage={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  budgetConfig={budgetConfig}
                  canWrite={canWrite}
                  isSuperAdmin={isSuperAdmin}
                  onSelectVillage={(id) => setSelectedVillageId(id)}
                  onRefresh={refreshAll}
                  onLoadSample={handleLoadSample}
                  seeding={seeding}
                  notify={notify}
                />
              )}

              {activeMenu === 'parameter' && (
                <ParameterView
                  user={user}
                  tahunAnggaran={tahunAnggaran}
                  parameters={parameters}
                  canWrite={canWrite}
                  isAdmin={isAdmin}
                  onRefresh={refreshAll}
                  notify={notify}
                />
              )}

              {activeMenu === 'pendapatan' && (
                <PendapatanView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  incomes={incomes}
                  parameters={parameters}
                  summary={summary}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {(activeMenu === 'belanja' || activeMenu === 'kegiatan') && (
                <KegiatanView
                  mode={activeMenu}
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  activities={activities}
                  parameters={parameters}
                  summary={summary}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  onNavigate={handleNavigate}
                  onPrintBelanja={() => generatePdfReport('rekap_bidang', reportCtx)}
                  notify={notify}
                />
              )}

              {activeMenu === 'pembiayaan' && (
                <PembiayaanView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  financings={financings}
                  parameters={parameters}
                  summary={summary}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {activeMenu === 'paket' && (
                <PaketView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  activities={activities}
                  packages={packages}
                  parameters={parameters}
                  summary={summary}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {activeMenu === 'rab' && (
                <RabView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  activities={activities}
                  packages={packages}
                  rabItems={rabItems}
                  parameters={parameters}
                  summary={summary}
                  initialActivityId={rabFocusActivityId}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {activeMenu === 'rak' && (
                <RakView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  activities={activities}
                  rakPlans={rakPlans}
                  summary={summary}
                  canWrite={canWrite}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {activeMenu === 'validasi' && (
                <ValidasiView
                  user={user}
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  validation={validation}
                  reviewNotes={reviewNotes}
                  canAddNote={canWrite}
                  isAdmin={isAdmin}
                  onExportPdf={() => generatePdfReport('hasil_validasi', reportCtx)}
                  onExportExcel={() => exportReportToExcel('hasil_validasi', reportCtx)}
                  onRefresh={() => refreshBudget(selectedVillageId, tahunAnggaran)}
                  notify={notify}
                />
              )}

              {activeMenu === 'analisis_ai' && (
                <AnalisisAiView
                  village={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  summary={summary}
                  validation={validation}
                  activities={activities}
                  rabItems={rabItems}
                  parameters={parameters}
                  notify={notify}
                />
              )}

              {activeMenu === 'perbandingan' && (
                <PerbandinganView
                  villages={villages}
                  tahunAnggaran={tahunAnggaran}
                  notify={notify}
                />
              )}

              {activeMenu === 'laporan' && (
                <LaporanView ctx={reportCtx} notify={notify} />
              )}

              {activeMenu === 'pengaturan' && (
                <PengaturanView
                  user={user}
                  villages={villages}
                  selectedVillage={selectedVillage}
                  tahunAnggaran={tahunAnggaran}
                  backupPayload={{
                    incomes,
                    financings,
                    activities,
                    packages,
                    rabItems,
                    rakPlans,
                    parameters,
                  }}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>

        <footer className="px-6 py-4 border-t border-[#DCE3DF] bg-white text-[11px] text-[#60726A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
          <span>E-ANGGARAN DESA – SIMULATOR APBDESA · Pendamping SISKEUDES Versi 2.0.9.1</span>
          <span>Alat simulasi dan validasi internal — bukan aplikasi resmi pemerintah.</span>
        </footer>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
