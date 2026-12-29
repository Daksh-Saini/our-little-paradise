import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadSupabaseCredentials } from '../multiplayer/storage';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

/**
 * Lazily returns a singleton Supabase client configured with the project's
 * publishable key (never a secret/service_role key). Returns null when unconfigured.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const creds = loadSupabaseCredentials();
  if (!creds) return null;

  const signature = `${creds.url}|${creds.anonKey}`;
  if (cachedClient && cachedKey === signature) {
    return cachedClient;
  }

  cachedClient = createClient(creds.url, creds.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 15,
      },
    },
  });
  cachedKey = signature;
  return cachedClient;
}

export function resetSupabaseClient(): void {
  cachedClient = null;
  cachedKey = '';
}
