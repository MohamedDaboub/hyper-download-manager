import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronUp, ChevronDown } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { Language, SUPPORTED_LANGUAGES } from '../../i18n/types';

interface LanguageDropdownProps {
  direction?: 'up' | 'down';
  compact?: boolean;
  className?: string;
}

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  direction = 'up',
  compact = false,
  className = '',
}) => {
  const { language, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentOption = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectLanguage = (code: Language) => {
    setLanguage(code);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative select-none ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center justify-between gap-2 rounded-xl transition-all cursor-pointer ${
          compact
            ? 'px-2.5 py-1.5 bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white shadow-sm active:scale-95'
            : 'w-full px-3 py-2 bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 text-xs font-medium text-slate-200 shadow-sm hover:border-slate-700 active:scale-[0.98]'
        } ${isOpen ? 'ring-1 ring-cyan-500/40 border-cyan-500/40' : ''}`}
        title={t('topbar.switchLang') || 'Changer de langue'}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-semibold text-xs tracking-tight truncate text-white">
            {currentOption.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-slate-500 font-mono text-[11px] shrink-0">
          <span className="uppercase text-slate-400 font-bold text-[10px]">
            {currentOption.code}
          </span>
          {direction === 'up' ? (
            <ChevronUp className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          ) : (
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          )}
        </div>
      </button>

      {/* Floating Card Popover */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 z-50 min-w-[210px] bg-[#0E131F]/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl shadow-black/90 p-1.5 animate-in fade-in zoom-in-95 duration-150 ${
            direction === 'up'
              ? 'bottom-full mb-2 origin-bottom'
              : 'top-full mt-2 origin-top'
          }`}
        >
          {/* Header */}
          <div className="px-2.5 py-1 text-[10px] font-mono text-slate-500 border-b border-slate-800/80 mb-1 flex items-center justify-between">
            <span className="uppercase tracking-wider font-semibold">{t('common.language') || 'Langue'}</span>
            <span className="text-[9px] text-cyan-400 font-bold">{SUPPORTED_LANGUAGES.length}</span>
          </div>

          {/* Languages list matching user attachment */}
          <div className="max-h-72 overflow-y-auto space-y-0.5 no-scrollbar pr-0.5">
            {SUPPORTED_LANGUAGES.map((langItem) => {
              const isSelected = language === langItem.code;
              return (
                <button
                  key={langItem.code}
                  type="button"
                  onClick={() => handleSelectLanguage(langItem.code)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-500/30 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-[10px] font-mono text-slate-500 uppercase tracking-wider font-semibold text-left">
                      {langItem.code}
                    </span>
                    <span className="text-xs font-medium tracking-tight">
                      {langItem.name}
                    </span>
                  </div>

                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 stroke-[2.5]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
