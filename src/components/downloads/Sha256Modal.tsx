import React, { useState } from 'react';
import { X, ShieldCheck, ShieldAlert, Copy, Check, RotateCw } from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { apiVerifySha256 } from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface Sha256ModalProps {
  item: DownloadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onHashUpdated: (id: string, hash: string) => void;
}

export const Sha256Modal: React.FC<Sha256ModalProps> = ({
  item,
  isOpen,
  onClose,
  onHashUpdated,
}) => {
  const { t } = useI18n();
  if (!isOpen || !item) return null;

  const [expectedInput, setExpectedInput] = useState(item.expected_sha256 || '');
  const [verifying, setVerifying] = useState(false);
  const [computedHash, setComputedHash] = useState(item.computed_sha256 || '');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCompute = async () => {
    setVerifying(true);
    setErrorMsg(null);
    try {
      const hash = await apiVerifySha256(item.id, expectedInput.trim() || undefined);
      setComputedHash(hash);
      onHashUpdated(item.id, hash);
    } catch (err: any) {
      setErrorMsg(typeof err === 'string' ? err : err.message || t('common.error'));
    } finally {
      setVerifying(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isMatched =
    computedHash &&
    expectedInput.trim() &&
    computedHash.toLowerCase() === expectedInput.trim().toLowerCase();

  const isMismatched =
    computedHash &&
    expectedInput.trim() &&
    computedHash.toLowerCase() !== expectedInput.trim().toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-lg rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-300">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">{t('sha256Modal.title')}</h2>
            <p className="text-xs text-slate-400 font-mono truncate max-w-[340px]">
              {item.file_name}
            </p>
          </div>
        </div>

        <div className="space-y-4 text-xs">
          {/* Expected Hash Input */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              {t('sha256Modal.expectedHashLabel')}
            </label>
            <input
              type="text"
              value={expectedInput}
              onChange={(e) => setExpectedInput(e.target.value)}
              placeholder={t('sha256Modal.expectedPlaceholder')}
              className="w-full glass-input rounded-lg px-3 py-2 font-mono text-[11px] text-slate-100 placeholder-slate-500"
            />
          </div>

          {/* Action calculate button */}
          <button
            onClick={handleCompute}
            disabled={verifying}
            className="w-full py-2 px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-glow-purple/20"
          >
            {verifying ? (
              <>
                <RotateCw className="w-4 h-4 animate-spin text-cyan-300" />
                <span>{t('sha256Modal.calculating')}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{t('sha256Modal.verifyBtn')}</span>
              </>
            )}
          </button>

          {/* Computed Hash Result */}
          {computedHash && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-semibold text-slate-300">{t('sha256Modal.calculatedHashLabel')}</span>
                <button
                  onClick={() => handleCopy(computedHash)}
                  className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t('common.copied') : t('common.copy')}</span>
                </button>
              </div>
              <div className="p-2 rounded bg-slate-950 font-mono text-[10px] text-cyan-200 break-all select-all border border-slate-800/80">
                {computedHash}
              </div>

              {/* Match/Mismatch Indicator */}
              {isMatched && (
                <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 flex items-center gap-2 font-medium">
                  <ShieldCheck className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                  <span>{t('sha256Modal.statusValid')}</span>
                </div>
              )}

              {isMismatched && (
                <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 space-y-1 font-medium">
                  <div className="flex items-center gap-2 text-rose-200">
                    <ShieldAlert className="w-4 h-4 flex-shrink-0 text-rose-400" />
                    <span>{t('sha256Modal.statusMismatch')}</span>
                  </div>
                  <p className="text-[10px] text-rose-400 pl-6">
                    {t('sha256Modal.integrityMismatchDesc')}
                  </p>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
