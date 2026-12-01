import { isSupabaseConfigured, supabase } from '../supabase';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_DIMENSION = 1600;

async function compressImageIfNeeded(file: File): Promise<{ blob: Blob; ext: string; mime: string }> {
  if (file.type === 'image/gif') {
    return { blob: file, ext: 'gif', mime: 'image/gif' };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      const needsResize = width > MAX_DIMENSION || height > MAX_DIMENSION;

      if (!needsResize && (file.type === 'image/png' || file.type === 'image/webp') && file.size <= 1.5 * 1024 * 1024) {
        resolve({
          blob: file,
          ext: file.type === 'image/png' ? 'png' : 'webp',
          mime: file.type,
        });
        return;
      }

      if (needsResize) {
        const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) {
        resolve({ blob: file, ext: file.name.split('.').pop() || 'jpg', mime: file.type });
        return;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
      const outputExt = outputMime === 'image/png' ? 'png' : 'webp';

      canvas.toBlob(
        (result) => {
          if (result) {
            resolve({ blob: result, ext: outputExt, mime: outputMime });
          } else {
            resolve({ blob: file, ext: file.name.split('.').pop() || 'jpg', mime: file.type });
          }
        },
        outputMime,
        0.86
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível ler a imagem selecionada.'));
    };

    img.src = objectUrl;
  });
}

export interface StorageImageItem {
  name: string;
  path: string;
  url: string;
  createdAt: string;
  sizeBytes: number;
}

const devStorageItems: StorageImageItem[] = [];

export async function uploadImageToStorage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Formato não suportado. Envie imagens JPG, PNG, WebP ou GIF.');
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('A imagem excede o limite de 10 MB.');
  }

  const { blob, ext, mime } = await compressImageIfNeeded(file);

  const safeBaseName =
    file.name
      .replace(/\.[^/.]+$/, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 40) || 'imagem';

  const objectPath = `cms-images/${Date.now()}-${safeBaseName}.${ext}`;

  if (import.meta.env.DEV && !isSupabaseConfigured) {
    if (onProgress) onProgress(100);
    const localUrl = URL.createObjectURL(blob);
    devStorageItems.unshift({
      name: `${safeBaseName}.${ext}`,
      path: objectPath,
      url: localUrl,
      createdAt: new Date().toISOString(),
      sizeBytes: blob.size,
    });
    return localUrl;
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase não configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para enviar imagens.'
    );
  }

  if (onProgress) onProgress(30);
  const { error: uploadError } = await supabase.storage
    .from('cms-images')
    .upload(objectPath, blob, {
      contentType: mime,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Falha ao enviar imagem para o Supabase Storage (${uploadError.message}). Verifique se o bucket "cms-images" foi criado pelo schema.sql.`
    );
  }

  if (onProgress) onProgress(100);
  const { data } = supabase.storage.from('cms-images').getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Imagem enviada, mas não foi possível obter a URL pública.');
  }
  return data.publicUrl;
}

export async function listStorageImages(): Promise<StorageImageItem[]> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    return [...devStorageItems];
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase não configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para listar imagens.'
    );
  }

  const results: StorageImageItem[] = [];
  const folders = ['cms-images', ''];

  for (const folder of folders) {
    const { data, error } = await supabase.storage.from('cms-images').list(folder, {
      limit: 100,
      sortBy: { column: 'created_at', order: 'desc' },
    });

    if (error) {
      if (folder === '') continue;
      throw new Error(`Não foi possível listar imagens do Storage (${error.message}).`);
    }

    for (const entry of data || []) {
      if (!entry.name || entry.id === null) continue;
      if (entry.name === '.emptyFolderPlaceholder') continue;
      const fullPath = folder ? `${folder}/${entry.name}` : entry.name;
      const { data: pub } = supabase.storage.from('cms-images').getPublicUrl(fullPath);
      if (!pub?.publicUrl) continue;

      const sizeMeta =
        entry.metadata && typeof entry.metadata.size === 'number' ? entry.metadata.size : 0;

      results.push({
        name: entry.name,
        path: fullPath,
        url: pub.publicUrl,
        createdAt: entry.created_at || entry.updated_at || '',
        sizeBytes: sizeMeta,
      });
    }
  }

  return results.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function deleteStorageImage(path: string): Promise<void> {
  if (import.meta.env.DEV && !isSupabaseConfigured) {
    const idx = devStorageItems.findIndex((item) => item.path === path);
    if (idx !== -1) {
      URL.revokeObjectURL(devStorageItems[idx].url);
      devStorageItems.splice(idx, 1);
    }
    return;
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase não configurado.');
  }

  const { error } = await supabase.storage.from('cms-images').remove([path]);
  if (error) {
    throw new Error(`Não foi possível excluir a imagem (${error.message}).`);
  }
}

