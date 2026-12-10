import { isSupabaseConfigured, supabase } from './supabase.js';

const STORAGE_KEY = 'etoile.activities';
const MAX_LOCAL_LOGS = 200;
let remoteTableMissing = false;

function readLocalLogs() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLogs(items) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_LOGS)));
    window.dispatchEvent(new CustomEvent('etoile:activities-updated'));
  } catch {
    /* ignore storage quota errors */
  }
}

export function clearLocalActivityLogs() {
  writeLocalLogs([]);
}

export async function logUserActivity({ type = 'event', action, detail = '', userEmail = '' }) {
  if (typeof window === 'undefined' || !action) return;
  const entry = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    action: String(action).slice(0, 140),
    detail: String(detail || '').slice(0, 260),
    userEmail: String(userEmail || 'Guest').slice(0, 160),
    path: window.location.pathname || '/',
    createdAt: new Date().toISOString(),
  };

  const current = readLocalLogs();
  writeLocalLogs([entry, ...current]);

  if (isSupabaseConfigured && supabase && !remoteTableMissing) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const email = entry.userEmail !== 'Guest' ? entry.userEmail : (session?.user?.email || 'Guest');
      const { error } = await supabase.from('user_activities').insert({
        type: entry.type,
        action: entry.action,
        detail: entry.detail,
        user_email: email,
        user_id: session?.user?.id || null,
        path: entry.path,
      });
      if (error && (error.code === 'PGRST205' || /user_activities/i.test(error.message || ''))) {
        remoteTableMissing = true;
      }
    } catch {
      /* table may not exist yet; local log already saved */
    }
  }
}

export async function loadActivityLogs(limit = 100) {
  const local = readLocalLogs();
  if (!isSupabaseConfigured || !supabase || remoteTableMissing) return local.slice(0, limit);
  try {
    const { data, error } = await supabase
      .from('user_activities')
      .select('id,type,action,detail,user_email,path,created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) {
      if (error.code === 'PGRST205' || /user_activities/i.test(error.message || '')) remoteTableMissing = true;
      return local.slice(0, limit);
    }
    if (!Array.isArray(data)) return local.slice(0, limit);
    const remote = data.map((row) => ({
      id: String(row.id),
      type: row.type || 'event',
      action: row.action || '',
      detail: row.detail || '',
      userEmail: row.user_email || 'Guest',
      path: row.path || '/',
      createdAt: row.created_at || new Date().toISOString(),
    }));
    const merged = [...remote];
    for (const item of local) {
      const exists = merged.some(
        (r) => r.action === item.action && Math.abs(new Date(r.createdAt) - new Date(item.createdAt)) < 5000
      );
      if (!exists) merged.push(item);
    }
    return merged
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  } catch {
    return local.slice(0, limit);
  }
}
