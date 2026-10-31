import React from 'react';
import {
  BarChart3,
  Activity,
  ShieldCheck,
  FileCode,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const ObservabilityTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-400" />
            <span>
              {isFr
                ? 'Observabilité, Métriques Prometheus & Diagnostic Zero-Leak'
                : 'Observability, Prometheus Metrics & Zero-Leak Diagnostics'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono text-xs">
            OpenMetrics /metrics • 60s Host Probes • HAR 1.2 • Zero-Leak Bundle
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager dispose d\'un pipeline complet de télémétrie et d\'observabilité : surveillance continue de l\'état de santé des hébergeurs de fichiers (latence et disponibilité 7j), export natif des métriques système au format standard OpenMetrics /metrics pour Grafana, génération d\'archives de support expurgées de tout secret et capture de traces réseau HTTP Archive (HAR 1.2).'
            : 'Hyper Download Manager embeds an end-to-end telemetry and observability engine: live cloud hoster health checks (latency & 7-day uptime), native OpenMetrics /metrics endpoint for Grafana, sanitized zero-leak diagnostic bundles, and HTTP Archive (HAR 1.2) traces.'}
        </p>

        {/* 4 Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>{isFr ? 'Sondes Hébergeurs 60s' : '60s Host Probes'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Surveillance proactive de 9 clouds majeurs (latence ms, taux de succès 7j et alertes visuelles).'
                : 'Proactive health checks across 9 major cloud hosts (latency ms, 7d uptime, and status flags).'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-300 font-bold text-xs">
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>{isFr ? 'Prometheus /metrics' : 'Prometheus /metrics'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Exposition OpenMetrics pour Grafana : débit instantané, connexions actives, état de la file.'
                : 'Standard OpenMetrics format for Grafana: live throughput, active TCP sockets, queue stats.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-purple-400" />
              <span>{isFr ? 'Diagnostic Zero-Leak' : 'Zero-Leak Diag'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Bundle de dépannage avec masque regex automatique des tokens, cookies et mots de passe.'
                : 'Support bundle with automatic regex redaction of tokens, cookies, auth headers, and passwords.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
              <FileCode className="w-4 h-4 text-cyan-400" />
              <span>{isFr ? 'Traces HAR 1.2' : 'HAR 1.2 Traces'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Capture pas-à-pas des échanges HTTP exploitable directement dans Chrome DevTools ou Wireshark.'
                : 'Step-by-step HTTP traffic capture inspectable directly in Chrome DevTools or Wireshark.'}
            </p>
          </div>
        </div>
      </div>

      {/* Metrics & Zero-Leak Deep Dive */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* OpenMetrics Prometheus Exporter */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-400" />
            <span>{isFr ? 'Exposition OpenMetrics / Prometheus' : 'OpenMetrics / Prometheus Exporter'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Le serveur HTTP local expose le point d\'accès GET /metrics accessible par n\'importe quel scraper Prometheus :'
              : 'The embedded local HTTP engine exposes GET /metrics ready for scraping by Prometheus or VictoriaMetrics:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[10px] text-slate-300 space-y-1 overflow-x-auto">
            <div className="text-slate-500"># TYPE hdm_download_speed_bytes_per_second gauge</div>
            <div className="text-cyan-400">hdm_download_speed_bytes_per_second 48291040.0</div>
            <div className="text-slate-500"># TYPE hdm_downloads_total counter</div>
            <div className="text-emerald-400">hdm_downloads_total&#123;status="completed"&#125; 142</div>
            <div className="text-amber-400">hdm_downloads_total&#123;status="downloading"&#125; 3</div>
            <div className="text-rose-400">hdm_downloads_total&#123;status="failed"&#125; 1</div>
            <div className="text-slate-500"># TYPE hdm_active_connections gauge</div>
            <div className="text-purple-400">hdm_active_connections 24</div>
          </div>
        </div>

        {/* Zero-Leak Redaction Filter */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-400" />
            <span>{isFr ? 'Filtre d\'Assainissement Zero-Leak' : 'Zero-Leak Redaction Pipeline'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Lorsque vous générez un rapport de diagnostic pour signaler un bug technique, le moteur Rust applique une batterie de filtres de neutralisation de secrets :'
              : 'When exporting diagnostic logs to report an issue, the Rust engine scrubs all private credentials through redaction filters:'}
          </p>

          <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
            <li>
              <span className="font-semibold text-white">Authorization :</span>{' '}
              {isFr ? 'Bearer eyJhbGci... remplacé par Bearer [REDACTED_TOKEN]' : 'Bearer tokens replaced with [REDACTED_TOKEN]'}
            </li>
            <li>
              <span className="font-semibold text-white">Cookies de session :</span>{' '}
              {isFr ? 'PHPSESSID, auth_token, drive_sid masqués' : 'Session identifiers and auth cookies scrubbed'}
            </li>
            <li>
              <span className="font-semibold text-white">Chemins personnels :</span>{' '}
              {isFr ? 'C:\\Users\\username anonymisé en [USER_HOME]' : 'C:\\Users\\username replaced with [USER_HOME]'}
            </li>
            <li>
              <span className="font-semibold text-white">Clés débrideurs :</span>{' '}
              {isFr ? 'Clés API Real-Debrid / AllDebrid hachées' : 'Debrider API secrets cryptographically blanked'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
