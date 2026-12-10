import { useEffect } from 'react';
import { useI18n } from './i18n.jsx';
import { logUserActivity } from './lib/activityLog.js';
import { navigate } from './lib/router.js';

const TECH_STACK = [
  {
    category: { id: 'Frontend & UI', en: 'Frontend & UI' },
    items: [
      { name: 'React 18.3.1', desc: { id: 'Komponen interaktif (Menu, Keranjang, Concierge, Reservasi, Admin).', en: 'Interactive components (Menu, Cart, Concierge, Reservation, Admin).' } },
      { name: 'Vite 5.4.10', desc: { id: 'Dev server cepat dan bundler production dengan base path dinamis (/).', en: 'Fast dev server and production bundler with dynamic root base path (/).' } },
      { name: 'CSS Design Tokens', desc: { id: 'Tema terang/gelap (data-theme), tipografi Newsreader & Hanken Grotesk.', en: 'Light/dark theming (data-theme) with Newsreader & Hanken Grotesk typography.' } },
    ],
  },
  {
    category: { id: 'AI & Suara (Voice)', en: 'AI & Voice' },
    items: [
      { name: 'OpenAI-Compatible LLM', desc: { id: 'Sommelier AI berbasis DEEPSEEK_API_KEY & DEEPSEEK_MODEL dengan konteks menu terstruktur.', en: 'AI Sommelier powered by DEEPSEEK_API_KEY & DEEPSEEK_MODEL with grounded menu context.' } },
      { name: 'Deepgram WebSocket STT', desc: { id: 'Transkripsi suara pelanggan real-time (nova-2) saat mode telepon aktif.', en: 'Real-time customer speech transcription (nova-2) during phone call mode.' } },
      { name: 'Deepgram TTS v2', desc: { id: 'Sintesis suara sommelier (flux-fitri-id, MP3) dengan cache & sinkronisasi subtitle.', en: 'Sommelier voice synthesis (flux-fitri-id, MP3) with caching & subtitle sync.' } },
    ],
  },
  {
    category: { id: 'Backend, Data & Deploy', en: 'Backend, Data & Deploy' },
    items: [
      { name: 'Node.js Proxy (server.mjs)', desc: { id: 'Proxy lokal port 8787 untuk AI Concierge, Midtrans Snap, dan sinkronisasi booking.', en: 'Local port 8787 proxy for AI Concierge, Midtrans Snap, and booking sync.' } },
      { name: 'Vercel Serverless (api/concierge.js)', desc: { id: 'Endpoint /api/concierge di production agar API key AI tetap aman di server.', en: 'Production /api/concierge endpoint keeping AI API keys safe server-side.' } },
      { name: 'Supabase & Midtrans Snap', desc: { id: 'Autentikasi, riwayat chat, katalog, reservasi, serta pembayaran sandbox.', en: 'Authentication, chat history, catalog, reservations, and sandbox payments.' } },
    ],
  },
];

const LOGIC_FLOWS = [
  {
    step: '01',
    title: { id: 'Alur AI Concierge Chat', en: 'AI Concierge Chat Flow' },
    nodes: [
      'User Input (Concierge.jsx)',
      'askConcierge() (src/concierge.js)',
      'POST /api/concierge (Vercel) / :8787 (Lokal)',
      'System Prompt + Menu & Harga',
      'JSON { text, recommendedIds } / Fallback groundedReply()',
    ],
    detail: {
      id: 'Saat pengguna mengirim pesan, frontend memanggil askConcierge(). Di lokal request dikirim ke server.mjs (port 8787), sedangkan di Vercel otomatis ke serverless function /api/concierge. Server menyuntikkan daftar menu, jam buka, dan mata uang aktif ke system prompt lalu mengembalikan JSON terstruktur untuk merender balasan beserta kartu rekomendasi hidangan. Jika proxy tidak terjangkau, klien otomatis memakai groundedReply() berbasis menu lokal.',
      en: 'When a user sends a message, the frontend calls askConcierge(). Locally it hits server.mjs (port 8787); in production on Vercel it defaults to the /api/concierge serverless function. The server injects menu data, hours, and active currency into the system prompt and returns structured JSON to render the reply and dish cards. If the proxy is unreachable, the client falls back to local groundedReply().',
    },
  },
  {
    step: '02',
    title: { id: 'Alur Mode Telepon & Subtitle Kata demi Kata', en: 'Phone Mode & Word-by-Word Subtitle Flow' },
    nodes: [
      'Mic (getUserMedia + MediaRecorder)',
      'Deepgram WebSocket STT',
      'Deteksi Jeda (speech_final)',
      'askConcierge() + Deepgram TTS MP3',
      'audio.play() -> Subtitle & Chat per Kata',
    ],
    detail: {
      id: 'Saat panggilan dimulai, mikrofon merekam audio dan mengirimkannya via WebSocket ke Deepgram STT. Ketika pelanggan selesai berbicara, answerCustomer() memanggil askConcierge() (dan memutar kalimat tunggu jika respons lambat). Audio MP3 dari Deepgram TTS diputar lebih dulu lewat audio.play(), barulah teks muncul di subtitle overlay dan gelembung chatbot secara bertahap kata demi kata mengikuti rasio audio.currentTime / audio.duration.',
      en: 'Once a call starts, microphone audio streams over WebSocket to Deepgram STT. When the customer finishes speaking, answerCustomer() calls askConcierge() (playing a checking line if delayed). The Deepgram TTS MP3 starts playing first via audio.play(), which triggers the text in both the call subtitle overlay and chat bubble, revealing words progressively in sync with audio.currentTime / audio.duration.',
    },
  },
  {
    step: '03',
    title: { id: 'Alur Katalog, Keranjang, Checkout & Reservasi', en: 'Catalog, Cart, Checkout & Reservation Flow' },
    nodes: [
      'Menu & DishModal',
      'CartContext (cart.jsx)',
      'Checkout.jsx / Reservation.jsx',
      'Supabase DB + Midtrans Snap Token',
    ],
    detail: {
      id: 'Katalog dimuat melalui CatalogProvider (data bawaan dengan sinkronisasi Supabase jika tersedia). Pengguna dapat memilih hidangan di DishModal, menambahkannya ke CartContext, lalu melakukan checkout melalui Midtrans Snap Sandbox atau mengirim permintaan reservasi meja yang tersimpan di Supabase.',
      en: 'The catalog loads via CatalogProvider (built-in menu synced with Supabase when configured). Users can inspect dishes in DishModal, add items to CartContext, and complete sandbox checkout via Midtrans Snap or submit table reservations persisted to Supabase.',
    },
  },
  {
    step: '04',
    title: { id: 'Alur Routing & Deployment Vercel', en: 'Routing & Vercel Deployment Flow' },
    nodes: [
      'src/lib/router.js (/, /admin, /docs)',
      'vite.config.js (base: /)',
      'vercel.json (/((?!api/).*) -> /index.html)',
      'Static dist/ + Serverless /api/*',
    ],
    detail: {
      id: 'Router klien di src/lib/router.js memetakan rute /, /admin, dan /docs. Vite membangun aset dengan base root / untuk Vercel (atau /Ai-Chatbot-Restaurant/ bila GITHUB_PAGES=true). Konfigurasi vercel.json mengarahkan seluruh rute halaman ke index.html sambil mengecualikan /api/* agar serverless function tetap berjalan.',
      en: 'Client routing in src/lib/router.js handles /, /admin, and /docs. Vite builds assets with root base / for Vercel (or /Ai-Chatbot-Restaurant/ when GITHUB_PAGES=true). vercel.json rewrites SPA routes to index.html while excluding /api/* so serverless functions resolve properly.',
    },
  },
];

const FILE_MAP = [
  ['src/main.jsx & src/App.jsx', { id: 'Entry point, provider global, dan tata letak utama situs.', en: 'Entry point, global providers, and main site layout.' }],
  ['src/Concierge.jsx & src/concierge.js', { id: 'Antarmuka chat, mode telepon Deepgram STT/TTS, dan klien proxy AI.', en: 'Chat UI, Deepgram STT/TTS phone mode, and AI proxy client.' }],
  ['api/concierge.js & server.mjs', { id: 'Endpoint serverless Vercel (/api/concierge) dan server proxy lokal (:8787).', en: 'Vercel serverless endpoint (/api/concierge) and local proxy server (:8787).' }],
  ['src/DocsPage.jsx & src/lib/router.js', { id: 'Halaman dokumentasi lengkap (/docs) dan manajemen rute SPA.', en: 'Full documentation page (/docs) and SPA route handling.' }],
  ['vite.config.js & vercel.json', { id: 'Konfigurasi build Vite (base /) dan aturan rewrite Vercel.', en: 'Vite build config (base /) and Vercel rewrite rules.' }],
];

export default function DocsPage() {
  const { lang, setLang, isId } = useI18n();
  const L = isId ? 'id' : 'en';

  useEffect(() => {
    logUserActivity({ type: 'docs_view', action: 'Membuka halaman dokumentasi proyek (/docs)' });
  }, []);

  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <div className="container docs-topbar-inner">
          <div className="docs-brand-group">
            <button type="button" className="btn btn-quiet" onClick={() => navigate('site')}>
              ← {isId ? 'Kembali ke Situs' : 'Back to Site'}
            </button>
            <span className="docs-brand-label">ÉTOILE ROYALE · {isId ? 'Dokumentasi' : 'Documentation'}</span>
          </div>
          <div className="docs-topbar-actions">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setLang(lang === 'ID' ? 'EN' : 'ID')}
            >
              {lang === 'ID' ? 'EN' : 'ID'}
            </button>
          </div>
        </div>
      </header>

      <main className="container docs-main">
        <section className="docs-hero">
          <p className="eyebrow">{isId ? 'ARSITEKTUR & PANDUAN TEKNIS' : 'ARCHITECTURE & TECHNICAL GUIDE'}</p>
          <h1>{isId ? 'Dokumentasi Lengkap Proyek' : 'Complete Project Documentation'}</h1>
          <p className="docs-lede">
            {isId
              ? 'Penjelasan menyeluruh mengenai teknologi yang digunakan, alur logika AI Concierge (chat & mode telepon bersubtitle), manajemen data, hingga konfigurasi deployment Vercel pada aplikasi ÉTOILE ROYALE.'
              : 'A complete walkthrough of the technologies used, AI Concierge logic flows (chat & subtitled phone mode), data management, and Vercel deployment setup powering ÉTOILE ROYALE.'}
          </p>
          <div className="docs-badges">
            <span className="docs-badge">React 18</span>
            <span className="docs-badge">Vite 5</span>
            <span className="docs-badge">DeepSeek / Gemini AI</span>
            <span className="docs-badge">Deepgram STT &amp; TTS</span>
            <span className="docs-badge">Supabase</span>
            <span className="docs-badge">Midtrans Snap</span>
            <span className="docs-badge">Vercel Serverless</span>
          </div>
        </section>

        <section className="docs-section">
          <h2>{isId ? '1. Teknologi yang Digunakan' : '1. Technologies Used'}</h2>
          <div className="docs-grid">
            {TECH_STACK.map((group) => (
              <article key={group.category.en} className="docs-card">
                <h3>{group.category[L]}</h3>
                <ul className="docs-list">
                  {group.items.map((item) => (
                    <li key={item.name}>
                      <strong>{item.name}</strong>
                      <span>{item.desc[L]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="docs-section">
          <h2>{isId ? '2. Alur Logika Sistem' : '2. System Logic Flows'}</h2>
          <div className="docs-flows">
            {LOGIC_FLOWS.map((flow) => (
              <article key={flow.step} className="docs-flow-card">
                <div className="docs-flow-head">
                  <span className="docs-step">{flow.step}</span>
                  <h3>{flow.title[L]}</h3>
                </div>
                <div className="docs-pipeline" aria-label={flow.title[L]}>
                  {flow.nodes.map((node, index) => (
                    <span key={node} className="docs-pipeline-item">
                      <span className="docs-node">{node}</span>
                      {index < flow.nodes.length - 1 && <span className="docs-arrow" aria-hidden="true">→</span>}
                    </span>
                  ))}
                </div>
                <p>{flow.detail[L]}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="docs-section">
          <h2>{isId ? '3. Struktur File & Perintah' : '3. File Structure & Commands'}</h2>
          <div className="docs-two-col">
            <article className="docs-card">
              <h3>{isId ? 'Berkas Utama' : 'Key Files'}</h3>
              <ul className="docs-list">
                {FILE_MAP.map(([file, desc]) => (
                  <li key={file}>
                    <code>{file}</code>
                    <span>{desc[L]}</span>
                  </li>
                ))}
              </ul>
            </article>
            <article className="docs-card">
              <h3>{isId ? 'Perintah Pengembangan' : 'Development Commands'}</h3>
              <pre className="docs-code">
{`npm run dev        # Proxy (:8787) + Vite (:5173)
npm run server     # Jalankan proxy Node.js saja
npm run build      # Build production ke dist/
npm run preview    # Preview hasil build lokal
npm run test:e2e   # Pengujian E2E Playwright`}
              </pre>
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}
