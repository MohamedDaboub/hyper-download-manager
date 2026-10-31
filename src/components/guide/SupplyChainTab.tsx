import React from 'react';
import {
  Package,
  ShieldCheck,
  FileCode,
  Lock,
  Terminal,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const SupplyChainTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <span>
              {isFr
                ? 'Chaîne d\'Approvisionnement & Confiance Logicielle (SBOM CycloneDX & SLSA)'
                : 'Software Supply Chain & Software Trust (CycloneDX SBOM & SLSA)'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-xs">
            CycloneDX 1.5 • cargo-deny (0 CVE) • SLSA v1.0 • Authenticode / Apple Notarized
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager applique les standards de sécurité les plus stricts de l\'industrie logicielle : audit continu des vulnérabilités de dépendances (0 CVE dans deny.toml), génération d\'inventaire cryptographique normalisé SBOM (CycloneDX 1.5 JSON et XML), attestations de provenance reproductible in-toto SLSA v1.0 signées par Cosign et signature numérique certifiée des binaires exécutables.'
            : 'Hyper Download Manager adheres to rigorous software supply chain security standards: automated dependency vulnerability scanning (0 CVE in deny.toml), standardized CycloneDX 1.5 JSON/XML SBOM generation, reproducible SLSA v1.0 in-toto provenance statements signed via Cosign, and Authenticode / Apple notarized binary signatures.'}
        </p>

        {/* 4 Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
              <FileCode className="w-4 h-4 text-cyan-400" />
              <span>CycloneDX 1.5 SBOM</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Inventaire cryptographique des 23 composants Rust et React avec Package URLs (PURL) et SHA-256.'
                : 'Cryptographic inventory of all 23 Rust and React components with Package URLs (PURL) and SHA-256.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Politique cargo-deny</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? '0 faille CVE tolérée, interdiction stricte des licences copyleft toxiques et vérification RustSec.'
                : 'Zero CVE tolerance, strict ban on toxic copyleft licenses, and continuous RustSec audits.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <Lock className="w-4 h-4 text-purple-400" />
              <span>SLSA v1.0 & in-toto</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Attestation de build reproductible liant le binaire au commit Git exact, signée par Cosign.'
                : 'Hermetic build attestation linking binary directly to Git commit, signed with Cosign.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>Authenticode & Apple</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Validation de certificat Microsoft Authenticode (RFC 3161) et ticket de notarisation Apple.'
                : 'Microsoft Authenticode X.509 timestamping (RFC 3161) and Apple Gatekeeper notarization.'}
            </p>
          </div>
        </div>
      </div>

      {/* SBOM & SLSA Deep-Dive */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* CycloneDX SBOM */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileCode className="w-4 h-4 text-cyan-400" />
            <span>{isFr ? 'Inventaire Cryptographique CycloneDX 1.5' : 'CycloneDX 1.5 Cryptographic Inventory'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Le SBOM (Software Bill of Materials) généré par HDM respecte la spécification officielle OWASP CycloneDX 1.5, conforme aux exigences de l\'Executive Order 14028 et du NIST SSDF :'
              : 'The generated Software Bill of Materials strictly complies with OWASP CycloneDX 1.5, fulfilling Executive Order 14028 and NIST SSDF compliance:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[10px] text-slate-300 space-y-1 overflow-x-auto">
            <div className="text-cyan-400 font-bold">pkg:cargo/tokio@1.43.0?checksum=sha256:d8c3...</div>
            <div className="text-slate-400">License: MIT • Supplier: Tokio Contributors</div>
            <div className="text-purple-400 font-bold">pkg:cargo/tauri@2.0.0?checksum=sha256:f4a1...</div>
            <div className="text-slate-400">License: Apache-2.0 • Supplier: Tauri Programme</div>
            <div className="text-emerald-400 font-bold">pkg:npm/react@19.0.0?checksum=sha256:7b1e...</div>
            <div className="text-slate-400">License: MIT • Supplier: Meta Open Source</div>
          </div>
        </div>

        {/* SLSA v1.0 Attestation */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-purple-400" />
            <span>{isFr ? 'Attestation de Provenance SLSA v1.0' : 'SLSA v1.0 Provenance Statement'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'L\'attestation in-toto SLSA v1.0 (Supply-chain Levels for Software Artifacts) certifie que le binaire exécutable distribué provient exclusivement du code source officiel sans falsification intermédiaire :'
              : 'The SLSA v1.0 in-toto statement certifies that distributed executables are built strictly from audited repository source code without tampering:'}
          </p>

          <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
            <li>
              <span className="font-semibold text-white">Environnement hermétique :</span>{' '}
              {isFr ? 'Compilation dans des conteneurs Linux/Windows isolés du réseau' : 'Hermetic build in network-isolated runners'}
            </li>
            <li>
              <span className="font-semibold text-white">Empreinte cryptographique :</span>{' '}
              {isFr ? 'Somme de contrôle SHA-256 du commit Git source et du binaire' : 'SHA-256 digest of Git commit and binary artifact'}
            </li>
            <li>
              <span className="font-semibold text-white">Signature Sigstore Cosign :</span>{' '}
              {isFr ? 'Preuve d\'authenticité vérifiable par n\'importe quel audit externe' : 'Transparency log proof verifiable by any third-party auditor'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
