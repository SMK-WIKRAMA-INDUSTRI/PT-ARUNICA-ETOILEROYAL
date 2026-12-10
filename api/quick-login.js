import crypto from 'node:crypto';

const QUICK_EMAIL = 'member@etoileroyale.app';

function getQuickPassword(secretKey) {
  return crypto.createHmac('sha256', secretKey).update(QUICK_EMAIL).digest('hex').slice(0, 24) + 'A1!';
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
    res.status(405).json({ error: 'Method not allowed. Use POST /api/quick-login.' });
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const secretKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (!supabaseUrl || !secretKey || !anonKey) {
    res.status(503).json({ error: 'Supabase quick-login is not configured on the server.' });
    return;
  }

  const password = getQuickPassword(secretKey);

  const signIn = () => fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: QUICK_EMAIL, password }),
  });

  try {
    let tokenRes = await signIn();
    if (!tokenRes.ok) {
      await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: QUICK_EMAIL,
          password,
          email_confirm: true,
          user_metadata: { full_name: 'Member Étoile' },
        }),
      });
      tokenRes = await signIn();
    }

    const data = await tokenRes.json();
    if (!tokenRes.ok || !data?.access_token || !data?.refresh_token) {
      res.status(502).json({ error: data?.error_description || data?.msg || 'Failed to sign in with Supabase.' });
      return;
    }

    res.status(200).json({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      user: data.user || null,
    });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Unexpected Supabase quick-login error.' });
  }
}
