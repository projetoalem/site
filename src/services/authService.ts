import { User as SupabaseUser } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../supabase';

export interface CmsAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

const devSandboxListeners = new Set<(user: CmsAuthUser | null) => void>();

function getDevSandboxUser(): CmsAuthUser | null {
  if (!import.meta.env.DEV || isSupabaseConfigured) return null;
  try {
    if (window.sessionStorage.getItem('cms_dev_sandbox_active') !== 'true') {
      return null;
    }
  } catch {
    return null;
  }
  return {
    uid: 'dev-local-admin',
    email: 'dev@local.test',
    displayName: 'Admin (Modo Teste)',
    emailVerified: true,
  };
}

export function enterDevSandboxAuth(): void {
  if (!import.meta.env.DEV || isSupabaseConfigured) return;
  try {
    window.sessionStorage.setItem('cms_dev_sandbox_active', 'true');
  } catch {
    // ignore storage errors
  }
  const devUser = getDevSandboxUser();
  devSandboxListeners.forEach((cb) => cb(devUser));
}

function mapSupabaseUser(user: SupabaseUser | null | undefined): CmsAuthUser | null {
  if (!user) return null;
  const confirmed = Boolean(user.email_confirmed_at || user.confirmed_at);
  return {
    uid: user.id,
    email: user.email ?? null,
    displayName:
      (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
      (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
      null,
    emailVerified: confirmed,
  };
}

export function subscribeAuthState(onChange: (user: CmsAuthUser | null) => void): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxListeners.add(onChange);
    onChange(getDevSandboxUser());
    return () => {
      devSandboxListeners.delete(onChange);
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    onChange(null);
    return () => {};
  }

  let active = true;

  void supabase.auth.getSession().then(({ data }) => {
    if (active) {
      onChange(mapSupabaseUser(data.session?.user));
    }
  });

  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) {
      onChange(mapSupabaseUser(session?.user));
    }
  });

  return () => {
    active = false;
    listener.subscription.unsubscribe();
  };
}

export async function signInWithEmailPassword(email: string, password: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Banco Supabase ainda não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no Netlify (ou .env).'
    );
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes('email not confirmed')) {
      throw new Error('Seu e-mail ainda não foi confirmado para acesso ao painel.');
    }
    if (error.message.toLowerCase().includes('invalid login credentials')) {
      throw new Error('E-mail ou senha incorretos.');
    }
    throw new Error(error.message);
  }
}

export async function signOutCms(): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    try {
      window.sessionStorage.removeItem('cms_dev_sandbox_active');
    } catch {
      // ignore storage errors
    }
    devSandboxListeners.forEach((cb) => cb(null));
    return;
  }

  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}
