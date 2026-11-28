import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_MENUS,
  DEFAULT_PAGES,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaultAlemDoRecreio';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  BlockBackgroundKey,
  BLUEPRINT_LIMITS,
  CmsPage,
  ContactMessage,
  ContactMessageStatus,
  MenuItem,
  PageBlock,
  sanitizeId,
  sanitizeSlug,
  SiteSettings,
} from '../types/cms';

const VALID_BACKGROUNDS: ReadonlySet<BlockBackgroundKey> = new Set([
  'white',
  'neutral',
  'cream',
  'purple',
  'magenta',
  'orange',
  'teal',
]);

function clampString(val: string | undefined | null, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, max);
}

function normalizeColor(val: string | undefined, fallback: string): string {
  const s = (val || '').trim();
  return BLUEPRINT_LIMITS.hexColorPattern.test(s) ? s : fallback;
}

function sanitizeBlocks(blocks: PageBlock[]): PageBlock[] {
  return (blocks || []).slice(0, BLUEPRINT_LIMITS.blocksMax).map((block, index) => ({
    id: clampString(block.id || `block-${index + 1}`, 64, `block-${index + 1}`),
    type: block.type,
    heading: clampString(block.heading, 160),
    subheading: clampString(block.subheading, 160),
    body: clampString(block.body, 12000),
    ...(block.background && VALID_BACKGROUNDS.has(block.background)
      ? { background: block.background }
      : {}),
    accent: block.accent || 'purple',
    ctaLabel: clampString(block.ctaLabel, 60),
    ctaUrl: clampString(block.ctaUrl, 200),
    imageUrl: clampString(block.imageUrl, BLUEPRINT_LIMITS.urlMax),
    videoUrl: clampString(block.videoUrl, 300),
    columns: block.columns === 2 || block.columns === 4 ? block.columns : 3,
    imageFit: block.imageFit === 'contain' ? 'contain' : 'cover',
    items: (block.items || []).slice(0, 18).map((item) => ({
      title: clampString(item.title, 120),
      description: clampString(item.description, 400),
      meta: clampString(item.meta, 80),
      imageUrl: clampString(item.imageUrl, 500),
      fullText: clampString(item.fullText, 4000),
      linkUrl: clampString(item.linkUrl, 300),
    })),
  }));
}

// --- Public Listeners (Strictly filtered to match Security Rules) ---

export function subscribePublicSettings(
  onData: (settings: SiteSettings, existsInDb: boolean) => void
): () => void {
  if (isSupabaseConfigured) {
    return subscribePublicSettingsSupabase(onData);
  }
  const path = 'site_settings/global';
  return onSnapshot(
    doc(db, 'site_settings', 'global'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Omit<SiteSettings, 'id'>;
        onData(
          {
            ...DEFAULT_SITE_SETTINGS,
            ...data,
            faviconUrl: data.faviconUrl ?? DEFAULT_SITE_SETTINGS.faviconUrl,
            id: snap.id,
          },
          true
        );
      } else {
        onData(DEFAULT_SITE_SETTINGS, false);
      }
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribePublicMenus(
  onData: (menus: MenuItem[], hasDbRecords: boolean) => void
): () => void {
  if (isSupabaseConfigured) {
    return subscribePublicMenusSupabase(onData);
  }
  const path = 'menus';
  const q = query(collection(db, 'menus'), where('visible', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], false);
      } else {
        const items = snapshot.docs
          .map((d) => ({ ...(d.data() as Omit<MenuItem, 'id'>), id: d.id }))
          .sort((a, b) => a.order - b.order);
        onData(items, true);
      }
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePublicPages(
  onData: (pages: CmsPage[], hasDbRecords: boolean) => void
): () => void {
  if (isSupabaseConfigured) {
    return subscribePublicPagesSupabase(onData);
  }
  const path = 'pages';
  const q = query(collection(db, 'pages'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], false);
      } else {
        const pages = snapshot.docs.map((d) => ({ ...(d.data() as Omit<CmsPage, 'id'>), id: d.id }));
        onData(pages, true);
      }
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// --- Admin Listeners (Full access including drafts & hidden items) ---

export function subscribeAdminMenus(onData: (menus: MenuItem[]) => void): () => void {
  if (isSupabaseConfigured) {
    return subscribeAdminMenusSupabase(onData);
  }
  const path = 'menus';
  return onSnapshot(
    collection(db, 'menus'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ ...(d.data() as Omit<MenuItem, 'id'>), id: d.id }))
        .sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAdminPages(onData: (pages: CmsPage[]) => void): () => void {
  if (isSupabaseConfigured) {
    return subscribeAdminPagesSupabase(onData);
  }
  const path = 'pages';
  return onSnapshot(
    collection(db, 'pages'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ ...(d.data() as Omit<CmsPage, 'id'>), id: d.id }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeContactMessages(onData: (items: ContactMessage[]) => void): () => void {
  if (isSupabaseConfigured) {
    return subscribeContactMessagesSupabase(onData);
  }
  const path = 'contact_messages';
  return onSnapshot(
    collection(db, 'contact_messages'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<ContactMessage, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAdmins(onData: (items: AdminUser[]) => void): () => void {
  if (isSupabaseConfigured) {
    return subscribeAdminsSupabase(onData);
  }
  const path = 'admins';
  return onSnapshot(
    collection(db, 'admins'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<AdminUser, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function checkIsRegisteredAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (isSupabaseConfigured) {
    return checkIsRegisteredAdminSupabase(uid, email);
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// --- Write Operations ---

export async function saveSiteSettings(
  settings: Omit<SiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  uid: string
): Promise<void> {
  if (isSupabaseConfigured) {
    return saveSiteSettingsSupabase(settings, uid);
  }
  const path = 'site_settings/global';
  const ref = doc(db, 'site_settings', 'global');
  const payload = {
    siteName: clampString(settings.siteName, BLUEPRINT_LIMITS.siteNameMax, 'Meu Projeto'),
    tagline: clampString(settings.tagline, BLUEPRINT_LIMITS.taglineMax),
    subtitle: clampString(settings.subtitle, BLUEPRINT_LIMITS.subtitleMax),
    description: clampString(settings.description, BLUEPRINT_LIMITS.descriptionMax),
    logoHeaderUrl: clampString(settings.logoHeaderUrl, BLUEPRINT_LIMITS.urlMax),
    logoFooterUrl: clampString(settings.logoFooterUrl, BLUEPRINT_LIMITS.urlMax),
    logoVerticalUrl: clampString(settings.logoVerticalUrl, BLUEPRINT_LIMITS.urlMax),
    faviconUrl: clampString(settings.faviconUrl, BLUEPRINT_LIMITS.urlMax),
    primaryColor: normalizeColor(settings.primaryColor, '#4A1D51'),
    secondaryColor: normalizeColor(settings.secondaryColor, '#B0366D'),
    accentColor: normalizeColor(settings.accentColor, '#F28C28'),
    tealColor: normalizeColor(settings.tealColor, '#2E8B8E'),
    creamColor: normalizeColor(settings.creamColor, '#F5E7D9'),
    contactEmail: clampString(settings.contactEmail, BLUEPRINT_LIMITS.contactEmailMax),
    contactPhone: clampString(settings.contactPhone, 40),
    locationText: clampString(settings.locationText, 160),
    footerText: clampString(settings.footerText, 240),
    ctaLabel: clampString(settings.ctaLabel, 40, 'Participar'),
    ctaTarget: clampString(settings.ctaTarget, 120, 'contato'),
    updatedAt: serverTimestamp(),
    updatedBy: clampString(uid, BLUEPRINT_LIMITS.idMax),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMenuItem(
  item: Omit<MenuItem, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  if (isSupabaseConfigured) {
    return saveMenuItemSupabase(item, uid, isNew);
  }
  const docId = sanitizeId(item.id || `menu-${item.location}-${item.label}`);
  const path = `menus/${docId}`;
  const ref = doc(db, 'menus', docId);
  const orderNum = Math.max(0, Math.min(999, Math.round(Number(item.order) || 0)));

  const commonFields = {
    label: clampString(item.label, BLUEPRINT_LIMITS.menuLabelMax, 'Link'),
    location: item.location === 'footer' ? 'footer' : 'header',
    linkType: item.linkType === 'external' ? 'external' : 'page',
    target: clampString(item.target, BLUEPRINT_LIMITS.menuTargetMax, 'home'),
    order: orderNum,
    parentId: clampString(item.parentId, BLUEPRINT_LIMITS.idMax),
    visible: Boolean(item.visible),
    openInNewTab: Boolean(item.openInNewTab),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, {
        ...commonFields,
        authorId: clampString(uid, BLUEPRINT_LIMITS.idMax),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonFields);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (isSupabaseConfigured) {
    return deleteMenuItemSupabase(id);
  }
  const path = `menus/${id}`;
  try {
    await deleteDoc(doc(db, 'menus', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCmsPage(
  page: Omit<CmsPage, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  if (isSupabaseConfigured) {
    return saveCmsPageSupabase(page, uid, isNew);
  }
  const cleanSlug = sanitizeSlug(page.slug || page.title, true);
  const docId = sanitizeId(page.id || cleanSlug);
  const path = `pages/${docId}`;
  const ref = doc(db, 'pages', docId);

  const commonFields = {
    slug: cleanSlug,
    title: clampString(page.title, BLUEPRINT_LIMITS.pageTitleMax, 'Nova Página'),
    seoDescription: clampString(page.seoDescription, BLUEPRINT_LIMITS.seoDescriptionMax),
    status: page.status === 'draft' ? 'draft' : 'published',
    showInSitemap: Boolean(page.showInSitemap),
    blocks: sanitizeBlocks(page.blocks),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, {
        ...commonFields,
        authorId: clampString(uid, BLUEPRINT_LIMITS.idMax),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonFields);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCmsPage(id: string): Promise<void> {
  if (isSupabaseConfigured) {
    return deleteCmsPageSupabase(id);
  }
  const path = `pages/${id}`;
  try {
    await deleteDoc(doc(db, 'pages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  if (isSupabaseConfigured) {
    return submitContactMessageSupabase(input);
  }
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `contact_messages/${id}`;
  try {
    await setDoc(doc(db, 'contact_messages', id), {
      name: clampString(input.name, BLUEPRINT_LIMITS.contactNameMax),
      email: clampString(input.email, BLUEPRINT_LIMITS.contactEmailMax),
      subject: clampString(input.subject, BLUEPRINT_LIMITS.contactSubjectMax),
      message: clampString(input.message, BLUEPRINT_LIMITS.contactMessageMax),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  if (isSupabaseConfigured) {
    return updateContactMessageStatusSupabase(id, status);
  }
  const path = `contact_messages/${id}`;
  try {
    await updateDoc(doc(db, 'contact_messages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  if (isSupabaseConfigured) {
    return deleteContactMessageSupabase(id);
  }
  const path = `contact_messages/${id}`;
  try {
    await deleteDoc(doc(db, 'contact_messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addAdminUser(
  input: { uid: string; email: string; name: string; role: 'admin' | 'editor' },
  currentUid: string
): Promise<void> {
  if (isSupabaseConfigured) {
    return addAdminUserSupabase(input, currentUid);
  }
  const cleanUid = sanitizeId(input.uid);
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: clampString(input.email, 120),
      name: clampString(input.name, 100),
      role: input.role,
      addedBy: clampString(currentUid, BLUEPRINT_LIMITS.idMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  if (isSupabaseConfigured) {
    return removeAdminUserSupabase(uid);
  }
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedAlemDoRecreioDefaults(uid: string, overwriteExisting = false): Promise<number> {
  if (isSupabaseConfigured) {
    return seedAlemDoRecreioDefaultsSupabase(uid, overwriteExisting);
  }
  let writtenCount = 0;

  try {
    const [settingsSnap, menusSnap, pagesSnap] = await Promise.all([
      getDoc(doc(db, 'site_settings', 'global')),
      getDocs(collection(db, 'menus')),
      getDocs(collection(db, 'pages')),
    ]);

    const existingMenus = new Set(menusSnap.docs.map((d) => d.id));
    const existingPages = new Set(pagesSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);

    if (!settingsSnap.exists() || overwriteExisting) {
      const { id: _id, ...settingsBody } = DEFAULT_SITE_SETTINGS;
      batch.set(doc(db, 'site_settings', 'global'), {
        ...settingsBody,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      writtenCount += 1;
    }

    for (const menu of DEFAULT_MENUS) {
      const { id, ...body } = menu;
      if (!existingMenus.has(id)) {
        batch.set(doc(db, 'menus', id), {
          ...body,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        writtenCount += 1;
      } else if (overwriteExisting) {
        batch.update(doc(db, 'menus', id), {
          ...body,
          updatedAt: serverTimestamp(),
        });
        writtenCount += 1;
      }
    }

    for (const page of DEFAULT_PAGES) {
      const { id, ...body } = page;
      if (!existingPages.has(id)) {
        batch.set(doc(db, 'pages', id), {
          ...body,
          blocks: sanitizeBlocks(body.blocks),
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        writtenCount += 1;
      } else if (overwriteExisting) {
        batch.update(doc(db, 'pages', id), {
          ...body,
          blocks: sanitizeBlocks(body.blocks),
          updatedAt: serverTimestamp(),
        });
        writtenCount += 1;
      }
    }

    if (writtenCount > 0) {
      await batch.commit();
    }
    return writtenCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_defaults');
  }
}
