import { createClient, SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const rawSupabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
const rawSupabaseAnonKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;
let configError: string | null = null;

if (rawSupabaseUrl || rawSupabaseAnonKey) {
  if (!isValidHttpUrl(rawSupabaseUrl)) {
    configError =
      'VITE_SUPABASE_URL inválida. Informe a URL completa iniciando com https:// (ex.: https://seuprojeto.supabase.co).';
  } else if (!rawSupabaseAnonKey) {
    configError = 'VITE_SUPABASE_ANON_KEY não informada.';
  } else {
    try {
      client = createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
        auth: {
          storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    } catch (err) {
      configError =
        err instanceof Error ? err.message : 'Não foi possível inicializar o cliente Supabase.';
      client = null;
    }
  }
}

export const supabase: SupabaseClient | null = client;
export const isSupabaseConfigured = Boolean(client);
export const supabaseConfigError: string | null = configError;
