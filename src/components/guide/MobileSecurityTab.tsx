import React from 'react';
import {
  Smartphone,
  Shield,
  Key,
  QrCode,
  FileText,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const MobileSecurityTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-pink-400" />
            <span>
              {isFr
                ? 'Écosystème Mobile, PWA & Sécurité Cryptographique TOTP 2FA'
                : 'Mobile Ecosystem, PWA & TOTP 2FA Cryptographic Security'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 font-mono text-xs">
            PWA Standalone • QR Code LAN • RFC 6238 TOTP • Scoped API Tokens • SQLite Audit Log
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Pilotez votre gestionnaire de téléchargement depuis votre canapé ou en déplacement grâce à la WebUI Progressive Web App (PWA). L\'appairage instantané par QR Code vectoriel, la double authentification TOTP RFC 6238 native en Rust et les jetons d\'API avec restrictions de portée garantissent un contrôle total sans jamais exposer votre machine aux accès non autorisés.'
            : 'Control your download pipeline from your couch or remotely with the Progressive Web App (PWA). Vector QR code LAN pairing, native Rust RFC 6238 TOTP 2FA, and scoped API tokens guarantee seamless control with enterprise-grade security.'}
        </p>

        {/* 4 Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-pink-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-pink-300 font-bold text-xs">
              <Smartphone className="w-4 h-4 text-pink-400" />
              <span>{isFr ? 'PWA Installable' : 'Installable PWA'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Manifeste standard, Service Worker sw.js avec cache hors-ligne et affichage plein écran natif mobile.'
                : 'Standard web manifest, offline sw.js caching, and full native standalone mobile UI.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <QrCode className="w-4 h-4 text-purple-400" />
              <span>{isFr ? 'Appairage QR Code' : 'QR Code Pairing'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Génération vectorielle SVG locale contenant l\'IP LAN et le token temporaire. Connexion en 1 seconde.'
                : 'Pure in-memory vector SVG containing LAN IP and pairing token. Connects in 1 second.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
              <Shield className="w-4 h-4 text-cyan-400" />
              <span>{isFr ? '2FA TOTP (RFC 6238)' : '2FA TOTP (RFC 6238)'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Algorithme HMAC-SHA1 et Base32 natif en Rust. Compatible Google Authenticator et Bitwarden.'
                : 'Native Rust HMAC-SHA1 and Base32 engine. Compatible with Google Authenticator and Bitwarden.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <Key className="w-4 h-4 text-emerald-400" />
              <span>{isFr ? 'Jetons d\'API Scopés' : 'Scoped API Tokens'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Portées granulaires (read, add, admin) et journal d\'audit SQLite persistant de chaque appel.'
                : 'Granular permissions (read, add, admin) and persistent SQLite audit trail for all invocations.'}
            </p>
          </div>
        </div>
      </div>

      {/* TOTP & Scoped Tokens Architecture */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* TOTP Engine */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>{isFr ? 'Fonctionnement du Module TOTP Natif Rust' : 'Native Rust TOTP Engine Architecture'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'L\'authentification à deux facteurs utilise le standard RFC 6238 implémenté directement dans le moteur Rust sans bibliothèque externe risquée :'
              : 'Two-factor auth runs on pure RFC 6238 implemented directly in the Rust engine without unsafe third-party crates:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1.5">
            <div className="text-cyan-400 font-bold">1. Tranche de temps T0 = 30 secondes</div>
            <div className="text-slate-400">Steps = (Current_Unix_Time - 0) / 30</div>
            <div className="text-purple-400 font-bold">2. Hachage cryptographique HMAC-SHA1</div>
            <div className="text-slate-400">Hash = HMAC_SHA1(Secret_Base32, Steps_BigEndian_8B)</div>
            <div className="text-emerald-400 font-bold">3. Troncature dynamique (Dynamic Truncation)</div>
            <div className="text-slate-400">Code = (Hash[offset..offset+4] & 0x7FFFFFFF) % 1000000</div>
          </div>

          <p className="text-slate-400 text-[11px] leading-relaxed">
            {isFr
              ? 'Le moteur tolère une fenêtre glissante de ±1 pas (±30s) pour compenser les légères dérives d\'horloge des smartphones, et génère 8 codes de secours hachés en SHA-256 à usage unique.'
              : 'The engine accepts a ±1 step (±30s) drift window to tolerate clock skew on client phones, and issues 8 single-use SHA-256 hashed recovery codes.'}
          </p>
        </div>

        {/* Scoped API Tokens */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-emerald-400" />
            <span>{isFr ? 'Contrôle d\'Accès Basé sur les Rôles (RBAC)' : 'Role-Based API Access Control (RBAC)'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Chaque jeton d\'accès généré possède une portée stricte vérifiée à chaque requête HTTP par le serveur local :'
              : 'Every issued API token carries a strict permission scope enforced on each incoming HTTP call:'}
          </p>

          <div className="space-y-2">
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-start gap-2">
              <span className="font-mono text-cyan-400 font-bold text-[10px] uppercase bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-500/30 shrink-0">
                scope: read
              </span>
              <span className="text-[11px] text-slate-300">
                {isFr ? 'Consultation de la file, vitesse instantanée et statistiques.' : 'Read active queue, instant speeds, and download progress.'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-start gap-2">
              <span className="font-mono text-emerald-400 font-bold text-[10px] uppercase bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30 shrink-0">
                scope: add
              </span>
              <span className="text-[11px] text-slate-300">
                {isFr ? 'Ajout de nouveaux téléchargements (idéal pour extensions et raccourcis iOS).' : 'Inject new URLs and batch queues (perfect for browser plugins and iOS shortcuts).'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-start gap-2">
              <span className="font-mono text-rose-400 font-bold text-[10px] uppercase bg-rose-950/80 px-2 py-0.5 rounded border border-rose-500/30 shrink-0">
                scope: admin
              </span>
              <span className="text-[11px] text-slate-300">
                {isFr ? 'Contrôle total : suppression, purge, redémarrage, configuration réseau.' : 'Full administrative rights: pause/resume, purge, remove, network settings.'}
              </span>
            </div>
          </div>

          <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {isFr
                ? 'Toutes les tentatives sont consignées dans la table SQLite security_audit_log avec horodatage UTC et adresse IP.'
                : 'All requests are permanently recorded in the security_audit_log SQLite table with UTC timestamp and client IP.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
