import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteStorageImage,
  listStorageImages,
  StorageImageItem,
  uploadImageToStorage,
} from '../../services/storageService';
import { useModalA11y } from '../../utils/useModalA11y';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaLibraryGridProps {
  onSelectUrl?: (url: string) => void;
  selectedUrl?: string;
}

const MediaLibraryGrid: React.FC<MediaLibraryGridProps> = ({ onSelectUrl, selectedUrl }) => {
  const [items, setItems] = useState<StorageImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [confirmDeletePath, setConfirmDeletePath] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadImages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listStorageImages();
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as imagens.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadImages();
  }, [loadImages]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadProgress(0);
    setError(null);
    setNotice(null);
    try {
      const url = await uploadImageToStorage(file, setUploadProgress);
      setNotice('Imagem enviada para a biblioteca com sucesso.');
      await loadImages();
      if (onSelectUrl) {
        onSelectUrl(url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar imagem.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDelete = async (item: StorageImageItem) => {
    setDeletingPath(item.path);
    setError(null);
    setNotice(null);
    try {
      await deleteStorageImage(item.path);
      setItems((prev) => prev.filter((x) => x.path !== item.path));
      setConfirmDeletePath(null);
      setNotice(`Imagem "${item.name}" excluída do armazenamento.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir a imagem.');
    } finally {
      setDeletingPath(null);
    }
  };

  const handleCopy = async (item: StorageImageItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedPath(item.path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-stone-500">
          {items.length} {items.length === 1 ? 'arquivo encontrado' : 'arquivos encontrados'} no bucket{' '}
          <code className="font-mono">cms-images</code>.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadImages()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2E8B8E] hover:opacity-90 rounded-lg disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="tabular-nums">{uploadProgress}%</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Enviar Nova Imagem</span>
              </>
            )}
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-xs text-stone-500">
          Carregando imagens da biblioteca...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-2">
          <ImageIcon className="w-8 h-8 text-stone-300 mx-auto" />
          <p className="text-sm text-stone-600">
            Nenhuma imagem enviada para a biblioteca ainda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => {
            const isSelected = Boolean(selectedUrl && selectedUrl.trim() === item.url);
            const sizeLabel = formatBytes(item.sizeBytes);
            return (
              <div
                key={item.path}
                className={`bg-white border rounded-xl overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-[#4A1D51] ring-2 ring-[#4A1D51]/25' : 'border-stone-200'
                }`}
              >
                <div className="aspect-[4/3] bg-stone-100 overflow-hidden flex items-center justify-center relative">
                  <img
                    src={item.url}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1.5"
                  />
                </div>
                <div className="p-3 space-y-2 border-t border-stone-100">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-stone-800 truncate" title={item.name}>
                      {item.name}
                    </p>
                    {sizeLabel && (
                      <p className="text-[11px] text-stone-400 tabular-nums">{sizeLabel}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                    {onSelectUrl ? (
                      <button
                        type="button"
                        onClick={() => onSelectUrl(item.url)}
                        className="flex-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg"
                      >
                        {isSelected ? 'Selecionada' : 'Usar imagem'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleCopy(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50"
                      >
                        {copiedPath === item.path ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar URL</span>
                          </>
                        )}
                      </button>
                    )}

                    {confirmDeletePath === item.path ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingPath === item.path}
                          onClick={() => void handleDelete(item)}
                          className="px-2 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded disabled:opacity-50"
                        >
                          {deletingPath === item.path ? '...' : 'Excluir'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePath(null)}
                          className="px-2 py-1 text-[11px] text-stone-600 border border-stone-200 rounded"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePath(item.path)}
                        className="p-1.5 text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
                        aria-label={`Excluir ${item.name}`}
                        title="Excluir arquivo do bucket"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const MediaLibraryPanel: React.FC = () => {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-stone-900">Biblioteca de Mídia</h2>
        <p className="text-xs text-stone-500">
          Gerencie as imagens enviadas para o armazenamento do projeto, copie URLs para reutilizar ou remova arquivos que não estão mais em uso.
        </p>
      </div>
      <MediaLibraryGrid />
    </div>
  );
};

interface MediaLibraryModalProps {
  open: boolean;
  selectedUrl?: string;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export const MediaLibraryModal: React.FC<MediaLibraryModalProps> = ({
  open,
  selectedUrl,
  onSelect,
  onClose,
}) => {
  useModalA11y(open, onClose);

  if (!open) return null;

  const modal = (
    <div
      className="fixed inset-0 z-[105] bg-stone-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-library-modal-title"
    >
      <div
        className="bg-white border border-stone-200 rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h3 id="media-library-modal-title" className="text-base font-semibold text-stone-900">
              Selecionar Imagem da Biblioteca
            </h3>
            <p className="text-xs text-stone-500">
              Escolha uma imagem já enviada ou suba um novo arquivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50"
            aria-label="Fechar biblioteca de mídia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-[#FAF8F5]">
          <MediaLibraryGrid
            selectedUrl={selectedUrl}
            onSelectUrl={(url) => {
              onSelect(url);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
