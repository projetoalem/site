import { User as SupabaseUser } from '@supabase/supabase-js';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { isSupabaseConfigured, supabase } from '../supabase';

export interface CmsAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

function mapFirebaseUser(user: FirebaseUser | null): CmsAuthUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
  };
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
  if (isSupabaseConfigured && supabase) {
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

  return onAuthStateChanged(auth, (fbUser) => {
    onChange(mapFirebaseUser(fbUser));
  });
}

export async function signInWithGoogle(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const redirectTo = `${window.location.origin}/admin`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) {
      throw new Error(error.message);
    }
    return;
  }

  await signInWithPopup(auth, googleProvider);
}

export async function signInWithEmailPassword(email: string, password: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Login por e-mail e senha disponível na configuração Supabase.');
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes('email not confirmed')) {
      throw new Error(
        'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada ou confirme o usuário no painel do Supabase.'
      );
    }
    if (error.message.toLowerCase().includes('invalid login credentials')) {
      throw new Error('E-mail ou senha incorretos.');
    }
    throw new Error(error.message);
  }
}

export async function signUpWithEmailPassword(
  email: string,
  password: string
): Promise<{ needsEmailConfirmation: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Cadastro por e-mail disponível na configuração Supabase.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/admin`,
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  const needsEmailConfirmation = !data.session;
  return { needsEmailConfirmation };
}

export async function signOutCms(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
    return;
  }
  await signOut(auth);
}
