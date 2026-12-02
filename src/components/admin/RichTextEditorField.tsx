import React, { useRef } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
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

  const transformSelectedLines = (transform: (lines: string[]) => string[]) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;

    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const rawLineEnd = value.indexOf('\n', end);
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;

    const selectedBlock = value.slice(lineStart, lineEnd);
    const nextLines = transform(selectedBlock.split('\n')).join('\n');
    const nextValue = `${value.slice(0, lineStart)}${nextLines}${value.slice(lineEnd)}`;

    if (nextValue.length > maxLength) return;
    onChange(nextValue);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(lineStart, lineStart + nextLines.length);
    });
  };

  const handleToggleBullets = () => {
    transformSelectedLines((lines) => {
      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      const allAreBullets =
        nonEmpty.length > 0 && nonEmpty.every((l) => /^[ ]*[-*•]\s+/.test(l));

      if (allAreBullets) {
        return lines.map((l) => l.replace(/^([ ]*)[-*•]\s+/, '$1'));
      }

      return lines.map((l) => {
        if (!l.trim()) {
          return lines.length === 1 ? '- Item da lista' : l;
        }
        if (/^[ ]*[-*•]\s+/.test(l)) return l;
        const quoteMatch = l.match(/^(>{1,3})\s*(.*)$/);
        if (quoteMatch) {
          const spaces = '  '.repeat(Math.min(2, quoteMatch[1].length));
          return `${spaces}- ${quoteMatch[2]}`;
        }
        return `- ${l.trimStart()}`;
      });
    });
  };

  const handleIncreaseIndent = () => {
    transformSelectedLines((lines) =>
      lines.map((l) => {
        const bulletMatch = l.match(/^([ ]*)([-*•]\s+.*)$/);
        if (bulletMatch) {
          const nextSpaces = ' '.repeat(Math.min(4, bulletMatch[1].length + 2));
          return `${nextSpaces}${bulletMatch[2]}`;
        }
        const quoteMatch = l.match(/^(>{1,3})\s*(.*)$/);
        if (quoteMatch) {
          if (quoteMatch[1].length >= 3) return l;
          return `${quoteMatch[1]}> ${quoteMatch[2]}`;
        }
        if (!l.trim() && lines.length > 1) return l;
        return `> ${l}`;
      })
    );
  };

  const handleDecreaseIndent = () => {
    transformSelectedLines((lines) =>
      lines.map((l) => {
        const bulletMatch = l.match(/^([ ]{2,})([-*•]\s+.*)$/);
        if (bulletMatch) {
          return `${bulletMatch[1].slice(2)}${bulletMatch[2]}`;
        }
        const quoteMatch = l.match(/^(>{1,3})\s?(.*)$/);
        if (quoteMatch) {
          const nextLevel = quoteMatch[1].slice(1);
          return nextLevel ? `${nextLevel} ${quoteMatch[2]}` : quoteMatch[2];
        }
        return l;
      })
    );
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
            className="inline-flex items-center gap-0.5 bg-stone-100 border border-stone-200 rounded-md p-0.5"
            role="group"
            aria-label="Lista e recuo"
          >
            <button
              type="button"
              onClick={handleToggleBullets}
              title="Lista com marcadores (- item)"
              aria-label="Lista com marcadores"
              className="inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDecreaseIndent}
              title="Recuar texto / diminuir nível"
              aria-label="Recuar texto"
              className="p-1 text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <IndentDecrease className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleIncreaseIndent}
              title="Avançar texto / aumentar recuo"
              aria-label="Avançar texto"
              className="p-1 text-stone-700 hover:bg-white hover:text-stone-900 rounded"
            >
              <IndentIncrease className="w-3.5 h-3.5" />
            </button>
          </div>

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
          Atalhos:{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">**negrito**</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">*itálico*</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">&lt;u&gt;sublinhado&lt;/u&gt;</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">- marcador</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">&gt; recuo</code> ·{' '}
          <code className="font-mono bg-stone-100 px-1 rounded">
            &lt;a href=&quot;https://...&quot;&gt;link&lt;/a&gt;
          </code>
        </p>
      )}
    </div>
  );
};
