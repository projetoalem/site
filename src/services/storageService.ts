import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';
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
  const safeBaseName = file.name
    .replace(/\.[^/.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 40) || 'imagem';

  const objectPath = `cms-images/${Date.now()}-${safeBaseName}.${ext}`;

  if (isSupabaseConfigured && supabase) {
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

  const storageRef = ref(storage, objectPath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob, { contentType: mime });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
          reject(
            new Error(
              'Permissão negada no Firebase Storage. Ative o Storage no Console do Firebase e publique as regras de storage.rules.'
            )
          );
        } else {
          reject(
            new Error(
              'Falha ao enviar imagem para o Firebase Storage. Verifique se o serviço Storage está ativado no projeto.'
            )
          );
        }
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch {
          reject(new Error('Imagem enviada, mas não foi possível gerar a URL pública.'));
        }
      }
    );
  });
}
