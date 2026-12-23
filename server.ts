import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const SYSTEM_INSTRUCTION_ANALYSIS = `Anda adalah Analis Penganggaran Desa Indonesia profesional yang membantu memeriksa simulasi APBDes pendamping SISKEUDES Versi 2.0.9.1.
ATURAN WAJIB:
1. Gunakan HANYA data yang disediakan dalam payload pengguna. Jangan mengarang kode rekening, nominal, standar harga, atau nama desa.
2. JANGAN mengarang nomor pasal, ayat, atau dasar hukum. Jika menyebutkan regulasi umum seperti Permendagri 20/2018 tentang Pengelolaan Keuangan Desa, tulis secara akurat dan tandai hal yang memerlukan verifikasi Perbup/SHS kabupaten setempat.
3. Pisahkan dengan tegas antara:
   - Kesalahan Perhitungan / Matematika (berdasarkan selisih nyata di data)
   - Peringatan (misalnya selisih RAB vs RAK atau harga di atas SHS yang diunggah)
   - Dugaan Ketidakwajaran / Potensi Duplikasi (perlu pemeriksaan bukti/dokumen oleh pemeriksa kecamatan/desa)
4. Jangan menyatakan anggaran "sah/sesuai hukum 100%" tanpa referensi regulasi kabupaten/tahun anggaran yang lengkap.
5. Gunakan Bahasa Indonesia formal, jelas, objektif, dan ringkas seperti catatan telaah keuangan kecamatan.
6. Aplikasi ini adalah alat simulasi pendamping, bukan aplikasi resmi SISKEUDES pemerintah.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'E-ANGGARAN DESA API' });
  });

  app.post('/api/ai/analyze', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Kunci API Gemini belum dikonfigurasi pada server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    try {
      const body = req.body || {};
      const contextData = body.contextData || {};
      const uploadedRows = Array.isArray(body.uploadedRows) ? body.uploadedRows.slice(0, 120) : [];
      const customPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2000) : '';

      const promptParts = [
        'Lakukan telaah komprehensif atas rancangan anggaran desa berikut berdasarkan data yang tersedia.',
        customPrompt ? `Pertanyaan/fokus tambahan dari pengguna: ${customPrompt}` : '',
        `Data Konteks APBDes & Validasi Matematis:\n${JSON.stringify(contextData, null, 2)}`,
      ];

      if (uploadedRows.length > 0) {
        promptParts.push(
          `Lampiran Baris RAB yang Diunggah (maks 120 baris pertama):\n${JSON.stringify(uploadedRows, null, 2)}`
        );
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION_ANALYSIS,
        input: promptParts.filter(Boolean).join('\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Ringkasan eksekutif hasil telaah anggaran desa dalam 1 paragraf singkat.',
              },
              calculationFindings: {
                type: 'array',
                items: { type: 'string' },
                description: 'Temuan kesalahan perhitungan matematis dari data yang ada.',
              },
              priceFindings: {
                type: 'array',
                items: { type: 'string' },
                description: 'Temuan kewajaran harga satuan dibanding SHS yang tersedia.',
              },
              duplicateWarnings: {
                type: 'array',
                items: { type: 'string' },
                description: 'Potensi penganggaran ganda atau uraian yang tumpang tindih.',
              },
              accountAlignmentFindings: {
                type: 'array',
                items: { type: 'string' },
                description: 'Pemeriksaan kesesuaian antara kegiatan, keluaran, rekening, dan sumber dana.',
              },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
                description: 'Daftar langkah perbaikan konkret sebelum input ke SISKEUDES 2.0.9.1.',
              },
              disclaimer: {
                type: 'string',
                description: 'Catatan batas kewenangan analisis dan keharusan verifikasi dokumen/regulasi resmi kabupaten.',
              },
            },
            required: [
              'summary',
              'calculationFindings',
              'priceFindings',
              'duplicateWarnings',
              'accountAlignmentFindings',
              'recommendations',
              'disclaimer',
            ],
          },
        },
      });

      const raw = (interaction.output_text || '').trim();
      if (!raw) {
        res.status(502).json({ error: 'Respons analisis dari layanan AI kosong.' });
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        res.status(502).json({ error: 'Format respons analisis tidak dapat dibaca.' });
        return;
      }

      res.json({ analysis: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menjalankan analisis AI.';
      console.error('AI Analyze error:', message);
      res.status(500).json({ error: `Gagal menganalisis anggaran: ${message}` });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Kunci API Gemini belum dikonfigurasi pada server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    try {
      const body = req.body || {};
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      if (!message) {
        res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
        return;
      }
      const contextData = body.contextData || {};
      const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

      const historyText = history
        .map((h: { role?: string; content?: unknown }) => `${h.role === 'assistant' ? 'Analis' : 'Pengguna'}: ${String(h.content || '').slice(0, 1200)}`)
        .join('\n');

      const inputPrompt = [
        `Data Anggaran Desa Saat Ini:\n${JSON.stringify(contextData)}`,
        historyText ? `Riwayat Percakapan:\n${historyText}` : '',
        `Pertanyaan Pengguna: ${message}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `${SYSTEM_INSTRUCTION_ANALYSIS}\nJawablah langsung dalam Bahasa Indonesia terstruktur (poin-poin singkat bila perlu, tanpa format markdown berlebihan).`,
        input: inputPrompt,
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Tidak ada jawaban dari layanan AI.' });
        return;
      }
      res.json({ reply });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menghubungi layanan AI.';
      console.error('AI Chat error:', message);
      res.status(500).json({ error: `Gagal memproses pertanyaan: ${message}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // In Vite 8 middleware mode without an attached WebSocket server, /@vite/client
    // still attempts to open a ws://...:24678 connection and throws on close.
    // Short-circuit only the WebSocket connect while keeping CSS/style helpers intact.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /await wsTransport\.connect\(handlers\);/g,
          'return;'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`E-ANGGARAN DESA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
