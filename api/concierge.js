import { localizeHours, localizeMenu, localizeRestaurant, MENU_DATA } from '../src/data.js';
import { formatPrice } from '../src/currency.js';

const DEFAULT_BASE_URL = 'https://api.deepseek.com/v1/chat/completions';

function normalizeCompletionsUrl(raw) {
  const value = (raw || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  if (!value) return DEFAULT_BASE_URL;
  if (value.endsWith('/chat/completions')) return value;
  return `${value}/chat/completions`;
}

function buildSystemPrompt(lang, currency) {
  const id = lang === 'ID';
  const menu = localizeMenu(lang, currency).map((dish) => (
    `${dish.id}: ${dish.name}, ${formatPrice(dish.price, currency)}, ${dish.weight}; ${dish.flavorProfile}; ${dish.recommendedTemp}; pairing: ${dish.pairing}; allergens: ${dish.allergens}.`
  )).join('\n');
  const hours = localizeHours(lang).map(([day, time]) => `${day}: ${time}`).join('; ');
  const restaurant = localizeRestaurant(lang);
  const example = formatPrice(MENU_DATA[0]?.price || 95, currency);

  return [
    id
      ? 'Kamu adalah sommelier steak ÉTOILE ROYALE yang hangat dan sopan di Kota Luksemburg. Balas HANYA dalam Bahasa Indonesia yang alami dan ringkas.'
      : "You are ÉTOILE ROYALE's warm, polished steak sommelier in Luxembourg City. Reply ONLY in natural, concise English.",
    id
      ? `Saat menyebut harga, selalu tulis dalam ${currency} seperti ${example}. Jangan pernah memakai simbol € dan jangan mengarang harga.`
      : `When you mention a price, always write it in ${currency} like ${example}. Never use the € symbol and never invent prices.`,
    'Only recommend items and facts from the menu below. Never invent availability, ingredients, allergens or guarantees.',
    'Reservation requests are not confirmed until the restaurant replies. Ask at most one short follow-up when preferences are unclear.',
    id
      ? 'Balas dengan objek JSON yang valid, persis: {"text":"jawaban Anda di sini","recommendedIds":["id1","id2"]}. Gunakan maksimal tiga ID menu yang persis dari daftar di bawah. Jangan sertakan teks di luar JSON.'
      : 'Reply with a valid JSON object, exactly: {"text":"your answer here","recommendedIds":["id1","id2"]}. Use at most three exact menu IDs from the list below. Do not include text outside the JSON.',
    `Restaurant: ${restaurant.name}, ${restaurant.address}.`,
    `Hours: ${hours}.`,
    `Menu:\n${menu}`
  ].join('\n');
}

function parseReply(rawContent) {
  const validIds = new Set(MENU_DATA.map((dish) => dish.id));
  const cleaned = String(rawContent || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const parsed = JSON.parse(cleaned);
    const text = typeof parsed?.text === 'string' && parsed.text.trim() ? parsed.text.trim() : cleaned;
    const recommendedIds = Array.isArray(parsed?.recommendedIds)
      ? [...new Set(parsed.recommendedIds.filter((id) => validIds.has(id)))].slice(0, 3)
      : [];
    return { text, recommendedIds };
  } catch {
    return { text: cleaned, recommendedIds: [] };
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST /api/concierge.' });
    return;
  }

  const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (!apiKey) {
    res.status(503).json({ error: 'DEEPSEEK_API_KEY is not configured on the server.' });
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const lang = body?.lang === 'ID' ? 'ID' : 'EN';
  const currency = ['IDR', 'USD', 'EUR'].includes(body?.currency) ? body.currency : 'IDR';
  const conversation = Array.isArray(body?.messages) ? body.messages : [];
  const usable = conversation
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string' && m.content.trim())
    .slice(-8)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));

  if (!usable.length) {
    res.status(400).json({ error: 'No conversation messages were provided.' });
    return;
  }

  const completionsUrl = normalizeCompletionsUrl(process.env.DEEPSEEK_BASE_URL);
  const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();

  try {
    const upstream = await fetch(completionsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.7,
        max_tokens: 320,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildSystemPrompt(lang, currency) },
          ...usable
        ]
      })
    });

    if (!upstream.ok) {
      const rawErr = await upstream.text().catch(() => '');
      let parsedErr = {};
      try { parsedErr = JSON.parse(rawErr); } catch { /* ignore */ }
      const detail = parsedErr?.error?.message || rawErr.slice(0, 200) || 'unknown provider error';
      res.status(502).json({ error: `AI request failed (${upstream.status}): ${detail}` });
      return;
    }

    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      res.status(502).json({ error: 'The AI provider returned an empty reply.' });
      return;
    }

    res.status(200).json(parseReply(content));
  } catch (error) {
    res.status(502).json({ error: error?.message || 'Unexpected concierge proxy error.' });
  }
}
