import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Send, Sparkles, Upload, X } from 'lucide-react';
import type {
  ActivityItem,
  AiAnalysisResult,
  ParameterItem,
  RabItem,
  Village,
} from '../types';
import type { BudgetSummary } from '../utils/budgetEngine';
import type { ValidationReport } from '../utils/validationEngine';
import { parseSpreadsheetFile } from '../utils/exportUtils';
import { formatRupiah } from '../utils/formatters';
import { PageHeader } from './UiPrimitives';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

export function AnalisisAiView({
  village,
  tahunAnggaran,
  summary,
  validation,
  activities,
  rabItems,
  parameters,
  notify,
}: {
  village: Village | null;
  tahunAnggaran: number;
  summary: BudgetSummary;
  validation: ValidationReport;
  activities: ActivityItem[];
  rabItems: RabItem[];
  parameters: ParameterItem[];
  notify: (type: 'success' | 'error' | 'warning' | 'info', text: string) => void;
}) {
  const [prompt, setPrompt] = useState(
    'Periksa RAB dan RAK desa ini: apakah ada kesalahan perhitungan, harga yang perlu diperiksa dibanding SHS, potensi duplikasi, atau ketidaksesuaian antara kegiatan dengan rincian belanja?'
  );
  const [uploadedRows, setUploadedRows] = useState<Record<string, unknown>[]>([]);
  const [uploadedName, setUploadedName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  const buildContextPayload = () => ({
    desa: village
      ? {
          namaDesa: village.namaDesa,
          kecamatan: village.namaKecamatan,
          kabupaten: village.namaKabupaten,
          kodeDesa: village.kodeDesa,
        }
      : null,
    tahunAnggaran,
    ringkasan: {
      totalPendapatan: summary.totalPendapatan,
      totalBelanjaRab: summary.totalBelanjaRab,
      totalPaguKegiatan: summary.totalPaguKegiatan,
      pembiayaanNetto: summary.pembiayaanNetto,
      totalRak: summary.totalRak,
      selisihRabRak: summary.selisihRabRak,
      statusRabRak: summary.statusRabRak,
      sisaAnggaran: summary.sisaAnggaran,
    },
    perKegiatan: summary.perKegiatan.slice(0, 25),
    rincianRab: rabItems.slice(0, 60).map((r) => ({
      kodeKegiatan: activities.find((a) => a.id === r.activityId)?.kodeKegiatan || '',
      kodeRekening: r.kodeRekening,
      uraian: r.uraian,
      volume: r.volume,
      satuan: r.satuan,
      hargaSatuan: r.hargaSatuan,
      jumlahAnggaran: r.jumlahAnggaran,
      sumberDana: r.sumberDana,
    })),
    standarHargaTersedia: parameters
      .filter((p) => p.jenis === 'shs')
      .slice(0, 40)
      .map((s) => ({ nama: s.nama, satuan: s.satuan, hargaStandar: s.hargaStandar })),
    hasilValidasiMatematis: validation.findings.map((f) => ({
      tahap: f.stage,
      jenis: f.jenisPemeriksaan,
      komponen: f.komponen,
      hasil: f.hasil,
      keterangan: f.keterangan,
    })),
  });

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      setUploadedRows(rows.slice(0, 120));
      setUploadedName(file.name);
      notify('info', `File "${file.name}" dimuat (${rows.length} baris, maksimal 120 baris dianalisis).`);
    } catch {
      notify('error', 'Gagal membaca file Excel/CSV. Pastikan format file valid.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRunAnalysis = async () => {
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          contextData: buildContextPayload(),
          uploadedRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis AI.');
      }
      setAnalysis(data.analysis as AiAnalysisResult);
      notify('success', 'Analisis AI selesai dijalankan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan AI.';
      setErrorMsg(msg);
      notify('error', msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || chatLoading) return;
    const nextMsgs: ChatMsg[] = [...messages, { role: 'user', content: q }];
    setMessages(nextMsgs);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: q,
          history: messages.slice(-6),
          contextData: buildContextPayload(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memproses pertanyaan.');
      }
      setMessages([...nextMsgs, { role: 'assistant', content: String(data.reply || '') }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi asisten AI.';
      setMessages([...nextMsgs, { role: 'assistant', content: `Kendala: ${msg}` }]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Analisis Anggaran & Asisten AI"
        subtitle="Telaah kewajaran harga, potensi penganggaran ganda, dan kesesuaian rincian belanja berbasis data yang tersedia."
      />

      {/* Context Strip */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl p-4 mb-6 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#506159]">
          <span>
            Desa: <strong className="text-[#14201B]">{village?.namaDesa || 'Belum dipilih'}</strong>
          </span>
          <span>
            Total RAB: <strong className="font-mono text-[#14201B]">{formatRupiah(summary.totalBelanjaRab)}</strong>
          </span>
          <span>
            Selisih RAK:{' '}
            <strong className={`font-mono ${summary.selisihRabRak === 0 ? 'text-[#14532D]' : 'text-[#991B1B]'}`}>
              {formatRupiah(summary.selisihRabRak)}
            </strong>
          </span>
          <span>
            Temuan Validasi: <strong className="font-mono text-[#14201B]">{validation.counts.perluPerbaikan} perbaikan</strong>
          </span>
        </div>
        <span className="text-[11px] text-[#60726A]">
          Catatan: AI tidak menggantikan verifikasi hukum resmi kabupaten.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Structured RAB Audit */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#14201B] mb-1">
              Pemeriksaan Terstruktur RAB & APBDes
            </h3>
            <p className="text-xs text-[#506159] mb-4">
              Anda dapat memeriksa data yang tersimpan di aplikasi atau melampirkan file Excel/CSV RAB tambahan.
            </p>

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3 py-2.5 text-xs border border-[#CBD5D0] rounded-lg mb-3 focus:outline-none focus:border-[#14452F]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Lampirkan RAB Excel/CSV
                </button>
                {uploadedName && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#14452F] bg-[#ECF6F0] px-2.5 py-1.5 rounded-lg">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span className="max-w-[160px] truncate">{uploadedName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedName('');
                        setUploadedRows([]);
                      }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleRunAnalysis()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {analyzing ? 'Menganalisis...' : 'Jalankan Analisis AI'}
              </button>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#F5C2C2] text-xs text-[#991B1B]">
                {errorMsg}
              </div>
            )}
          </div>

          {analysis && (
            <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-5">
              <div>
                <h4 className="text-sm font-semibold text-[#14201B] mb-1.5">Ringkasan Eksekutif</h4>
                <p className="text-xs text-[#42524B] leading-relaxed">{analysis.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FindingBox title="Temuan Perhitungan" items={analysis.calculationFindings} tone="red" />
                <FindingBox title="Kewajaran Harga vs SHS" items={analysis.priceFindings} tone="amber" />
                <FindingBox title="Potensi Penganggaran Ganda" items={analysis.duplicateWarnings} tone="amber" />
                <FindingBox title="Kesesuaian Kegiatan & Rekening" items={analysis.accountAlignmentFindings} tone="blue" />
              </div>

              <div className="pt-4 border-t border-[#E7ECE9]">
                <h4 className="text-sm font-semibold text-[#14201B] mb-2">Rekomendasi Perbaikan</h4>
                <ul className="space-y-1.5 text-xs text-[#14201B] list-disc pl-5 leading-relaxed">
                  {analysis.recommendations.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] text-[#60726A] bg-[#F9FBFA] border border-[#DCE3DF] rounded-lg p-3">
                {analysis.disclaimer}
              </p>
            </div>
          )}
        </div>

        {/* Right: Chat Assistant */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl flex flex-col h-[560px]">
          <div className="px-4 py-3.5 border-b border-[#DCE3DF]">
            <h3 className="text-sm font-semibold text-[#14201B]">Tanya Asisten Penganggaran</h3>
            <p className="text-[11px] text-[#506159]">
              Berbasis data desa aktif tanpa mengarang kode rekening atau pasal.
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="text-xs text-[#60726A] space-y-2">
                <p>Contoh pertanyaan yang bisa dicoba:</p>
                {[
                  'Jelaskan penyebab selisih RAB dan RAK saat ini.',
                  'Ringkas komposisi belanja desa per bidang.',
                  'Item mana yang perlu dicek terhadap SHS?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setChatInput(q)}
                    className="block w-full text-left px-3 py-2 rounded-lg bg-[#F4F6F5] hover:bg-[#E7ECE9] text-[#14201B] transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#14452F] text-white ml-6'
                      : 'bg-[#F4F6F5] text-[#14201B] mr-4'
                  }`}
                >
                  {m.content}
                </div>
              ))
            )}
            {chatLoading && (
              <div className="text-xs text-[#60726A] px-2">Menyusun jawaban...</div>
            )}
          </div>
          <form onSubmit={(e) => void handleSendChat(e)} className="p-3 border-t border-[#DCE3DF] flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Tulis pertanyaan..."
              className="flex-1 px-3 py-2 text-xs border border-[#CBD5D0] rounded-lg focus:outline-none focus:border-[#14452F]"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="px-3 py-2 bg-[#14452F] text-white rounded-lg hover:bg-[#0F3524] disabled:opacity-50"
              aria-label="Kirim pertanyaan"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FindingBox({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: 'red' | 'amber' | 'blue';
}) {
  const cls =
    tone === 'red'
      ? 'bg-[#FEF2F2]/60 border-[#F5C2C2]'
      : tone === 'amber'
      ? 'bg-[#FFFBEB]/60 border-[#F3D999]'
      : 'bg-[#EFF6FF]/60 border-[#BFDBFE]';
  return (
    <div className={`p-3.5 rounded-lg border ${cls}`}>
      <h5 className="text-xs font-semibold text-[#14201B] mb-2">{title}</h5>
      {items.length === 0 ? (
        <p className="text-xs text-[#60726A]">Tidak ada catatan khusus.</p>
      ) : (
        <ul className="space-y-1 text-xs text-[#42524B] list-disc pl-4 leading-relaxed">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
