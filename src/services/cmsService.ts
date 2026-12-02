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
  deleteMenuItemSupabase,
  removeAdminUserSupabase,
  saveCmsPageSupabase,
  saveMenuItemSupabase,
  saveSiteSettingsSupabase,
  seedAlemDoRecreioDefaultsSupabase,
  subscribeAdminMenusSupabase,
  subscribeAdminPagesSupabase,
  subscribeAdminsSupabase,
  subscribePublicMenusSupabase,
  subscribePublicPagesSupabase,
  subscribePublicSettingsSupabase,
} from './supabaseCmsService';
import {
  AdminUser,
  CmsPage,
  MenuItem,
  sanitizeId,
  sanitizeSlug,
  SiteSettings,
} from '../types/cms';
import { sanitizeSocialLinksForDb } from '../utils/socialLinks';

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
  admins: AdminUser[];
}

const devSandboxState: DevSandboxState = {
  settings: { ...DEFAULT_SITE_SETTINGS },
  menus: JSON.parse(JSON.stringify(DEFAULT_MENUS)) as MenuItem[],
  pages: JSON.parse(JSON.stringify(DEFAULT_PAGES)) as CmsPage[],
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
      socialLinks: sanitizeSocialLinksForDb(settings.socialLinks),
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

export interface BlueprintImportPayload {
  siteSettings?: Partial<SiteSettings>;
  menus?: Array<Partial<MenuItem>>;
  pages?: Array<Partial<CmsPage>>;
}

export async function importProjectBlueprint(
  payload: BlueprintImportPayload,
  uid: string,
  options: { replaceExisting?: boolean; existingMenus?: MenuItem[]; existingPages?: CmsPage[] } = {}
): Promise<{ settingsUpdated: boolean; menusCount: number; pagesCount: number }> {
  const { replaceExisting = false, existingMenus = [], existingPages = [] } = options;
  let settingsUpdated = false;
  let menusCount = 0;
  let pagesCount = 0;

  if (payload.siteSettings && typeof payload.siteSettings === 'object') {
    const mergedSettings: Omit<SiteSettings, 'id' | 'updatedAt' | 'updatedBy'> = {
      ...DEFAULT_SITE_SETTINGS,
      ...payload.siteSettings,
      socialLinks: sanitizeSocialLinksForDb(payload.siteSettings.socialLinks),
    };
    await saveSiteSettings(mergedSettings, uid);
    settingsUpdated = true;
  }

  if (Array.isArray(payload.menus)) {
    const importedMenuIds = new Set<string>();
    for (const raw of payload.menus) {
      if (!raw || typeof raw !== 'object' || !raw.label || !raw.target) continue;
      const id = sanitizeId(String(raw.id || `menu-${raw.location || 'header'}-${raw.label}`));
      importedMenuIds.add(id);
      await saveMenuItem(
        {
          id,
          label: String(raw.label),
          location: raw.location === 'footer' ? 'footer' : 'header',
          linkType: raw.linkType === 'external' ? 'external' : 'page',
          target: String(raw.target),
          order: typeof raw.order === 'number' ? raw.order : 0,
          parentId: typeof raw.parentId === 'string' ? raw.parentId : '',
          visible: raw.visible !== false,
          openInNewTab: Boolean(raw.openInNewTab),
        },
        uid,
        true
      );
      menusCount += 1;
    }

    if (replaceExisting) {
      for (const existing of existingMenus) {
        if (!importedMenuIds.has(existing.id)) {
          await deleteMenuItem(existing.id);
        }
      }
    }
  }

  if (Array.isArray(payload.pages)) {
    const importedPageIds = new Set<string>();
    const existingBySlug = new Map(existingPages.map((p) => [p.slug, p]));

    for (const raw of payload.pages) {
      if (!raw || typeof raw !== 'object' || !raw.title) continue;
      const slug = sanitizeSlug(String(raw.slug || raw.title), true);
      const matchedExisting = existingBySlug.get(slug);
      const id = matchedExisting?.id || sanitizeId(String(raw.id || slug));
      importedPageIds.add(id);

      await saveCmsPage(
        {
          id,
          slug,
          title: String(raw.title),
          seoDescription: typeof raw.seoDescription === 'string' ? raw.seoDescription : '',
          status: raw.status === 'draft' ? 'draft' : 'published',
          showInSitemap: raw.showInSitemap !== false,
          blocks: Array.isArray(raw.blocks) ? raw.blocks : [],
        },
        uid,
        true
      );
      pagesCount += 1;
    }

    if (replaceExisting) {
      for (const existing of existingPages) {
        if (!importedPageIds.has(existing.id)) {
          await deleteCmsPage(existing.id);
        }
      }
    }
  }

  return { settingsUpdated, menusCount, pagesCount };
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
