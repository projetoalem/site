import React, { useRef } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link2,
  Underline,
} from 'lucide-react';
import { TextAlignKey } from '../../types/cms';

interface RichTextEditorFieldProps {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  textAlign?: TextAlignKey;
  onTextAlignChange?: (align: TextAlignKey) => void;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  className?: string;
  showLegend?: boolean;
}

const ALIGN_OPTIONS: Array<{
  key: TextAlignKey;
  title: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { key: 'left', title: 'Alinhar à esquerda', Icon: AlignLeft },
  { key: 'center', title: 'Centralizado', Icon: AlignCenter },
  { key: 'right', title: 'Alinhar à direita', Icon: AlignRight },
  { key: 'justify', title: 'Justificado', Icon: AlignJustify },
];

const ALIGN_TEXTAREA_CLASS: Record<TextAlignKey, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
  justify: 'text-justify',
};

export const RichTextEditorField: React.FC<RichTextEditorFieldProps> = ({
  label,
  value,
  onChange,
  textAlign = 'left',
  onTextAlignChange,
  rows = 3,
  maxLength = 4000,
  placeholder,
  className = 'w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg',
  showLegend = true,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const applyWrap = (prefix: string, suffix: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${prefix}${fallbackText}${suffix}`.slice(0, maxLength));
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end);
    const inner = selected || fallbackText;
    const nextValue = `${value.slice(0, start)}${prefix}${inner}${suffix}${value.slice(end)}`;

    if (nextValue.length > maxLength) return;

    onChange(nextValue);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      const selectStart = start + prefix.length;
      const selectEnd = selectStart + inner.length;
      textareaRef.current.setSelectionRange(selectStart, selectEnd);
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label ? (
          <label className="block text-xs font-medium text-stone-600">{label}</label>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {onTextAlignChange && (
            <div
              className="inline-flex items-center gap-0.5 bg-stone-100 border border-stone-200 rounded-md p-0.5"
              role="group"
              aria-label="Alinhamento do texto"
            >
              {ALIGN_OPTIONS.map(({ key, title, Icon }) => {
                const active = textAlign === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onTextAlignChange(key)}
                    title={title}
                    aria-label={title}
                    aria-pressed={active}
                    className={`p-1 rounded transition-colors ${
                      active
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:bg-white/70 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          )}

          <div
            className="inline-flex items-center gap-1 bg-stone-100 border border-stone-200 rounded-md p-0.5"
            role="toolbar"
            aria-label="Formatação de texto"
          >
            <button
              type="button"
              onClick={() => applyWrap('**', '**', 'negrito')}
              title="Negrito (**texto**)"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <Bold className="w-3 h-3" />
              <span>Negrito</span>
            </button>
            <button
              type="button"
              onClick={() => applyWrap('*', '*', 'itálico')}
              title="Itálico (*texto*)"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <Italic className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => applyWrap('<u>', '</u>', 'sublinhado')}
              title="Sublinhado (<u>texto</u>)"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <Underline className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => applyWrap('<a href="https://">', '</a>', 'texto do link')}
              title="Inserir link (<a href=&quot;https://...&quot;>texto</a>)"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <Link2 className="w-3 h-3" />
              <span>Link</span>
            </button>
          </div>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        rows={rows}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${className} ${ALIGN_TEXTAREA_CLASS[textAlign]}`}
      />

      {showLegend && (
        <p className="text-[11px] text-stone-500 leading-relaxed">
          Formatação disponível:{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">**negrito**</code> ou{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">&lt;b&gt;...&lt;/b&gt;</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">*itálico*</code> ou{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">&lt;i&gt;...&lt;/i&gt;</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">&lt;u&gt;sublinhado&lt;/u&gt;</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">
            &lt;a href=&quot;https://...&quot;&gt;link&lt;/a&gt;
          </code>
        </p>
      )}
    </div>
  );
};
