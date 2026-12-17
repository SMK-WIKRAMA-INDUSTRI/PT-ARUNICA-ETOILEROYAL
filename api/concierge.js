import { localizeHours, localizeMenu, localizeRestaurant, MENU_DATA, RESTAURANT } from '../src/data.js';
import { formatPrice } from '../src/currency.js';

const DEFAULT_BASE_URL = 'https://api.deepseek.com/v1/chat/completions';
const CATALOG_TTL_MS = 30_000;
const DEFAULT_CATALOG = { profile: RESTAURANT, categories: null, products: MENU_DATA };
let catalogCache = { at: 0, data: DEFAULT_CATALOG };

const text = (value) => (value == null ? '' : String(value));
const list = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
const bool = (value) => value === true || value === 'true' || value === 1;

function normalizeServerRow(row) {
  return {
    id: text(row.id),
    category: row.category_id || row.category,
    name: text(row.name || row.id),
    price: Number(row.price) || 0,
    dishType: text(row.dish_type || row.dishType),
    weight: text(row.weight),
    recommendedTemp: text(row.recommended_temp || row.recommendedTemp),
    provenance: text(row.provenance),
    provenanceId: text(row.provenance_id || row.provenanceId),
    description: text(row.description),
    descriptionId: text(row.description_id || row.descriptionId),
    ingredients: list(row.ingredients),
    ingredientsId: list(row.ingredients_id || row.ingredientsId),
    flavorProfile: text(row.flavor_profile || row.flavorProfile),
    flavorProfileId: text(row.flavor_profile_id || row.flavorProfileId),
    pairing: text(row.pairing),
    pairingId: text(row.pairing_id || row.pairingId),
    allergens: text(row.allergens),
    allergensId: text(row.allergens_id || row.allergensId),
    chefRecommended: bool(row.chef_recommended || row.chefRecommended),
    glutenFree: bool(row.gluten_free || row.glutenFree),
  };
}

function normalizeServerProfile(row) {
  return {
    ...RESTAURANT,
    ...row,
    tagline: text(row.tagline || RESTAURANT.tagline),
    taglineId: text(row.tagline_id || row.taglineId || RESTAURANT.taglineId),
    dressCode: text(row.dress_code || row.dressCode || RESTAURANT.dressCode),
    dressCodeId: text(row.dress_code_id || row.dressCodeId || RESTAURANT.dressCodeId),
  };
}

async function supabaseSelect(baseUrl, key, table, query) {
  const response = await fetch(`${baseUrl}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error(`${table}: ${response.status}`);
  return response.json();
}

async function refreshCatalog() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!supabaseUrl || !supabaseKey) return DEFAULT_CATALOG;
  if (Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.data;
  try {
    const [profileRows, categoryRows, productRows] = await Promise.all([
      supabaseSelect(supabaseUrl, supabaseKey, 'restaurant_profile', 'id=eq.main&select=*'),
      supabaseSelect(supabaseUrl, supabaseKey, 'categories', 'active=eq.true&select=*&order=sort_order.asc'),
      supabaseSelect(supabaseUrl, supabaseKey, 'products', 'active=eq.true&select=*&order=sort_order.asc'),
    ]);
    catalogCache = {
      at: Date.now(),
      data: {
        profile: profileRows[0] ? normalizeServerProfile(profileRows[0]) : RESTAURANT,
        categories: Array.isArray(categoryRows) && categoryRows.length
          ? categoryRows.map((row) => ({ id: row.id, name: text(row.name), nameId: text(row.name_id || row.nameId) }))
          : null,
        products: Array.isArray(productRows) && productRows.length
          ? productRows.map(normalizeServerRow)
          : MENU_DATA,
      },
    };
  } catch {
    catalogCache = { at: Date.now(), data: DEFAULT_CATALOG };
  }
  return catalogCache.data;
}

function normalizeCompletionsUrl(raw) {
  const value = (raw || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  if (!value) return DEFAULT_BASE_URL;
  if (value.endsWith('/chat/completions')) return value;
  return `${value}/chat/completions`;
}

function buildSystemPrompt(lang, currency, catalog = DEFAULT_CATALOG, localInfo = {}) {
  const id = lang === 'ID';
  const menu = localizeMenu(lang, currency, catalog.products, catalog.categories).map((dish) => (
    `${dish.id}: ${dish.name}, ${formatPrice(dish.price, currency)}, ${dish.weight}; ${dish.flavorProfile}; ${dish.recommendedTemp}; pairing: ${dish.pairing}; allergens: ${dish.allergens}.`
  )).join('\n');
  const hours = localizeHours(lang).map(([day, time]) => `${day}: ${time}`).join('; ');
  const restaurant = localizeRestaurant(lang, catalog.profile);
  const example = formatPrice(catalog.products[0]?.price || 95, currency);
  const localGreeting = typeof localInfo.localGreeting === 'string' && localInfo.localGreeting.trim()
    ? localInfo.localGreeting.trim()
    : (id ? 'Selamat datang' : 'Welcome');
  const localHourNote = Number.isFinite(Number(localInfo.localHour))
    ? `${Number(localInfo.localHour)}:00`
    : 'waktu lokal tamu';

  return [
    id
      ? 'Kamu adalah sommelier steak ÉTOILE ROYALE yang hangat dan sopan di Kota Luksemburg. Balas HANYA dalam Bahasa Indonesia yang alami dan ringkas.'
      : "You are ÉTOILE ROYALE's warm, polished steak sommelier in Luxembourg City. Reply ONLY in natural, concise English.",
    id
      ? `Waktu lokal tamu saat ini sekitar ${localHourNote} (${localGreeting}). Jika tamu menyapa (halo, hai, selamat pagi/siang/sore/malam) atau membuka percakapan, sapa balik menggunakan "${localGreeting}" dan JANGAN memakai "Selamat malam" jika saat ini bukan malam hari.`
      : `The guest's current local time is around ${localHourNote} (${localGreeting}). When greeting the guest back, use "${localGreeting}" rather than "Good evening" if it is morning or afternoon.`,
    id
      ? `Saat menyebut harga, selalu tulis dalam ${currency} seperti ${example}. Jangan pernah memakai simbol € dan jangan mengarang harga.`
      : `When you mention a price, always write it in ${currency} like ${example}. Never use the € symbol and never invent prices.`,
    'Only recommend items and facts from the menu below. Never invent availability, ingredients, allergens or guarantees.',
    'Reservation requests are not confirmed until the restaurant replies. Ask at most one short follow-up when preferences are unclear.',
    id
      ? 'Balas dengan objek JSON yang valid, persis: {"text":"jawaban Anda di sini","recommendedIds":["id1","id2"],"action":null,"choices":["pilihan 1","pilihan 2"]}. Gunakan maksimal tiga ID menu yang persis dari daftar di bawah. Jika user meminta checkout/bayar set action ke "checkout" (atau "open_cart" untuk melihat keranjang) dan berikan maksimal 3 pilihan aksi singkat di choices. Jangan sertakan teks di luar JSON.'
      : 'Reply with a valid JSON object, exactly: {"text":"your answer here","recommendedIds":["id1","id2"],"action":null,"choices":["choice 1","choice 2"]}. Use at most three exact menu IDs from the list below. If the user asks to checkout/pay set action to "checkout" (or "open_cart" to view cart) and provide up to 3 short next-step options in choices. Do not include text outside the JSON.',
    `Restaurant: ${restaurant.name}, ${restaurant.address}.`,
    `Hours: ${hours}.`,
    `Menu:\n${menu}`
  ].join('\n');
}

function parseReply(rawContent, catalog = DEFAULT_CATALOG) {
  const validIds = new Set(catalog.products.map((dish) => dish.id));
  const cleaned = String(rawContent || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const parsed = JSON.parse(cleaned);
    const textReply = typeof parsed?.text === 'string' && parsed.text.trim() ? parsed.text.trim() : cleaned;
    const recommendedIds = Array.isArray(parsed?.recommendedIds)
      ? [...new Set(parsed.recommendedIds.filter((id) => validIds.has(id)))].slice(0, 3)
      : [];
    const action = parsed?.action === 'checkout' || parsed?.action === 'open_cart' ? parsed.action : null;
    const choices = Array.isArray(parsed?.choices)
      ? parsed.choices.filter((c) => typeof c === 'string' && c.trim()).slice(0, 3)
      : [];
    return { text: textReply, recommendedIds, action, choices };
  } catch {
    return { text: cleaned, recommendedIds: [], action: null, choices: [] };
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

  const catalog = await refreshCatalog();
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
          {
            role: 'system',
            content: buildSystemPrompt(lang, currency, catalog, {
              localHour: body?.localHour,
              localGreeting: body?.localGreeting,
            }),
          },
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

    res.status(200).json(parseReply(content, catalog));
  } catch (error) {
    res.status(502).json({ error: error?.message || 'Unexpected concierge proxy error.' });
  }
}
