import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Zap,
  Sliders,
  Check,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Clipboard,
  Cpu,
  HardDrive,
  Globe,
} from 'lucide-react';
import { AppSettings } from '../../types/download';
import { apiRegisterHdmProtocol } from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface OnboardingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const { t } = useI18n();
  const [currentStep, setCurrentStep] = useState(1);
  const [downloadDir, setDownloadDir] = useState(settings.download_dir || '');
  const [defaultStreams, setDefaultStreams] = useState(settings.default_streams || 8);
  const [clipboardWatch, setClipboardWatch] = useState(settings.clipboard_watch_enabled || false);
  const [autoVerifySha256, setAutoVerifySha256] = useState(settings.auto_verify_sha256 !== false);
  const [isFinishing, setIsFinishing] = useState(false);

  if (!isOpen) return null;

  const handleComplete = async () => {
    setIsFinishing(true);
    try {
      const updated: AppSettings = {
        ...settings,
        download_dir: downloadDir,
        default_streams: defaultStreams,
        clipboard_watch_enabled: clipboardWatch,
        auto_verify_sha256: autoVerifySha256,
      };
      await onSaveSettings(updated);
      await apiRegisterHdmProtocol();
      onClose();
    } catch (e) {
      console.error('Erreur enregistrement onboarding :', e);
    } finally {
      setIsFinishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header with Step Tracker */}
        <div className="p-5 px-6 border-b border-slate-800/80 bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/10 border border-cyan-500/40 text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>{t('onboarding.wizardTitle')}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
                  {t('onboarding.stepIndicator', { step: currentStep, total: 4 })}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('onboarding.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Line */}
        <div className="h-1 bg-slate-800 flex">
          <div
            className="bg-gradient-to-r from-cyan-500 to-teal-400 h-full transition-all duration-300"
            style={{ width: `${(currentStep / 4) * 100}%` }}
          />
        </div>

        {/* Body Content */}
        <div className="p-6 flex-1 min-h-[300px] flex flex-col justify-between">
          {/* Step 1: Welcome & Overview */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30">
                <h4 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  <span>{t('onboarding.step1Welcome')}</span>
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {t('onboarding.step1Desc')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
                  <Cpu className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-200">{t('onboarding.zeroTelemetryTitle')}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {t('onboarding.zeroTelemetryDesc')}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-200">{t('onboarding.walIntegrityTitle')}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {t('onboarding.walIntegrityDesc')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Download Location */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-cyan-400" />
                  <span>{t('onboarding.step2Folder')}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {t('onboarding.step2FolderDesc')}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <label className="text-[11px] font-semibold text-slate-300">{t('onboarding.currentPathLabel')}</label>
                <input
                  type="text"
                  value={downloadDir}
                  onChange={(e) => setDownloadDir(e.target.value)}
                  placeholder="Ex: C:\Users\User\Downloads"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Support natif des chemins longs Windows (&gt; 260 chars) et FAT32.
                </span>
              </div>
            </div>
          )}

          {/* Step 3: Concurrency & Streams */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                  <span>{t('onboarding.step3Speed')}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {t('onboarding.step3SpeedDesc')}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {[
                  { count: 4, label: 'Modéré', desc: 'ADSL / 4G' },
                  { count: 8, label: 'Recommandé', desc: 'Fibre standard' },
                  { count: 16, label: 'Turbo', desc: 'Fibre 1 Gbps' },
                  { count: 32, label: 'Ultra', desc: 'Fibre multi-gigabit' },
                ].map((tier) => (
                  <div
                    key={tier.count}
                    onClick={() => setDefaultStreams(tier.count)}
                    className={`p-3 rounded-xl border cursor-pointer transition text-center ${
                      defaultStreams === tier.count
                        ? 'bg-cyan-950/60 border-cyan-500/80 ring-1 ring-cyan-500/40 text-white'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-base font-bold font-mono text-cyan-300">{tier.count} {t('onboarding.streamsUnit')}</div>
                    <div className="text-[11px] font-semibold text-slate-200 mt-1">{tier.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{tier.desc}</div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-200">SHA-256</span>
                  <p className="text-[11px] text-slate-400">
                    Contrôle automatique d'intégrité (streaming 256 Ko).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoVerifySha256}
                  onChange={(e) => setAutoVerifySha256(e.target.checked)}
                  className="w-4 h-4 text-cyan-500 rounded bg-slate-900 border-slate-800 focus:ring-cyan-500"
                />
              </div>
            </div>
          )}

          {/* Step 4: Browser & OS Integration */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  <span>{t('onboarding.step4Integration')}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {t('onboarding.step4IntegrationDesc')}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Clipboard className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-semibold text-slate-200">
                      {t('onboarding.clipboardMonitor')}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      {t('onboarding.clipboardMonitorDesc')}
                    </p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={clipboardWatch}
                  onChange={(e) => setClipboardWatch(e.target.checked)}
                  className="w-4 h-4 text-cyan-500 rounded bg-slate-900 border-slate-800 focus:ring-cyan-500 shrink-0"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-slate-200">
                    {t('onboarding.deepLinkProtocol')}
                  </span>
                  <p className="text-[11px] text-slate-400">
                    {t('onboarding.deepLinkProtocolDesc')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-800/80">
            {currentStep > 1 ? (
              <button
                onClick={() => setCurrentStep((prev) => prev - 1)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('onboarding.btnBack')}</span>
              </button>
            ) : (
              <div />
            )}

            {currentStep < 4 ? (
              <button
                onClick={() => setCurrentStep((prev) => prev + 1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md transition cursor-pointer"
              >
                <span>{t('onboarding.btnNext')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleComplete}
                disabled={isFinishing}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition hover:scale-105 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{t('onboarding.btnFinish')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
