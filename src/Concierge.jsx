import { useEffect, useRef, useState } from 'react';

const AGENT_NAME = 'Fitri';
const CALL_RULES = [
  `Namamu ${AGENT_NAME}.`,
  'Pelanggan sedang menelepon, jadi jawabanmu akan dibacakan dengan suara.',
  'Pakai bahasa lisan sehari-hari yang tetap sopan, misalnya "oke", "nah", atau "ya".',
  'Jawab paling banyak tiga kalimat pendek dan langsung ke intinya.',
  'Jangan membuka jawaban dengan sapaan atau ucapan terima kasih sudah menunggu, karena aplikasi sudah mengucapkannya.',
  'Tulis angka, jam, dan harga dengan huruf, misalnya sepuluh ribu rupiah atau pukul sembilan pagi.',
  'Jangan memakai daftar, tanda bintang, atau simbol lain.',
].join('\\n');
const CHECKING_LINES_BY_LANG = {
  ID: ['Oke Kak, sebentar ya, saya cek dulu.', 'Baik Kak, saya cek terlebih dahulu ya.', 'Hmm, sebentar ya Kak, saya lihat datanya dulu.'],
  EN: ['Sure, one moment while I check.', 'Okay, let me look that up for you.', 'Hmm, just a second while I check.'],
};
const STILL_CHECKING_LINE_BY_LANG = {
  ID: 'Masih saya cek ya Kak, mohon ditunggu sebentar.',
  EN: 'Still checking, please hold on a moment.',
};
const THANKS_FOR_WAITING_LINES_BY_LANG = {
  ID: ['Makasih sudah menunggu ya Kak.', 'Oke Kak, sudah saya cek ya.'],
  EN: ['Thanks for waiting.', 'Alright, I checked that for you.'],
};
const SMALL_TALK_BY_LANG = {
  ID: /^(halo|hai|oke|ok|baik|siap|sip|iya|ya|makasih|terima kasih)\\b/i,
  EN: /^(hi|hello|hey|ok|okay|thanks|thank you|yes|yeah|sure)\\b/i,
};
const CHECKING_DELAY_MS = 1000;
const STILL_CHECKING_DELAY_MS = 6000;
const DEEPGRAM_SPEAK_URL = 'https://api.deepgram.com/v2/speak?model=flux-fitri-id&encoding=mp3';
const MAX_CALL_SECONDS = 300;
import { useI18n } from './i18n.jsx';
import { logUserActivity } from './lib/activityLog.js';
import { askConcierge } from './concierge.js';
import { useDialog } from './hooks.js';
import ChatHeader from './components/concierge/ChatHeader.jsx';
import ChatMessage from './components/concierge/ChatMessage.jsx';
import QuickPrompt from './components/concierge/QuickPrompt.jsx';
import ChatInput from './components/concierge/ChatInput.jsx';
import SommelierAvatar from './components/concierge/SommelierAvatar.jsx';

export default function Concierge({
  open,
  onClose,
  lang,
  onLang,
  currency,
  messages,
  typing,
  error,
  providerLabel,
  cartCount = 0,
  onSend,
  onAppendMessage,
  onUpdateAssistantMessage,
  onPickDish,
  onAddDish,
  onAddToCart,
  onOpenCart,
  onOpenCheckout,
}) {
  const { t } = useI18n();
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const formRef = useRef(null);
  const [draft, setDraft] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('idle'); // idle | connecting | recording | transcribing
  const [voiceError, setVoiceError] = useState('');
  const voiceStatusRef = useRef('idle');
  const dictationRef = useRef({ socket: null, stream: null, recorder: null, typedText: '', finalText: '', interimText: '', stopping: false, timer: null });
  useEffect(() => { voiceStatusRef.current = voiceStatus; }, [voiceStatus]);

  const [callStatus, setCallStatus] = useState('off'); // off | connecting | listening | thinking | speaking
  const [callTranscript, setCallTranscript] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [callError, setCallError] = useState('');
  const callStatusRef = useRef('off');
  const callRef = useRef({ socket: null, stream: null, recorder: null, finalText: '', interimText: '', turnEnded: false, keepAliveTimer: null, durationTimer: null, timer: null });
  const audioUrlCacheRef = useRef(new Map());
  const setCallState = (nextStatus) => {
    callStatusRef.current = nextStatus;
    setCallStatus(nextStatus);
  };
  useEffect(() => {
    return () => {
      const d = dictationRef.current;
      clearTimeout(d.timer);
      if (d.recorder && d.recorder.state !== 'inactive') { try { d.recorder.stop(); } catch { /* ignore */ } }
      if (d.stream) d.stream.getTracks().forEach((track) => track.stop());
      if (d.socket && d.socket.readyState === WebSocket.OPEN) { try { d.socket.close(); } catch { /* ignore */ } }
    };
  }, []);
  useDialog({ open, onClose, containerRef: panelRef, initialRef: inputRef, trap: true });

  // Every hook must run before this early return (rules of hooks).
  if (!open) return null;

  const quickPrompts = [
    t('quick1'),
    t('quick2'),
    t('quick3'),
    t('quick4'),
    lang === 'ID' ? 'Bantu saya checkout' : 'Help me checkout',
  ];

  const handleChoiceSelect = (choice) => {
    const q = String(choice || '').toLowerCase();
    if ((q.includes('lihat keranjang') || q.includes('view cart')) && onOpenCart) {
      onOpenCart();
      return;
    }
    if ((q.includes('buka checkout') || q.includes('proceed to checkout') || q === 'checkout') && cartCount > 0 && onOpenCheckout) {
      onOpenCheckout();
      return;
    }
    onSend?.(choice);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!draft.trim() || typing) return;
    onSend(draft);
    setDraft('');
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
  };

  const collectTranscript = (data) => {
    const text = data?.channel?.alternatives?.[0]?.transcript || '';
    const d = dictationRef.current;
    if (data.is_final) {
      if (text) d.finalText = `${d.finalText} ${text}`.trim();
      d.interimText = '';
    } else {
      d.interimText = text;
    }
    return `${d.finalText} ${d.interimText}`.trim();
  };

  const envDeepgramKey = (import.meta.env.API_DIAGRAM_VOICE || '').trim();
  const getDeepgramKey = () => {
    if (envDeepgramKey) return envDeepgramKey;
    try { return localStorage.getItem('etoile.deepgramKey') || ''; } catch { return ''; }
  };
  const setDeepgramKey = (k) => { try { localStorage.setItem('etoile.deepgramKey', k); } catch { /* ignore */ } };

  const ensureDeepgramKey = () => {
    if (envDeepgramKey) return envDeepgramKey;
    let key = getDeepgramKey();
    if (!key) {
      key = window.prompt(t('deepgramKeyPrompt') || 'Tempel API key Deepgram (untuk input suara):');
      if (key) setDeepgramKey(key.trim());
    }
    return key ? key.trim() : '';
  };

  const getMicrophone = async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('micUnsupported') || 'Browser ini tidak mendukung mikrofon.');
    try { return await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { throw new Error(t('micPermissionDenied') || 'Izin mikrofon ditolak atau mikrofon tidak tersedia.'); }
  };

  const openDeepgramSocket = (apiKey) => {
    const language = lang === 'ID' ? 'id' : 'en';
    const url = `wss://api.deepgram.com/v1/listen?model=nova-3&language=${language}&smart_format=true&interim_results=true&endpointing=500&utterance_end_ms=1000`;
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url, ['token', apiKey]);
      socket.addEventListener('open', () => resolve(socket));
      socket.addEventListener('error', () => reject(new Error(t('deepgramConnectFailed') || 'Gagal tersambung ke Deepgram. Periksa API key Deepgram dan koneksi internet.')));
    });
  };

  const finishRecording = () => {
    const d = dictationRef.current;
    clearTimeout(d.timer);
    if (d.recorder && d.recorder.state !== 'inactive') { try { d.recorder.stop(); } catch { /* ignore */ } }
    if (d.stream) d.stream.getTracks().forEach((track) => track.stop());
    const { typedText, finalText, interimText, stopping } = d;
    const heard = stopping ? finalText : `${finalText} ${interimText}`.trim();
    const transcript = `${typedText} ${heard}`.trim();
    setDraft(transcript);
    setVoiceStatus('idle');
    if (!stopping) {
      setVoiceError(t('deepgramDisconnected') || 'Sambungan ke Deepgram terputus. Teks yang sudah terdengar ada di kolom pertanyaan.');
    } else if (!finalText && !interimText) {
      setVoiceError(t('voiceNotHeard') || 'Suara tidak terdengar jelas. Dekatkan mikrofon, lalu coba lagi.');
    } else if (transcript && !typing) {
      setDraft('');
      onSend(transcript);
    }
  };

  const stopRecording = () => {
    const d = dictationRef.current;
    if (voiceStatusRef.current !== 'recording') return;
    clearTimeout(d.timer);
    d.stopping = true;
    try { d.recorder.stop(); } catch { /* ignore */ }
    setVoiceStatus('transcribing');
  };

  const startRecording = async () => {
    const apiKey = ensureDeepgramKey();
    if (!apiKey) return;
    setVoiceError('');
    setVoiceStatus('connecting');
    const d = dictationRef.current;
    d.typedText = draft.trim();
    d.finalText = '';
    d.interimText = '';
    d.stopping = false;
    let stream;
    try { stream = await getMicrophone(); }
    catch (e) { setVoiceError(e.message); setVoiceStatus('idle'); return; }
    d.stream = stream;
    let socket;
    try { socket = await openDeepgramSocket(apiKey); }
    catch (e) {
      stream.getTracks().forEach((track) => track.stop());
      setVoiceError(e.message);
      setVoiceStatus('idle');
      return;
    }
    d.socket = socket;
    const recorder = new MediaRecorder(stream);
    d.recorder = recorder;
    socket.addEventListener('message', (event) => {
      let data;
      try { data = JSON.parse(event.data); } catch { return; }
      if (data.type !== 'Results') return;
      const heard = collectTranscript(data);
      setDraft(`${d.typedText} ${heard}`.trim());
    });
    socket.addEventListener('close', () => finishRecording());
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0 && socket.readyState === WebSocket.OPEN) socket.send(event.data);
    });
    recorder.addEventListener('stop', () => {
      stream.getTracks().forEach((track) => track.stop());
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'CloseStream' }));
      setTimeout(() => { try { socket.close(); } catch { /* ignore */ } }, 5000);
    });
    recorder.start(250);
    d.timer = setTimeout(stopRecording, 30000);
    setVoiceStatus('recording');
  };

  const handleMic = () => {
    if (voiceStatus === 'recording') stopRecording();
    else if (voiceStatus === 'idle') startRecording();
  };

  // ---------- Tingkat 4: panggilan suara ----------
  const buildGreeting = () => {
    const hour = new Date().getHours();
    if (lang === 'ID') {
      const time = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
      return `Halo, selamat ${time}! Dengan ${AGENT_NAME} dari customer service. Ada yang bisa saya bantu, Kak?`;
    }
    const time = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    return `Hello, good ${time}! This is ${AGENT_NAME} from customer service. How can I help you today?`;
  };

  const activeLang = lang === 'ID' ? 'ID' : 'EN';
  const needsChecking = (question) => !SMALL_TALK_BY_LANG[activeLang].test(question.trim());

  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const settlesWithin = (promise, ms) => {
    const settled = promise.then(() => true, () => true);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(false), ms));
    return Promise.race([settled, timeout]);
  };

  const getDeepgramKeyForCall = () => {
    const k = (import.meta.env.API_DIAGRAM_VOICE || '').trim() || getDeepgramKey() || '';
    return k;
  };

  const requestSpeech = async (apiKey, text) => {
    const response = await fetch(DEEPGRAM_SPEAK_URL, {
      method: 'POST',
      headers: { Authorization: `Token ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error('Gagal membuat suara agent.');
    return response;
  };

  const playAudio = (audio, text, onStart, onProgress) => new Promise((resolve, reject) => {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    let started = false;
    let lastCount = 0;
    let rafId = 0;
    let timerId = 0;

    const emitProgress = () => {
      if (!started || !words.length) return;
      const duration = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Math.max(1.2, words.length * 0.35);
      const ratio = Math.min(1, Math.max(0, audio.currentTime / duration));
      const count = Math.max(1, Math.min(words.length, Math.ceil(ratio * words.length)));
      if (count !== lastCount) {
        lastCount = count;
        onProgress?.(words.slice(0, count).join(' '));
      }
    };

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) clearInterval(timerId);
      audio.removeEventListener('timeupdate', emitProgress);
    };

    audio.addEventListener('ended', () => {
      cleanup();
      if (started && words.length) onProgress?.(words.join(' '));
      resolve();
    }, { once: true });

    audio.addEventListener('error', (err) => {
      cleanup();
      reject(err);
    }, { once: true });

    audio.addEventListener('timeupdate', emitProgress);

    Promise.resolve(audio.play())
      .then(() => {
        started = true;
        const initial = words.length ? words[0] : text;
        lastCount = words.length ? 1 : 0;
        onStart?.(initial);
        timerId = setInterval(emitProgress, 60);
      })
      .catch((err) => {
        cleanup();
        reject(err);
      });
  });

  const getAgentAudio = async (apiKey, text) => {
    const key = `${apiKey}::${text}`;
    const cached = audioUrlCacheRef.current.get(key);
    if (cached) return cached;
    const response = await requestSpeech(apiKey, text);
    const url = URL.createObjectURL(await response.blob());
    audioUrlCacheRef.current.set(key, url);
    return url;
  };

  // Ngomongkan seluruh kalimat dalam satu TTS request (di-cache per teks) supaya
  // jawaban pelanggan tidak menunggu request suara per kata.
  const speak = async (text, onStart, onSubtitle) => {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const apiKey = getDeepgramKeyForCall();
    const audioUrl = await getAgentAudio(apiKey, clean);
    if (callStatusRef.current === 'off') return clean;
    const audio = new Audio(audioUrl);
    setCallState('speaking');
    logUserActivity({ type: 'voice_call', action: 'Memulai panggilan suara dengan AI Sommelier' });
    await playAudio(audio, clean, onStart, onSubtitle);
    return clean;
  };

  const agentSays = async (text, onStart, onSubtitle) => {
    try { await speak(text, onStart, onSubtitle); }
    catch (e) { endCall(e.message); return; }
    if (callStatusRef.current !== 'off') resumeListening();
  };

  const pauseListening = () => {
    const c = callRef.current;
    c.finalText = '';
    c.interimText = '';
    c.turnEnded = false;
    if (c.recorder?.state === 'recording') c.recorder.pause();
  };

  const resumeListening = () => {
    const c = callRef.current;
    c.finalText = '';
    c.interimText = '';
    c.turnEnded = false;
    if (c.recorder?.state === 'paused') c.recorder.resume();
    setCallState('listening');
    setCallTranscript('');
  };

  const answerCustomer = async (question) => {
    if (callStatusRef.current !== 'listening') return;
    pauseListening();
    setCallState('thinking');
    onAppendMessage?.('user', question);
    const history = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: question },
    ];
    const replyPromise = (async () => {
      const r = await askConcierge({ messages: history, lang, currency, systemSuffix: CALL_RULES });
      return r.text;
    })();

    const checkingLines = CHECKING_LINES_BY_LANG[activeLang];
    const thanksLines = THANKS_FOR_WAITING_LINES_BY_LANG[activeLang];
    const stillLine = STILL_CHECKING_LINE_BY_LANG[activeLang];

    const startAssistantLine = (initial) => {
      setCallTranscript(initial);
      onAppendMessage?.('assistant', initial);
    };
    const updateAssistantLine = (content) => {
      setCallTranscript(content);
      onUpdateAssistantMessage?.(content);
    };

    let waited = false;
    let chosenChecking = '';
    if (needsChecking(question) && !(await settlesWithin(replyPromise, CHECKING_DELAY_MS))) {
      waited = true;
      chosenChecking = pickRandom(checkingLines);
      await speak(chosenChecking, startAssistantLine, updateAssistantLine);
      if (callStatusRef.current !== 'off' && !(await settlesWithin(replyPromise, STILL_CHECKING_DELAY_MS))) {
        await speak(stillLine, startAssistantLine, updateAssistantLine);
      }
    }

    let reply;
    try { reply = await replyPromise; }
    catch (e) {
      console.error('answerCustomer failed:', e?.message || e);
      // Don't close the call on a failed answer; keep listening so Q&A continues.
      const detail = e?.message ? ` (${e.message})` : '';
      const errMsg = lang === 'ID'
        ? `Maaf Kak, saya belum bisa menjawab sekarang.${detail} Coba tanyakan lagi ya.`
        : `Sorry, I couldn't answer that right now.${detail} Please try again.`;
      if (callStatusRef.current !== 'off') await speak(errMsg, startAssistantLine, updateAssistantLine);
      if (callStatusRef.current !== 'off') resumeListening();
      return;
    }
    if (waited) reply = `${pickRandom(thanksLines)} ${reply}`;
    setCallTranscript('');
    if (callStatusRef.current !== 'off') await agentSays(reply, startAssistantLine, updateAssistantLine);
  };

  const handleCallMessage = (event) => {
    if (callStatusRef.current !== 'listening') return;
    let data;
    try { data = JSON.parse(event.data); } catch { return; }
    const c = callRef.current;
    if (data.type === 'Results') {
      const text = data?.channel?.alternatives?.[0]?.transcript || '';
      if (data.is_final) {
        if (text) c.finalText = `${c.finalText} ${text}`.trim();
        c.interimText = '';
      } else {
        c.interimText = text;
      }
      setCallTranscript(`${c.finalText} ${c.interimText}`.trim());
    }
    if (data.type === 'UtteranceEnd' && (c.finalText || c.interimText)) c.turnEnded = true;
    if (c.turnEnded && !c.interimText && c.finalText && c.finalText.trim()) {
      const q = c.finalText.trim();
      c.finalText = '';
      c.interimText = '';
      c.turnEnded = false;
      answerCustomer(q);
    }
  };

  const startCall = async () => {
    const apiKey = getDeepgramKeyForCall();
    if (!apiKey) {
      setCallError(t('deepgramKeyPrompt') || 'Tempel API key Deepgram (untuk input suara):');
      return;
    }
    setCallError('');
    setCallState('connecting');
    setCallDuration(0);
    const c = callRef.current;
    c.finalText = '';
    c.interimText = '';
    c.turnEnded = false;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setCallState('off'); setCallError(t('micPermissionDenied') || 'Izin mikrofon ditolak.'); return; }
    c.stream = stream;
    let socket;
    try { socket = await openDeepgramSocket(apiKey); }
    catch (e) {
      stream.getTracks().forEach((tr) => tr.stop());
      setCallState('off');
      setCallError(e.message);
      return;
    }
    c.socket = socket;
    const recorder = new MediaRecorder(stream);
    c.recorder = recorder;
    socket.addEventListener('message', handleCallMessage);
    socket.addEventListener('close', () => {
      if (callStatusRef.current !== 'off') endCall(t('deepgramDisconnected') || 'Sambungan ke Deepgram terputus.');
    });
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0 && socket.readyState === WebSocket.OPEN && callStatusRef.current === 'listening') socket.send(event.data);
    });
    recorder.start(250);
    pauseListening();
    c.keepAliveTimer = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'KeepAlive' }));
    }, 5000);
    c.durationTimer = setInterval(() => setCallDuration((d) => d + 1), 1000);
    c.timer = setTimeout(() => endCall(), MAX_CALL_SECONDS * 1000);
    setCallState('speaking');
    logUserActivity({ type: 'voice_call', action: 'Memulai panggilan suara dengan AI Sommelier' });
    // greeting
    const greeting = buildGreeting();
    await agentSays(
      greeting,
      (initial) => { setCallTranscript(initial); onAppendMessage?.('assistant', initial); },
      (content) => { setCallTranscript(content); onUpdateAssistantMessage?.(content); }
    );
  };

  const endCall = (errorMsg) => {
    const c = callRef.current;
    clearTimeout(c.timer);
    clearInterval(c.keepAliveTimer);
    clearInterval(c.durationTimer);
    if (c.recorder && c.recorder.state !== 'inactive') { try { c.recorder.stop(); } catch { /* ignore */ } }
    if (c.stream) c.stream.getTracks().forEach((tr) => tr.stop());
    if (c.socket && c.socket.readyState === WebSocket.OPEN) { try { c.socket.close(); } catch { /* ignore */ } }
    c.socket = null; c.stream = null; c.recorder = null;
    setCallState('off');
    setCallTranscript('');
    if (errorMsg) setCallError(errorMsg);
  };

  const handlePhone = () => {
    if (callStatus === 'off') startCall();
    else endCall();
  };

  return (
    <section ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="ÉTOILE AI Sommelier" className="concierge">
      <ChatHeader
        lang={lang}
        onLang={onLang}
        providerLabel={providerLabel}
        callStatus={callStatus}
        typing={typing}
        userTyping={Boolean(draft.trim())}
        onPhone={handlePhone}
        onClose={onClose}
      />

      {callStatus !== 'off' && (
        <div className={`call-bar call-stage is-${callStatus}`} role="status" aria-live="polite">
          <div className="concierge-composer-inner call-stage-inner">
            <div className="call-stage-head">
              <span className="call-stage-name">ÉTOILE AI Sommelier</span>
              <span className="call-stage-timer">
                {Math.floor(callDuration / 60)}:{String(callDuration % 60).padStart(2, '0')}
              </span>
            </div>

            <div className={`call-orb-wrap is-${callStatus}`} aria-hidden="true">
              <span className="call-orb-ring call-orb-ring-1" />
              <span className="call-orb-ring call-orb-ring-2" />
              <div className="call-orb">
                <div className="call-orb-core" />
                <div className="call-wave">
                  <i /><i /><i /><i /><i />
                </div>
              </div>
            </div>

            <div className="call-status-text">
              <strong>
                {callStatus === 'connecting'
                  ? (lang === 'ID' ? 'Menghubungkan…' : 'Connecting…')
                  : callStatus === 'listening'
                    ? (lang === 'ID' ? 'Mendengarkan…' : 'Listening…')
                    : callStatus === 'thinking'
                      ? (lang === 'ID' ? 'Berpikir…' : 'Thinking…')
                      : (lang === 'ID' ? 'Berbicara…' : 'Speaking…')}
              </strong>
              <p className="call-subtitle">
                {callTranscript || (callStatus === 'listening' ? (lang === 'ID' ? 'Silakan bicara…' : 'Speak now…') : '')}
              </p>
            </div>

            <div className="call-controls">
              <button
                type="button"
                className="call-hangup-btn"
                onClick={() => endCall()}
                aria-label={lang === 'ID' ? 'Akhiri panggilan' : 'End call'}
                title={lang === 'ID' ? 'Akhiri panggilan' : 'End call'}
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
                  <line x1="23" y1="1" x2="1" y2="23" />
                </svg>
              </button>
            </div>
          </div>
          {callError && <p className="concierge-composer-inner chat-error" role="alert">{callError}</p>}
        </div>
      )}

      <div className="chat-log" role="log" aria-live="polite" aria-label="Conversation">
        <div className="chat-log-inner">
          {messages.map((m, i) => (
            <ChatMessage
              key={i}
              message={m}
              lang={lang}
              currency={currency}
              cartCount={cartCount}
              onPickDish={onPickDish}
              onAddDish={onAddDish}
              onAddToCart={onAddToCart}
              onOpenCart={onOpenCart}
              onOpenCheckout={onOpenCheckout}
              onSelectChoice={handleChoiceSelect}
            />
          ))}
          {typing && (
            <div className="chat-typing-bubble" role="status" aria-live="polite">
              <SommelierAvatar size={28} typing />
              <div className="chat-typing-content">
                <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                <span className="chat-typing-text">{t('typing')}</span>
              </div>
            </div>
          )}
          {error && (
            <p className="chat-error" role="alert">
              {error} {t('errorSuffix')}
            </p>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {callStatus === 'off' && (
        <>
          <QuickPrompt
            prompts={quickPrompts}
            disabled={typing}
            onSelect={onSend}
          />
          <ChatInput
            formRef={formRef}
            inputRef={inputRef}
            draft={draft}
            onDraftChange={setDraft}
            onSubmit={submit}
            onMic={handleMic}
            typing={typing}
            voiceStatus={voiceStatus}
            voiceError={voiceError}
          />
        </>
      )}
    </section>
  );
}
