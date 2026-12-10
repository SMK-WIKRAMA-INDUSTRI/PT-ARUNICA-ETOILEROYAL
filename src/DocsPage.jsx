import { useEffect, useMemo, useState } from 'react';
import { useI18n } from './i18n.jsx';
import { logUserActivity } from './lib/activityLog.js';
import { navigate } from './lib/router.js';

const DOC_GROUPS = [
  {
    group: { id: 'Pengantar', en: 'Prologue' },
    items: [
      {
        id: 'overview',
        title: { id: 'Ringkasan Proyek', en: 'Project Overview' },
        eyebrow: { id: 'PENGANTAR', en: 'PROLOGUE' },
        lead: {
          id: 'ÉTOILE ROYALE adalah platform web restoran fine-dining dengan AI Sommelier (chat & suara), pemesanan meja QR tanpa login, reservasi bertiket QR, serta panel Admin terintegrasi.',
          en: 'ÉTOILE ROYALE is a fine-dining web platform featuring an AI Sommelier (chat & voice), QR table ordering, QR-ticketed reservations, and an integrated Admin console.',
        },
        blocks: [
          {
            heading: { id: 'Kapabilitas Utama', en: 'Core Capabilities' },
            list: [
              { id: 'AI Concierge Chat & Mode Telepon dengan sinkronisasi subtitle kata demi kata.', en: 'AI Concierge Chat & Phone Mode with word-by-word subtitle sync.' },
              { id: 'Pesan di Meja (QR & Walk-in) dengan opsi bayar di kasir atau Midtrans Sandbox.', en: 'Table Ordering (QR & Walk-in) with Pay-at-Cashier or Midtrans Sandbox.' },
              { id: 'Reservasi dengan kalkulasi sisa kursi otomatis dan struk QR setelah di-Accept Admin.', en: 'Reservations with live seat tracking and scannable QR receipts once accepted.' },
              { id: 'Dashboard Admin untuk mengelola order, status booking, kapasitas kursi, menu, dan log aktivitas user.', en: 'Admin Console for orders, booking statuses, seat capacity, catalog, and user activity logs.' },
            ],
          },
        ],
      },
      {
        id: 'tech-stack',
        title: { id: 'Stack Teknologi', en: 'Technology Stack' },
        eyebrow: { id: 'PENGANTAR', en: 'PROLOGUE' },
        lead: {
          id: 'Teknologi inti yang digunakan pada sisi antarmuka, AI suara, proxy server, dan penyimpanan data.',
          en: 'Core technologies powering the frontend interface, voice AI, proxy server, and persistence layer.',
        },
        blocks: [
          {
            heading: { id: 'Frontend & UI', en: 'Frontend & UI' },
            list: [
              { id: 'React 18.3.1 & Vite 5.4.10 — komponen modular, HMR cepat, dan build production.', en: 'React 18.3.1 & Vite 5.4.10 — modular components, fast HMR, and production bundling.' },
              { id: 'CSS Design Tokens — tema terang/gelap (data-theme), tipografi Newsreader & Hanken Grotesk.', en: 'CSS Design Tokens — light/dark theming (data-theme) with Newsreader & Hanken Grotesk.' },
              { id: 'qrcode — generator QR Code PNG/DataURL langsung di browser untuk struk & link meja.', en: 'qrcode — client-side PNG/DataURL QR generation for receipts and table links.' },
            ],
          },
          {
            heading: { id: 'AI, Suara & Backend', en: 'AI, Voice & Backend' },
            list: [
              { id: 'OpenAI-Compatible LLM (DEEPSEEK_API_KEY / DEEPSEEK_MODEL) — menghasilkan jawaban JSON terstruktur.', en: 'OpenAI-Compatible LLM (DEEPSEEK_API_KEY / DEEPSEEK_MODEL) — structured JSON replies.' },
              { id: 'Deepgram WebSocket STT (nova-2) & TTS v2 (flux-fitri-id) — suara sommelier & transkripsi real-time.', en: 'Deepgram WebSocket STT (nova-2) & TTS v2 (flux-fitri-id) — real-time voice & transcription.' },
              { id: 'Supabase (@supabase/supabase-js) & Vercel Serverless (api/concierge.js) + Node proxy (server.mjs).', en: 'Supabase (@supabase/supabase-js) & Vercel Serverless (api/concierge.js) + Node proxy (server.mjs).' },
            ],
          },
        ],
      },
    ],
  },
  {
    group: { id: 'Alur Logika', en: 'Logic Flows' },
    items: [
      {
        id: 'flow-chat',
        title: { id: 'AI Concierge & Checkout', en: 'AI Concierge & Checkout' },
        eyebrow: { id: 'ALUR LOGIKA', en: 'LOGIC FLOWS' },
        lead: {
          id: 'Bagaimana pesan user diproses hingga menampilkan balasan AI, kartu rekomendasi menu, dan bantuan checkout.',
          en: 'How user messages flow from input to AI replies, dish recommendation cards, and checkout assistance.',
        },
        pipeline: [
          'Concierge.jsx',
          'askConcierge() (src/concierge.js)',
          'POST /api/concierge | :8787',
          'LLM + Katalog Supabase',
          'JSON { text, recommendedIds, action, choices }',
        ],
        blocks: [
          {
            heading: { id: 'Langkah Eksekusi', en: 'Execution Steps' },
            list: [
              { id: 'Di production, src/concierge.js otomatis mengarahkan request ke /api/concierge (meski env lokal berisi localhost).', en: 'In production, src/concierge.js automatically routes requests to /api/concierge.' },
              { id: 'Server menyuntikkan katalog menu, jam buka, dan mata uang aktif ke system prompt.', en: 'The server injects menu catalog, opening hours, and active currency into the system prompt.' },
              { id: 'Jika user meminta checkout/bayar, chatbot menampilkan tombol aksi Buka Checkout, Lihat Keranjang, dan pilihan cepat.', en: 'When checkout is requested, the chat renders Proceed to Checkout, View Cart, and quick choice chips.' },
              { id: 'Jika proxy offline/error, klien otomatis memakai groundedReply() berbasis menu lokal.', en: 'If the proxy is unreachable, the client falls back cleanly to local groundedReply().' },
            ],
          },
        ],
      },
      {
        id: 'flow-voice',
        title: { id: 'Mode Telepon & Subtitle', en: 'Phone Mode & Subtitles' },
        eyebrow: { id: 'ALUR LOGIKA', en: 'LOGIC FLOWS' },
        lead: {
          id: 'Sinkronisasi suara AI, animasi orb bergaya Gemini Live, dan tampilan subtitle kata demi kata.',
          en: 'Synchronizing AI voice playback, Gemini-style orb animations, and word-by-word subtitles.',
        },
        pipeline: [
          'Mic (MediaRecorder)',
          'Deepgram WebSocket STT',
          'askConcierge()',
          'Deepgram TTS v2 (MP3)',
          'audio.play() -> Subtitle per Kata',
        ],
        blocks: [
          {
            heading: { id: 'Mekanisme Sinkronisasi', en: 'Sync Mechanism' },
            list: [
              { id: 'Saat panggilan dimulai, UI menampilkan orb lingkaran beranimasi sesuai state (connecting, listening, thinking, speaking).', en: 'During calls, an animated orb reflects the live state (connecting, listening, thinking, speaking).' },
              { id: 'Teks tidak ditampilkan sebelum audio siap; onStart dipicu tepat saat audio.play() berjalan.', en: 'Text waits until audio.play() starts (onStart), ensuring voice leads text.' },
              { id: 'playAudio() memantau audio.currentTime / audio.duration setiap 60ms untuk menampilkan kata secara bertahap di subtitle & chat.', en: 'playAudio() tracks audio.currentTime / audio.duration every 60ms to reveal words progressively.' },
            ],
          },
        ],
      },
      {
        id: 'flow-dinein',
        title: { id: 'Pesan Meja QR & Kasir', en: 'QR Table Ordering' },
        eyebrow: { id: 'ALUR LOGIKA', en: 'LOGIC FLOWS' },
        lead: {
          id: 'Alur pemesanan bagi tamu yang sudah berada di restoran (scan QR meja atau klik tombol Pesan di Meja).',
          en: 'Ordering flow for dine-in guests inside the restaurant via table QR scan or the Order at Table button.',
        },
        pipeline: [
          'Scan QR (?table=N) / Tombol Hero',
          'Pilih Menu -> Keranjang',
          'Checkout (Nama + No. Meja)',
          'Order Tersimpan (Bayar di Kasir)',
        ],
        blocks: [
          {
            heading: { id: 'Detail Alur', en: 'Flow Details' },
            list: [
              { id: 'Parameter ?table= atau ?meja= dibaca otomatis oleh App.jsx dan disimpan di sessionStorage.', en: 'Query params ?table= or ?meja= are detected by App.jsx and persisted in sessionStorage.' },
              { id: 'Checkout otomatis memilih tab Pesan Meja / Kasir untuk tamu yang belum login.', en: 'Checkout defaults to Table / Cashier mode for walk-in guests.' },
              { id: 'Admin dapat membuat dan mengunduh QR tiap meja langsung dari tab Orders di /admin.', en: 'Admins can generate and download per-table QR codes from the Orders tab in /admin.' },
            ],
          },
        ],
      },
      {
        id: 'flow-reservation',
        title: { id: 'Reservasi, Kursi & Struk QR', en: 'Reservations, Seats & QR' },
        eyebrow: { id: 'ALUR LOGIKA', en: 'LOGIC FLOWS' },
        lead: {
          id: 'Pengelolaan kapasitas kursi otomatis, persetujuan Admin, hingga struk QR di akun user.',
          en: 'Automatic seat capacity calculation, Admin approval workflow, and QR receipts in user accounts.',
        },
        pipeline: [
          'Form Reservasi -> status: requested',
          'Auto-Trigger Sisa Kursi (seats.js)',
          'Admin: Accept / Proses / Tolak',
          'Accept -> Struk + QR di Akun User',
        ],
        blocks: [
          {
            heading: { id: 'Aturan Kapasitas & Tiket', en: 'Capacity & Ticket Rules' },
            list: [
              { id: 'Admin mengatur totalSeats di Pengaturan Profil; sisa kursi dihitung real-time dari reservasi aktif.', en: 'Admins set totalSeats in Profile Settings; remaining seats update live from active bookings.' },
              { id: 'Jika Admin klik Tolak (declined), kursi otomatis dilepas kembali.', en: 'Declined bookings automatically release their reserved seats.' },
              { id: 'Reservasi berstatus Accept (confirmed) menampilkan struk digital + QR Code di modal Akun & Struk, dan bisa dihapus user.', en: 'Accepted bookings render a digital receipt + scannable QR Code in the user Account modal with delete support.' },
            ],
          },
        ],
      },
    ],
  },
  {
    group: { id: 'Backend & Data', en: 'Backend & Data' },
    items: [
      {
        id: 'api-proxy',
        title: { id: 'API Proxy & Vercel', en: 'API Proxy & Vercel' },
        eyebrow: { id: 'BACKEND & DATA', en: 'BACKEND & DATA' },
        lead: {
          id: 'Cara kerja serverless function di Vercel dan proxy lokal Node.js agar API key tetap aman di server.',
          en: 'How Vercel serverless functions and the local Node.js proxy keep AI keys safe on the server.',
        },
        blocks: [
          {
            heading: { id: 'Routing & Endpoint', en: 'Routing & Endpoints' },
            list: [
              { id: 'api/concierge.js menangani POST /api/concierge di Vercel dengan membaca katalog live dari Supabase.', en: 'api/concierge.js handles POST /api/concierge on Vercel while syncing live catalog from Supabase.' },
              { id: 'server.mjs berjalan di localhost:8787 untuk pengembangan lokal bersama Vite (:5173).', en: 'server.mjs runs on localhost:8787 for local development alongside Vite (:5173).' },
              { id: 'vercel.json mengarahkan /((?!api/).*) ke /index.html agar rute SPA (/admin, /docs) tidak 404.', en: 'vercel.json rewrites /((?!api/).*) to /index.html so SPA routes (/admin, /docs) resolve cleanly.' },
            ],
          },
        ],
      },
      {
        id: 'database',
        title: { id: 'Database & Aktivitas User', en: 'Database & Activity Logs' },
        eyebrow: { id: 'BACKEND & DATA', en: 'BACKEND & DATA' },
        lead: {
          id: 'Skema Supabase, kebijakan RLS, serta pencatatan aktivitas user yang dapat dipantau oleh Admin.',
          en: 'Supabase schema, RLS policies, and user activity auditing viewable in the Admin Console.',
        },
        blocks: [
          {
            heading: { id: 'Tabel & Sinkronisasi', en: 'Tables & Sync' },
            list: [
              { id: 'bookings, orders, products, categories, restaurant_profile, chat_sessions, dan user_activities.', en: 'bookings, orders, products, categories, restaurant_profile, chat_sessions, and user_activities.' },
              { id: 'activityLog.js mencatat event chat, telepon, keranjang, checkout, reservasi, dan akses /docs ke localStorage + Supabase.', en: 'activityLog.js records chat, voice, cart, checkout, reservation, and /docs events to localStorage + Supabase.' },
              { id: 'Admin dapat memfilter dan mencari log aktivitas di tab Aktivitas User pada /admin.', en: 'Admins can filter and search activity logs in the User Activity tab on /admin.' },
            ],
          },
        ],
      },
      {
        id: 'files-cli',
        title: { id: 'Struktur File & Perintah', en: 'Files & CLI Commands' },
        eyebrow: { id: 'BACKEND & DATA', en: 'BACKEND & DATA' },
        lead: {
          id: 'Daftar berkas penting proyek dan perintah CLI untuk pengembangan serta pengujian.',
          en: 'Key project files and CLI commands for local development, building, and testing.',
        },
        code: `npm run dev        # Proxy (:8787) + Vite (:5173)
npm run server     # Jalankan proxy Node.js saja
npm run build      # Build production ke dist/
npm run preview    # Preview hasil build lokal
npm run test:e2e   # Pengujian E2E Playwright`,
        blocks: [
          {
            heading: { id: 'Berkas Utama', en: 'Key Files' },
            list: [
              { id: 'src/App.jsx & src/main.jsx — tata letak utama, banner meja, dan router halaman.', en: 'src/App.jsx & src/main.jsx — main layout, table banner, and page router.' },
              { id: 'src/Concierge.jsx & src/concierge.js — AI chat, mode telepon ber-orb, dan bantuan checkout.', en: 'src/Concierge.jsx & src/concierge.js — AI chat, animated phone mode, and checkout assist.' },
              { id: 'src/admin/AdminApp.jsx — manajemen order, QR meja, status booking, kapasitas kursi, & log aktivitas.', en: 'src/admin/AdminApp.jsx — orders, table QR, booking status, seat capacity, & activity logs.' },
            ],
          },
        ],
      },
    ],
  },
];

export default function DocsPage() {
  const { lang, setLang, isId } = useI18n();
  const L = isId ? 'id' : 'en';
  const [activeId, setActiveId] = useState('overview');
  const [query, setQuery] = useState('');

  useEffect(() => {
    logUserActivity({ type: 'docs_view', action: 'Membuka halaman dokumentasi proyek (/docs)' });
  }, []);

  const allDocs = useMemo(() => DOC_GROUPS.flatMap((g) => g.items), []);
  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_GROUPS;
    return DOC_GROUPS
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => (
          `${item.title[L]} ${item.lead[L]}`.toLowerCase().includes(q)
        )),
      }))
      .filter((group) => group.items.length > 0);
  }, [query, L]);

  const activeIndex = Math.max(0, allDocs.findIndex((item) => item.id === activeId));
  const current = allDocs[activeIndex] || allDocs[0];
  const prevDoc = activeIndex > 0 ? allDocs[activeIndex - 1] : null;
  const nextDoc = activeIndex < allDocs.length - 1 ? allDocs[activeIndex + 1] : null;

  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <div className="container docs-topbar-inner">
          <div className="docs-brand-group">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('site')}>
              ← {isId ? 'Kembali ke Situs' : 'Back to Site'}
            </button>
            <span className="docs-brand-label">ÉTOILE ROYALE · {isId ? 'Dokumentasi' : 'Docs'}</span>
          </div>
          <div className="docs-topbar-actions">
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => setLang(lang === 'ID' ? 'EN' : 'ID')}
            >
              {lang === 'ID' ? 'EN' : 'ID'}
            </button>
          </div>
        </div>
      </header>

      <div className="container docs-shell">
        <aside className="docs-sidebar" aria-label={isId ? 'Navigasi Dokumentasi' : 'Documentation Navigation'}>
          <input
            type="search"
            className="docs-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isId ? 'Cari topik dokumentasi…' : 'Filter documentation…'}
            aria-label={isId ? 'Cari topik dokumentasi' : 'Filter documentation'}
          />
          <nav className="docs-nav">
            {filteredGroups.map((group) => (
              <div key={group.group.en} className="docs-nav-group">
                <p className="docs-nav-heading">{group.group[L]}</p>
                <ul>
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`docs-nav-link ${current.id === item.id ? 'is-active' : ''}`}
                        onClick={() => { setActiveId(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      >
                        {item.title[L]}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <main className="docs-article">
          <div className="docs-hero">
            <p className="eyebrow">{current.eyebrow[L]}</p>
            <h1>{current.title[L]}</h1>
            <p className="docs-lede">{current.lead[L]}</p>
          </div>

          {current.pipeline && (
            <section className="docs-section">
              <div className="docs-pipeline" aria-label={current.title[L]}>
                {current.pipeline.map((node, index) => (
                  <span key={node} className="docs-pipeline-item">
                    <span className="docs-node">{node}</span>
                    {index < current.pipeline.length - 1 && <span className="docs-arrow" aria-hidden="true">→</span>}
                  </span>
                ))}
              </div>
            </section>
          )}

          {current.blocks?.map((block) => (
            <section key={block.heading.en} className="docs-section">
              <div className="docs-card">
                <h2>{block.heading[L]}</h2>
                <ul className="docs-bullet-list">
                  {block.list.map((entry, idx) => (
                    <li key={idx}>{entry[L]}</li>
                  ))}
                </ul>
              </div>
            </section>
          ))}

          {current.code && (
            <section className="docs-section">
              <pre className="docs-code">{current.code}</pre>
            </section>
          )}

          <nav className="docs-pager" aria-label={isId ? 'Navigasi Bab' : 'Chapter Navigation'}>
            {prevDoc ? (
              <button type="button" className="docs-pager-btn" onClick={() => { setActiveId(prevDoc.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <small>← {isId ? 'Sebelumnya' : 'Previous'}</small>
                <b>{prevDoc.title[L]}</b>
              </button>
            ) : <span />}
            {nextDoc && (
              <button type="button" className="docs-pager-btn is-next" onClick={() => { setActiveId(nextDoc.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <small>{isId ? 'Berikutnya' : 'Next'} →</small>
                <b>{nextDoc.title[L]}</b>
              </button>
            )}
          </nav>
        </main>
      </div>
    </div>
  );
}
