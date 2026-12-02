import React from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { ColorOverrideKey } from '../../types/cms';
import { ColorOverrideOption } from '../../utils/themeResolver';

export interface FineTuneColorSlot {
  id: string;
  label: string;
  value: ColorOverrideKey | undefined;
  previewHex: string;
  onChange: (next: ColorOverrideKey) => void;
}

interface ColorFineTuneFieldProps {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  slots: FineTuneColorSlot[];
  options: ColorOverrideOption[];
}

export const ColorFineTuneField: React.FC<ColorFineTuneFieldProps> = ({
  title,
  isOpen,
  onToggle,
  slots,
  options,
}) => {
  const hasCustom = slots.some((slot) => slot.value && slot.value !== 'auto');

  return (
    <div className="pt-1 border-t border-stone-200/80 space-y-3">
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 hover:text-stone-950 transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500" />
        <span>{title}</span>
        <span className="text-[11px] text-stone-500">
          · {hasCustom ? 'Personalizado' : 'Automático'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-500 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            slots.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-3 bg-white border border-stone-200 rounded-lg p-3`}
        >
          {slots.map((slot) => (
            <div key={slot.id}>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                {slot.label}
              </label>
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                  style={{ backgroundColor: slot.previewHex }}
                  aria-hidden="true"
                />
                <select
                  value={slot.value || 'auto'}
                  onChange={(e) => slot.onChange(e.target.value as ColorOverrideKey)}
                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                >
                  {options.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
