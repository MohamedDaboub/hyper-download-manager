import React, { useState, useEffect } from 'react';
import {
  X,
  Radio,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Terminal,
  ShieldCheck,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import { apiCheckServerStatus } from '../../lib/tauri';
import { ServerPortStatus } from '../../types/download';
import { useI18n } from '../../lib/i18n';

interface ServerDiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  port: number;
  token: string;
}

export const ServerDiagnosticModal: React.FC<ServerDiagnosticModalProps> = ({
  isOpen,
  onClose,
  port,
  token,
}) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<ServerPortStatus | null>(null);
  const [httpResponse, setHttpResponse] = useState<string | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const testConnection = async () => {
    setChecking(true);
    const start = performance.now();
    try {
      const tauriStatus = await apiCheckServerStatus();
      setStatus(tauriStatus);

      try {
        const res = await fetch(`http://127.0.0.1:${port}/status`);
        const json = await res.json();
        setLatency(Math.round(performance.now() - start));
        setHttpResponse(JSON.stringify(json, null, 2));
      } catch {
        setHttpResponse(null);
        setLatency(null);
      }
    } catch {
      setStatus(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    testConnection();
  }, [port]);

  const handleCopyToken = () => {
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleCopyCmd = () => {
    const cmd = `Test-NetConnection -ComputerName 127.0.0.1 -Port ${port}`;
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const isHealthy = status?.responding ?? false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5 flex-shrink-0">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Radio className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span>{t('diagnosticModal.title')}</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                127.0.0.1:{port}
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              {t('diagnosticModal.subtitle')}
            </p>
          </div>
        </div>

        {/* Live Status Hero Banner */}
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-4 mb-4 ${
            isHealthy
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-3">
            {isHealthy ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
            ) : (
              <XCircle className="w-6 h-6 text-rose-400 flex-shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm text-white">
                {isHealthy ? t('diagnosticModal.portOpen') : t('diagnosticModal.portClosed')}
              </div>
              <div className="text-xs opacity-90">
                {isHealthy
                  ? `${t('diagnosticModal.testSuccess')}${latency !== null ? ` (${latency} ms)` : ''}`
                  : t('diagnosticModal.testFailed')}
              </div>
            </div>
          </div>

          <button
            onClick={testConnection}
            disabled={checking}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-white text-xs font-semibold border border-slate-700 transition-all flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin text-cyan-400' : ''}`} />
            <span>{checking ? t('common.testing') : t('common.refresh')}</span>
          </button>
        </div>

        {/* HTTP Payload inspection */}
        {httpResponse && (
          <div className="mb-4 p-3 rounded-xl bg-slate-950/90 border border-slate-800 font-mono text-[11px] text-emerald-400">
            <div className="text-slate-400 text-[10px] mb-1 font-sans flex items-center justify-between">
              <span>{t('diagnosticModal.testEndpoint')} :</span>
              <span className="text-emerald-400 font-mono">200 OK</span>
            </div>
            <pre className="whitespace-pre">{httpResponse}</pre>
          </div>
        )}

        {/* Direct Browser Links & Verification */}
        <div className="space-y-3 mb-4 text-xs">
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-200 flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <span>{t('diagnosticModal.testEndpoint')}</span>
            </div>
            <a
              href={`http://127.0.0.1:${port}/status`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-mono text-xs bg-slate-950 px-2.5 py-1 rounded border border-slate-800 transition-colors"
            >
              <span>http://127.0.0.1:{port}/status</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Bearer Token for Extension */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <span>{t('diagnosticModal.tokenLabel')}</span>
              </span>
              <button
                onClick={handleCopyToken}
                className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToken ? t('common.copied') : t('common.copy')}</span>
              </button>
            </div>
            <div className="p-2 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 select-all overflow-x-auto">
              {token || t('common.unknown')}
            </div>
          </div>

          {/* Windows PowerShell Test Command */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-purple-400" />
                <span>PowerShell (Windows)</span>
              </span>
              <button
                onClick={handleCopyCmd}
                className="flex items-center gap-1 text-[11px] text-purple-300 hover:text-purple-200 transition-colors"
              >
                {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCmd ? t('common.copied') : t('common.copy')}</span>
              </button>
            </div>
            <div className="p-2 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-purple-200 select-all">
              Test-NetConnection -ComputerName 127.0.0.1 -Port {port}
            </div>
          </div>
        </div>

        {/* Troubleshooting Guide */}
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-400 font-semibold">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{t('diagnosticModal.solutionHelp')}</span>
          </div>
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
