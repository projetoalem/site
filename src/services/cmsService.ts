import {
  DEFAULT_MENUS,
  DEFAULT_PAGES,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaultAlemDoRecreio';
import { isSupabaseConfigured } from '../supabase';
import {
  addAdminUserSupabase,
  checkIsRegisteredAdminSupabase,
  deleteCmsPageSupabase,
  deleteContactMessageSupabase,
  deleteMenuItemSupabase,
  removeAdminUserSupabase,
  saveCmsPageSupabase,
  saveMenuItemSupabase,
  saveSiteSettingsSupabase,
  seedAlemDoRecreioDefaultsSupabase,
  submitContactMessageSupabase,
  subscribeAdminMenusSupabase,
  subscribeAdminPagesSupabase,
  subscribeAdminsSupabase,
  subscribeContactMessagesSupabase,
  subscribePublicMenusSupabase,
  subscribePublicPagesSupabase,
  subscribePublicSettingsSupabase,
  updateContactMessageStatusSupabase,
} from './supabaseCmsService';
import {
  AdminUser,
  CmsPage,
  ContactMessage,
  ContactMessageStatus,
  MenuItem,
  sanitizeId,
  sanitizeSlug,
  SiteSettings,
} from '../types/cms';

function assertSupabaseReady(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Banco Supabase não configurado. Adicione VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.'
    );
  }
}

// --- Dev-only in-memory sandbox (eliminated from production builds via import.meta.env.DEV) ---
interface DevSandboxState {
  settings: SiteSettings;
  menus: MenuItem[];
  pages: CmsPage[];
  messages: ContactMessage[];
  admins: AdminUser[];
}

const devSandboxState: DevSandboxState = {
  settings: { ...DEFAULT_SITE_SETTINGS },
  menus: JSON.parse(JSON.stringify(DEFAULT_MENUS)) as MenuItem[],
  pages: JSON.parse(JSON.stringify(DEFAULT_PAGES)) as CmsPage[],
  messages: [],
  admins: [
    {
      id: 'dev-local-admin',
      email: 'dev@local.test',
      name: 'Admin (Modo Teste)',
      role: 'admin',
      addedBy: 'dev-sandbox',
    },
  ],
};

const devListeners = {
  settings: new Set<() => void>(),
  menus: new Set<() => void>(),
  pages: new Set<() => void>(),
  messages: new Set<() => void>(),
  admins: new Set<() => void>(),
};

function notifyDev(topic: keyof typeof devListeners) {
  devListeners[topic].forEach((cb) => cb());
}

// --- Public Listeners ---

export function subscribePublicSettings(
  onData: (settings: SiteSettings, existsInDb: boolean) => void,
  onError?: (message: string) => void
): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () => onData({ ...devSandboxState.settings }, true);
    devListeners.settings.add(emit);
    emit();
    return () => {
      devListeners.settings.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData(DEFAULT_SITE_SETTINGS, false);
    return () => {};
  }
  return subscribePublicSettingsSupabase(onData, onError);
}

export function subscribePublicMenus(
  onData: (menus: MenuItem[], hasDbRecords: boolean) => void,
  onError?: (message: string) => void
): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () =>
      onData(
        devSandboxState.menus
          .filter((m) => m.visible)
          .sort((a, b) => a.order - b.order),
        true
      );
    devListeners.menus.add(emit);
    emit();
    return () => {
      devListeners.menus.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([], false);
    return () => {};
  }
  return subscribePublicMenusSupabase(onData, onError);
}

export function subscribePublicPages(
  onData: (pages: CmsPage[], hasDbRecords: boolean) => void,
  onError?: (message: string) => void
): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () =>
      onData(
        devSandboxState.pages.filter((p) => p.status === 'published'),
        true
      );
    devListeners.pages.add(emit);
    emit();
    return () => {
      devListeners.pages.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([], false);
    return () => {};
  }
  return subscribePublicPagesSupabase(onData, onError);
}

// --- Admin Listeners ---

export function subscribeAdminMenus(onData: (menus: MenuItem[]) => void): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () => onData([...devSandboxState.menus].sort((a, b) => a.order - b.order));
    devListeners.menus.add(emit);
    emit();
    return () => {
      devListeners.menus.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminMenusSupabase(onData);
}

export function subscribeAdminPages(onData: (pages: CmsPage[]) => void): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () => onData([...devSandboxState.pages]);
    devListeners.pages.add(emit);
    emit();
    return () => {
      devListeners.pages.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminPagesSupabase(onData);
}

export function subscribeContactMessages(onData: (items: ContactMessage[]) => void): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () => onData([...devSandboxState.messages]);
    devListeners.messages.add(emit);
    emit();
    return () => {
      devListeners.messages.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeContactMessagesSupabase(onData);
}

export function subscribeAdmins(
  onData: (items: AdminUser[]) => void,
  onError?: (message: string) => void
): () => void {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const emit = () => onData([...devSandboxState.admins]);
    devListeners.admins.add(emit);
    emit();
    return () => {
      devListeners.admins.delete(emit);
    };
  }
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminsSupabase(onData, onError);
}

export async function checkIsRegisteredAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    return uid === 'dev-local-admin';
  }
  if (!isSupabaseConfigured) return false;
  return checkIsRegisteredAdminSupabase(uid, email);
}

// --- Write Operations ---

export async function saveSiteSettings(
  settings: Omit<SiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  uid: string
): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.settings = {
      ...devSandboxState.settings,
      ...settings,
      id: 'global',
      updatedAt: new Date().toISOString(),
      updatedBy: uid,
    };
    notifyDev('settings');
    return;
  }
  assertSupabaseReady();
  return saveSiteSettingsSupabase(settings, uid);
}

export async function saveMenuItem(
  item: Omit<MenuItem, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const id = sanitizeId(item.id || `menu-${item.location}-${item.label}`);
    const saved: MenuItem = { ...item, id, authorId: uid };
    if (isNew) {
      devSandboxState.menus = [...devSandboxState.menus.filter((m) => m.id !== id), saved];
    } else {
      devSandboxState.menus = devSandboxState.menus.map((m) => (m.id === id ? saved : m));
    }
    notifyDev('menus');
    return;
  }
  assertSupabaseReady();
  return saveMenuItemSupabase(item, uid, isNew);
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.menus = devSandboxState.menus.filter((m) => m.id !== id);
    notifyDev('menus');
    return;
  }
  assertSupabaseReady();
  return deleteMenuItemSupabase(id);
}

export async function saveCmsPage(
  page: Omit<CmsPage, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const cleanSlug = sanitizeSlug(page.slug || page.title, true);
    const id = sanitizeId(page.id || cleanSlug);
    const saved: CmsPage = { ...page, id, slug: cleanSlug, authorId: uid };
    if (isNew) {
      devSandboxState.pages = [...devSandboxState.pages.filter((p) => p.id !== id), saved];
    } else {
      devSandboxState.pages = devSandboxState.pages.map((p) => (p.id === id ? saved : p));
    }
    notifyDev('pages');
    return;
  }
  assertSupabaseReady();
  return saveCmsPageSupabase(page, uid, isNew);
}

export async function deleteCmsPage(id: string): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.pages = devSandboxState.pages.filter((p) => p.id !== id);
    notifyDev('pages');
    return;
  }
  assertSupabaseReady();
  return deleteCmsPageSupabase(id);
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.messages = [
      {
        id: `msg-${Date.now()}`,
        ...input,
        status: 'new',
        createdAt: new Date().toISOString(),
      },
      ...devSandboxState.messages,
    ];
    notifyDev('messages');
    return;
  }
  assertSupabaseReady();
  return submitContactMessageSupabase(input);
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.messages = devSandboxState.messages.map((m) =>
      m.id === id ? { ...m, status } : m
    );
    notifyDev('messages');
    return;
  }
  assertSupabaseReady();
  return updateContactMessageStatusSupabase(id, status);
}

export async function deleteContactMessage(id: string): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.messages = devSandboxState.messages.filter((m) => m.id !== id);
    notifyDev('messages');
    return;
  }
  assertSupabaseReady();
  return deleteContactMessageSupabase(id);
}

export async function addAdminUser(
  input: { uid: string; email: string; name: string; role: 'admin' | 'editor' },
  currentUid: string
): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const id = sanitizeId(input.uid || `adm-${input.email}`);
    devSandboxState.admins = [
      ...devSandboxState.admins.filter((a) => a.id !== id),
      { id, email: input.email.toLowerCase(), name: input.name, role: input.role, addedBy: currentUid },
    ];
    notifyDev('admins');
    return;
  }
  assertSupabaseReady();
  return addAdminUserSupabase(input, currentUid);
}

export async function removeAdminUser(uid: string): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    devSandboxState.admins = devSandboxState.admins.filter((a) => a.id !== uid);
    notifyDev('admins');
    return;
  }
  assertSupabaseReady();
  return removeAdminUserSupabase(uid);
}

export async function seedAlemDoRecreioDefaults(uid: string, overwriteExisting = false): Promise<number> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    if (overwriteExisting) {
      devSandboxState.settings = { ...DEFAULT_SITE_SETTINGS, updatedBy: uid };
      devSandboxState.menus = JSON.parse(JSON.stringify(DEFAULT_MENUS)) as MenuItem[];
      devSandboxState.pages = JSON.parse(JSON.stringify(DEFAULT_PAGES)) as CmsPage[];
      notifyDev('settings');
      notifyDev('menus');
      notifyDev('pages');
      return 1 + devSandboxState.menus.length + devSandboxState.pages.length;
    }
    return 0;
  }
  assertSupabaseReady();
  return seedAlemDoRecreioDefaultsSupabase(uid, overwriteExisting);
}
