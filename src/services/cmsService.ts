import { DEFAULT_SITE_SETTINGS } from '../data/defaultAlemDoRecreio';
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
  SiteSettings,
} from '../types/cms';

function assertSupabaseReady(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Banco Supabase não configurado. Adicione VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.'
    );
  }
}

// --- Public Listeners ---

export function subscribePublicSettings(
  onData: (settings: SiteSettings, existsInDb: boolean) => void
): () => void {
  if (!isSupabaseConfigured) {
    onData(DEFAULT_SITE_SETTINGS, false);
    return () => {};
  }
  return subscribePublicSettingsSupabase(onData);
}

export function subscribePublicMenus(
  onData: (menus: MenuItem[], hasDbRecords: boolean) => void
): () => void {
  if (!isSupabaseConfigured) {
    onData([], false);
    return () => {};
  }
  return subscribePublicMenusSupabase(onData);
}

export function subscribePublicPages(
  onData: (pages: CmsPage[], hasDbRecords: boolean) => void
): () => void {
  if (!isSupabaseConfigured) {
    onData([], false);
    return () => {};
  }
  return subscribePublicPagesSupabase(onData);
}

// --- Admin Listeners ---

export function subscribeAdminMenus(onData: (menus: MenuItem[]) => void): () => void {
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminMenusSupabase(onData);
}

export function subscribeAdminPages(onData: (pages: CmsPage[]) => void): () => void {
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminPagesSupabase(onData);
}

export function subscribeContactMessages(onData: (items: ContactMessage[]) => void): () => void {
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
  if (!isSupabaseConfigured) {
    onData([]);
    return () => {};
  }
  return subscribeAdminsSupabase(onData, onError);
}

export async function checkIsRegisteredAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  return checkIsRegisteredAdminSupabase(uid, email);
}

// --- Write Operations ---

export async function saveSiteSettings(
  settings: Omit<SiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  uid: string
): Promise<void> {
  assertSupabaseReady();
  return saveSiteSettingsSupabase(settings, uid);
}

export async function saveMenuItem(
  item: Omit<MenuItem, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  assertSupabaseReady();
  return saveMenuItemSupabase(item, uid, isNew);
}

export async function deleteMenuItem(id: string): Promise<void> {
  assertSupabaseReady();
  return deleteMenuItemSupabase(id);
}

export async function saveCmsPage(
  page: Omit<CmsPage, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  assertSupabaseReady();
  return saveCmsPageSupabase(page, uid, isNew);
}

export async function deleteCmsPage(id: string): Promise<void> {
  assertSupabaseReady();
  return deleteCmsPageSupabase(id);
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  assertSupabaseReady();
  return submitContactMessageSupabase(input);
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  assertSupabaseReady();
  return updateContactMessageStatusSupabase(id, status);
}

export async function deleteContactMessage(id: string): Promise<void> {
  assertSupabaseReady();
  return deleteContactMessageSupabase(id);
}

export async function addAdminUser(
  input: { uid: string; email: string; name: string; role: 'admin' | 'editor' },
  currentUid: string
): Promise<void> {
  assertSupabaseReady();
  return addAdminUserSupabase(input, currentUid);
}

export async function removeAdminUser(uid: string): Promise<void> {
  assertSupabaseReady();
  return removeAdminUserSupabase(uid);
}

export async function seedAlemDoRecreioDefaults(uid: string, overwriteExisting = false): Promise<number> {
  assertSupabaseReady();
  return seedAlemDoRecreioDefaultsSupabase(uid, overwriteExisting);
}
