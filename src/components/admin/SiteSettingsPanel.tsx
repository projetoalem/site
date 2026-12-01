import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Eye, RotateCcw, Save, X } from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../../data/defaultAlemDoRecreio';
import { saveSiteSettings } from '../../services/cmsService';
import { SiteSettings } from '../../types/cms';
import { useModalA11y } from '../../utils/useModalA11y';
import { SiteLoadingScreen } from '../SiteLoadingScreen';
import { ImageUploadField } from './ImageUploadField';

interface SiteSettingsPanelProps {
  settings: SiteSettings;
  uid: string;
  onDirtyChange?: (dirty: boolean) => void;
}

export const SiteSettingsPanel: React.FC<SiteSettingsPanelProps> = ({
  settings,
  uid,
  onDirtyChange,
}) => {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [baselineJson, setBaselineJson] = useState<string>(() => JSON.stringify(settings));
  const [transparencyInput, setTransparencyInput] = useState<string>(
    String(settings.siteBackgroundTransparency ?? 16)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loaderPreviewMode, setLoaderPreviewMode] = useState<'palette' | 'neutral' | null>(null);

  useEffect(() => {
    setForm(settings);
    setBaselineJson(JSON.stringify(settings));
    setTransparencyInput(String(settings.siteBackgroundTransparency ?? 16));
  }, [settings]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== baselineJson,
    [form, baselineJson]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useModalA11y(Boolean(loaderPreviewMode), () => setLoaderPreviewMode(null));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      await saveSiteSettings(form, uid);
      setBaselineJson(JSON.stringify(form));
      setSavedNotice(true);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Não foi possível salvar as configurações.'
      );
    } finally {
      setSaving(false);
    }
  };

  const resetBrandColors = () => {
    setForm((prev) => ({
      ...prev,
      primaryColor: DEFAULT_SITE_SETTINGS.primaryColor,
      secondaryColor: DEFAULT_SITE_SETTINGS.secondaryColor,
      accentColor: DEFAULT_SITE_SETTINGS.accentColor,
      tealColor: DEFAULT_SITE_SETTINGS.tealColor,
      creamColor: DEFAULT_SITE_SETTINGS.creamColor,
      headerColor: DEFAULT_SITE_SETTINGS.headerColor,
      footerColor: DEFAULT_SITE_SETTINGS.footerColor,
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            Identidade Visual & Configuração White-Label
          </h2>
          <p className="text-xs text-stone-500">
            Personalize marca, cores, logotipos e contatos. Essa camada permite reaproveitar o CMS em qualquer projeto.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar Identidade'}
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Configurações de identidade atualizadas no site público.</span>
        </div>
      )}

      {saveError && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-stone-900 border-b border-stone-100 pb-2">
          1. Identificação do Projeto
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Nome do Site</label>
            <input
              type="text"
              required
              maxLength={80}
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Slogan / Tagline
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Subtítulo Institucional
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Texto do Rodapé
            </label>
            <input
              type="text"
              maxLength={240}
              value={form.footerText}
              onChange={(e) => setForm({ ...form, footerText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Descrição Institucional
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
          <h3 className="text-sm font-semibold text-stone-900">2. Paleta de Cores Dinâmica</h3>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setLoaderPreviewMode('palette')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-lg transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Pré-visualizar carregamento
            </button>
            <button
              type="button"
              onClick={resetBrandColors}
              className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Paleta Padrão
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { key: 'primaryColor' as const, label: 'Primária' },
            { key: 'secondaryColor' as const, label: 'Secundária' },
            { key: 'accentColor' as const, label: 'Acento' },
            { key: 'tealColor' as const, label: 'Apoio' },
            { key: 'creamColor' as const, label: 'Superfície' },
            { key: 'headerColor' as const, label: 'Cor do Cabeçalho' },
            { key: 'footerColor' as const, label: 'Cor do Rodapé' },
          ].map(({ key, label }) => (
            <div key={key} className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">{label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(form[key]) ? form[key] : '#4A1D51'}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-10 h-9 rounded border border-stone-300 cursor-pointer"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
        <h3 className="text-sm font-semibold text-stone-900 border-b border-stone-100 pb-2">
          3. Logotipos, Favicon, Fundo Padrão & Contatos
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <ImageUploadField
            label="Logo Cabeçalho (Horizontal)"
            value={form.logoHeaderUrl}
            onChange={(url) => setForm({ ...form, logoHeaderUrl: url })}
          />
          <ImageUploadField
            label="Logo Secundário / Selo"
            value={form.logoFooterUrl}
            onChange={(url) => setForm({ ...form, logoFooterUrl: url })}
          />
          <ImageUploadField
            label="Logo Vertical (Rodapé / Texto)"
            value={form.logoVerticalUrl}
            onChange={(url) => setForm({ ...form, logoVerticalUrl: url })}
          />
          <ImageUploadField
            label="Favicon (Ícone da Aba)"
            value={form.faviconUrl || ''}
            onChange={(url) => setForm({ ...form, faviconUrl: url })}
            placeholder="/assets/... ou envie um PNG"
          />
        </div>

        <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-700">
              Imagem de Fundo Padrão do Site (Opcional)
            </span>
            {form.siteBackgroundUrl && (
              <button
                type="button"
                onClick={() => setForm({ ...form, siteBackgroundUrl: '' })}
                className="text-[11px] font-medium text-rose-700 hover:underline"
              >
                Remover imagem de fundo
              </button>
            )}
          </div>
          <ImageUploadField
            label=""
            value={form.siteBackgroundUrl || ''}
            onChange={(url) => setForm({ ...form, siteBackgroundUrl: url })}
            placeholder="https://... ou envie uma textura / foto de fundo"
          />
          <p className="text-[11px] text-stone-500">
            Aparece atrás de todo o site quando configurada. Blocos com &ldquo;Imagem do Site&rdquo; exibem o fundo diretamente; blocos com cor sólida aplicam uma película translúcida de acordo com o percentual abaixo.
          </p>

          <div className="pt-2 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <label
                htmlFor="site-bg-transparency"
                className="block text-xs font-semibold text-stone-700"
              >
                Definir Percentual de transparência (%)
              </label>
              <p className="text-[11px] text-stone-500">
                0% = cores totalmente sólidas · 15% a 30% = transparência suave · 100% = totalmente transparente
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                id="site-bg-transparency"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={transparencyInput}
                onKeyDown={(e) => {
                  if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  if (digits === '') {
                    setTransparencyInput('');
                    setForm({ ...form, siteBackgroundTransparency: 0 });
                    return;
                  }
                  const clamped = Math.min(100, Math.max(0, parseInt(digits, 10)));
                  setTransparencyInput(String(clamped));
                  setForm({ ...form, siteBackgroundTransparency: clamped });
                }}
                onBlur={() => {
                  const normalized = Math.min(
                    100,
                    Math.max(0, Math.round(Number(form.siteBackgroundTransparency ?? 16)))
                  );
                  setTransparencyInput(String(normalized));
                  if (normalized !== form.siteBackgroundTransparency) {
                    setForm({ ...form, siteBackgroundTransparency: normalized });
                  }
                }}
                className="w-24 px-3 py-1.5 text-sm font-mono-tabular text-center border border-stone-300 rounded-lg bg-white"
              />
              <span className="text-xs font-semibold text-stone-600">%</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              E-mail de Contato
            </label>
            <input
              type="email"
              maxLength={120}
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Telefone</label>
            <input
              type="text"
              maxLength={40}
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Local / Território
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.locationText}
              onChange={(e) => setForm({ ...form, locationText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {loaderPreviewMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100]"
            onClick={() => setLoaderPreviewMode(null)}
          >
            <div
              className="fixed top-4 left-1/2 -translate-x-1/2 z-[101] flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-white/95 backdrop-blur-xs border border-stone-900/15 shadow-lg text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-semibold text-stone-800 px-1">
                Prévia do Carregamento:
              </span>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode('palette')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  loaderPreviewMode === 'palette'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Paleta Atual
              </button>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode('neutral')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  loaderPreviewMode === 'neutral'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                1º Acesso (Neutro)
              </button>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 text-stone-700 hover:bg-stone-100 font-medium"
              >
                <X className="w-3.5 h-3.5" />
                Fechar
              </button>
            </div>
            <SiteLoadingScreen
              forceMotion
              palette={
                loaderPreviewMode === 'palette'
                  ? {
                      primaryColor: form.primaryColor,
                      secondaryColor: form.secondaryColor,
                      accentColor: form.accentColor,
                      tealColor: form.tealColor,
                      creamColor: form.creamColor,
                    }
                  : null
              }
            />
          </div>,
          document.body
        )}
    </form>
  );
};
