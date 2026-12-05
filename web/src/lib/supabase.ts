import { createClient } from '@supabase/supabase-js';

// Keep only https://<project>.supabase.co, even if extra path (like /rest/v1/) was pasted in.
function cleanUrl(raw: string | undefined) {
  if (!raw) return undefined;
  try { return new URL(raw.trim()).origin; } catch { return undefined; }
}

const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

// The anon key is safe in the browser: row level security in the database decides what each user can see.
export const supabase = createClient(url || 'http://localhost', key || 'missing-key');
