import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, FolderOpen, ImageIcon, Loader2, Upload } from 'lucide-react';
import { uploadImageToStorage } from '../../services/storageService';
import { MediaLibraryModal } from './MediaLibraryPanel';

interface ImageUploadFieldProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  label = 'Imagem (URL ou Upload)',
  value,
  onChange,
  placeholder = 'https://... ou envie uma imagem',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
  }, [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    setProgress(0);
    try {
      const downloadUrl = await uploadImageToStorage(file, setProgress);
      onChange(downloadUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar imagem.');
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-semibold text-stone-700">{label}</label>}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          maxLength={500}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs border border-stone-300 rounded-lg bg-white"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => setLibraryOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 rounded-lg whitespace-nowrap shrink-0"
          title="Escolher imagem já enviada"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Biblioteca</span>
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2E8B8E] hover:opacity-90 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="tabular-nums">{progress}%</span>
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5" />
              <span>Enviar Foto</span>
            </>
          )}
        </button>
      </div>

      {value && (
        <div className="flex items-center gap-2 pt-1">
          <div className="w-10 h-10 rounded border border-stone-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
            {previewFailed ? (
              <ImageIcon className="w-4 h-4 text-stone-300" />
            ) : (
              <img
                src={value}
                alt="Prévia"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-0.5"
                onError={() => setPreviewFailed(true)}
              />
            )}
          </div>
          <span className="text-[11px] text-stone-500 truncate">{value}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-1.5 p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <MediaLibraryModal
        open={libraryOpen}
        selectedUrl={value}
        onSelect={onChange}
        onClose={() => setLibraryOpen(false)}
      />
    </div>
  );
};
