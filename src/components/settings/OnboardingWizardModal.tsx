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
  const { language } = useI18n();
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
                <span>{language === 'fr' ? 'Configuration Initiale' : 'First-Run Setup Wizard'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
                  Étape {currentStep} sur 4
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {language === 'fr'
                  ? 'Personnalisez votre gestionnaire de téléchargements ultra-rapide'
                  : 'Customize your high-performance download manager'}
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
                  <span>{language === 'fr' ? 'Bienvenue dans Hyper Download Manager' : 'Welcome to Hyper Download Manager'}</span>
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {language === 'fr'
                    ? 'Conçu en Rust avec un moteur asynchrone Tokio, Hyper Download Manager découpe chaque fichier en flux parallèles concurrents et écrit directement sur le disque sans passer par la RAM, pour exploiter 100% de votre débit réseau.'
                    : 'Crafted in Rust with Tokio async engine, Hyper Download Manager segments each file into concurrent parallel streams and writes directly to disk, unlocking 100% of your network bandwidth.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
                  <Cpu className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-200">Zero Télémétrie</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Aucune donnée personnelle n’est envoyée à l’extérieur.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-200">Intégrité SQLite WAL</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Reprise instantanée à l’octet près en cas de crash.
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
                  <span>{language === 'fr' ? 'Dossier de Téléchargement par Défaut' : 'Default Download Directory'}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {language === 'fr'
                    ? 'Choisissez le dossier principal où seront stockés vos fichiers et vos archives.'
                    : 'Choose the default destination folder where your downloads will be saved.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <label className="text-[11px] font-semibold text-slate-300">Chemin actuel :</label>
                <input
                  type="text"
                  value={downloadDir}
                  onChange={(e) => setDownloadDir(e.target.value)}
                  placeholder="Ex: C:\Users\VotreNom\Downloads"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {language === 'fr'
                    ? 'Support natif des chemins longs Windows (> 260 caractères avec \\\\?\\) et protection contre les limites FAT32 (4 Gio).'
                    : 'Native support for Windows long paths (> 260 chars) and automatic FAT32 limit detection.'}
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
                  <span>{language === 'fr' ? 'Puissance & Flux Parallèles par Fichier' : 'Parallel Streams per Download'}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {language === 'fr'
                    ? 'Déterminez le nombre de morceaux simultanés téléchargés en parallèle.'
                    : 'Choose how many segments are concurrently downloaded per file.'}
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
                    <div className="text-base font-bold font-mono text-cyan-300">{tier.count} flux</div>
                    <div className="text-[11px] font-semibold text-slate-200 mt-1">{tier.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{tier.desc}</div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-200">Vérification automatique SHA-256</span>
                  <p className="text-[11px] text-slate-400">
                    Contrôle automatique d’intégrité lorsque l’empreinte est fournie.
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
                  <span>{language === 'fr' ? 'Intégration Système & Navigateur' : 'System & Browser Integration'}</span>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {language === 'fr'
                    ? 'Activez les raccourcis pour capturer instantanément vos liens de téléchargement.'
                    : 'Enable capture workflows for immediate one-click downloading.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Clipboard className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-semibold text-slate-200">
                      {language === 'fr' ? 'Surveillance du Presse-papiers' : 'Clipboard Link Monitor'}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      {language === 'fr'
                        ? 'Ouvre automatiquement la fenêtre d’ajout lorsqu’un lien de fichier valide est copié.'
                        : 'Automatically prompts download when a valid media/archive URL is copied.'}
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
                    {language === 'fr' ? 'Protocole hdm:// Enregistré' : 'hdm:// Deep-Link Protocol'}
                  </span>
                  <p className="text-[11px] text-slate-400">
                    {language === 'fr'
                      ? 'Permet aux sites Web de déclencher un téléchargement dans Hyper DM en 1 clic.'
                      : 'Allows web pages to trigger downloads in Hyper DM directly.'}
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
                <span>{language === 'fr' ? 'Précédent' : 'Back'}</span>
              </button>
            ) : (
              <div />
            )}

            {currentStep < 4 ? (
              <button
                onClick={() => setCurrentStep((prev) => prev + 1)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md transition cursor-pointer"
              >
                <span>{language === 'fr' ? 'Suivant' : 'Next'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleComplete}
                disabled={isFinishing}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition hover:scale-105 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{language === 'fr' ? 'Terminer & Démarrer' : 'Finish & Start'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
