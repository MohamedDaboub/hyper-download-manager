import React from 'react';
import { Segment } from '../../types/download';
import { formatBytes } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface SegmentGridProps {
  segments: Segment[];
  isDownloading: boolean;
}

export const SegmentGrid: React.FC<SegmentGridProps> = ({ segments, isDownloading }) => {
  const { t } = useI18n();
  if (!segments || segments.length === 0) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-800/80">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {t('segmentGrid.progress', { count: segments.length, plural: segments.length > 1 ? 's' : '' })}
        </span>
        <span className="text-[10px] text-slate-500 font-mono">
          {t('segmentGrid.realData')}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 max-h-56 overflow-y-auto pr-1">
        {segments.map((seg) => {
          const totalBytes = seg.end > seg.start ? seg.end - seg.start + 1 : 1;
          const percent = Math.min(100, (seg.downloaded_bytes / totalBytes) * 100);
          const isDone = seg.completed || percent >= 100;
          const isActive = isDownloading && !isDone && seg.downloaded_bytes > 0;

          const numStr = (seg.index + 1).toString().padStart(2, '0');

          return (
            <div
              key={seg.index}
              className={`p-1.5 rounded border text-[10px] transition-all ${
                isDone
                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                  : isActive
                  ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200 shadow-glow-cyan/10'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400'
              }`}
            >
              <div className="flex items-center justify-between font-mono mb-1">
                <span className="font-bold">#{numStr}</span>
                <span>{percent.toFixed(0)}%</span>
              </div>

              {/* Mini progress bar */}
              <div className="w-full bg-slate-800/80 rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    isDone
                      ? 'bg-emerald-400'
                      : isActive
                      ? 'bg-gradient-to-r from-purple-500 to-cyan-400'
                      : 'bg-slate-600'
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>

              <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500 font-mono truncate">
                <span>{formatBytes(seg.downloaded_bytes, 1)}</span>
                <span>/ {formatBytes(totalBytes, 1)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
