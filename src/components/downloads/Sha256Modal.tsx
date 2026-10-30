import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  RotateCw,
  Key,
  Wrench,
  ExternalLink,
  ShieldQuestion,
  Lock,
  Globe,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  DownloadItem,
  AppSettings,
  SignatureInspectionResult,
  MinisignResult,
  VirusTotalReputation,
  SegmentRecheckResult,
} from '../../types/download';
import {
  apiVerifySha256,
  apiVerifyExecutableSignature,
  apiVerifyMinisign,
  apiCheckVirusTotalReputation,
  apiRecheckAndRepairSegments,
  apiWriteFileMotw,
} from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface Sha256ModalProps {
  item: DownloadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onHashUpdated: (id: string, hash: string) => void;
  settings?: AppSettings;
}

type TabType = 'hash' | 'signatures' | 'virustotal' | 'segments' | 'motw';

export const Sha256Modal: React.FC<Sha256ModalProps> = ({
  item,
  isOpen,
  onClose,
  onHashUpdated,
  settings,
}) => {
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<TabType>('hash');

  // Hash Tab States
  const [expectedInput, setExpectedInput] = useState('');
  const [verifyingHash, setVerifyingHash] = useState(false);
  const [computedHash, setComputedHash] = useState('');
  const [copiedHash, setCopiedHash] = useState(false);
  const [hashError, setHashError] = useState<string | null>(null);

  // Signatures Tab States
  const [inspectingSig, setInspectingSig] = useState(false);
  const [sigResult, setSigResult] = useState<SignatureInspectionResult | null>(null);
  const [sigError, setSigError] = useState<string | null>(null);

  const [minisignPubKey, setMinisignPubKey] = useState('');
  const [minisignSig, setMinisignSig] = useState('');
  const [verifyingMinisign, setVerifyingMinisign] = useState(false);
  const [minisignResult, setMinisignResult] = useState<MinisignResult | null>(null);
  const [minisignError, setMinisignError] = useState<string | null>(null);

  // VirusTotal Tab States
  const [vtApiKey, setVtApiKey] = useState('');
  const [scanningVt, setScanningVt] = useState(false);
  const [vtResult, setVtResult] = useState<VirusTotalReputation | null>(null);
  const [vtError, setVtError] = useState<string | null>(null);

  // Segments Tab States
  const [checkingSegments, setCheckingSegments] = useState(false);
  const [repairingSegments, setRepairingSegments] = useState(false);
  const [segmentsResult, setSegmentsResult] = useState<SegmentRecheckResult | null>(null);
  const [segmentsMsg, setSegmentsMsg] = useState<string | null>(null);

  // MOTW Tab States
  const [applyingMotw, setApplyingMotw] = useState(false);
  const [motwApplied, setMotwApplied] = useState(false);
  const [motwMsg, setMotwMsg] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setExpectedInput(item.detected_checksum || item.expected_sha256 || '');
      setComputedHash(item.computed_sha256 || '');
      setMotwApplied(Boolean(item.motw_applied));
      if (item.signature_info) {
        setSigResult(item.signature_info);
      }
      if (settings?.virustotal_api_key) {
        setVtApiKey(settings.virustotal_api_key);
      }
    }
  }, [item, settings]);

  if (!isOpen || !item) return null;

  // Compute or Verify SHA-256
  const handleComputeHash = async () => {
    setVerifyingHash(true);
    setHashError(null);
    try {
      const hash = await apiVerifySha256(item.id, expectedInput.trim() || undefined);
      setComputedHash(hash);
      onHashUpdated(item.id, hash);
    } catch (err: any) {
      setHashError(typeof err === 'string' ? err : err.message || t('common.error'));
    } finally {
      setVerifyingHash(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  // Inspect Authenticode / Codesign
  const handleInspectSignature = async () => {
    setInspectingSig(true);
    setSigError(null);
    try {
      const res = await apiVerifyExecutableSignature(item.dest_path);
      setSigResult(res);
    } catch (err: any) {
      setSigError(typeof err === 'string' ? err : err.message || t('common.error'));
    } finally {
      setInspectingSig(false);
    }
  };

  // Verify Minisign
  const handleVerifyMinisign = async () => {
    if (!minisignPubKey.trim() || !minisignSig.trim()) {
      setMinisignError('Veuillez fournir la clé publique et la signature .minisig.');
      return;
    }
    setVerifyingMinisign(true);
    setMinisignError(null);
    try {
      const res = await apiVerifyMinisign(item.dest_path, minisignPubKey.trim(), minisignSig.trim());
      setMinisignResult(res);
    } catch (err: any) {
      setMinisignError(typeof err === 'string' ? err : err.message || t('common.error'));
    } finally {
      setVerifyingMinisign(false);
    }
  };

  // Check VirusTotal Reputation (Hash-Only)
  const handleCheckVirusTotal = async () => {
    const hashToQuery = computedHash.trim() || item.computed_sha256 || item.expected_sha256;
    if (!hashToQuery) {
      setVtError('Veuillez d\'abord calculer l\'empreinte SHA-256 dans le premier onglet.');
      return;
    }
    setScanningVt(true);
    setVtError(null);
    try {
      const key = vtApiKey.trim() || settings?.virustotal_api_key || undefined;
      const res = await apiCheckVirusTotalReputation(hashToQuery, key);
      setVtResult(res);
    } catch (err: any) {
      setVtError(typeof err === 'string' ? err : err.message || 'Erreur lors de la requête VirusTotal.');
    } finally {
      setScanningVt(false);
    }
  };

  // Check / Repair Segments
  const handleCheckSegments = async () => {
    setCheckingSegments(true);
    setSegmentsMsg(null);
    try {
      const res = await apiRecheckAndRepairSegments(item.id, []);
      setSegmentsResult(res);
    } catch (err: any) {
      setSegmentsMsg(typeof err === 'string' ? err : err.message || 'Erreur lors du scan des segments.');
    } finally {
      setCheckingSegments(false);
    }
  };

  const handleRepairSegments = async () => {
    setRepairingSegments(true);
    setSegmentsMsg(null);
    try {
      const res = await apiRecheckAndRepairSegments(item.id, []);
      setSegmentsResult(res);
      setSegmentsMsg(t('sha256Modal.segmentsRepairedSuccess'));
    } catch (err: any) {
      setSegmentsMsg(typeof err === 'string' ? err : err.message || 'Échec de la réparation des segments.');
    } finally {
      setRepairingSegments(false);
    }
  };

  // Apply Mark of the Web
  const handleApplyMotw = async () => {
    setApplyingMotw(true);
    setMotwMsg(null);
    try {
      const ok = await apiWriteFileMotw(item.dest_path, item.url);
      setMotwApplied(ok);
      setMotwMsg(ok ? t('sha256Modal.motwSuccess') : 'Impossible d\'écrire le flux alternatif NTFS.');
    } catch (err: any) {
      setMotwMsg(typeof err === 'string' ? err : err.message || 'Erreur écriture Mark of the Web.');
    } finally {
      setApplyingMotw(false);
    }
  };

  const isMatched =
    computedHash &&
    expectedInput.trim() &&
    computedHash.toLowerCase() === expectedInput.trim().toLowerCase();

  const isMismatched =
    computedHash &&
    expectedInput.trim() &&
    computedHash.toLowerCase() !== expectedInput.trim().toLowerCase();

  const formatSourceBadge = (source?: string | null) => {
    if (!source) return null;
    switch (source) {
      case 'RFC 9530 (Repr-Digest)':
        return t('sha256Modal.sourceReprDigest');
      case 'RFC 3230 (Digest)':
        return t('sha256Modal.sourceDigest');
      case 'AWS S3 (x-amz-checksum)':
        return t('sha256Modal.sourceS3');
      case 'Google Cloud (x-goog-hash)':
        return t('sha256Modal.sourceGcs');
      case 'ETag (MD5)':
        return t('sha256Modal.sourceEtag');
      case 'Fichier voisin (.sha256)':
        return t('sha256Modal.sourceNeighbor');
      case 'Metalink':
        return t('sha256Modal.sourceMetalink');
      default:
        return source;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-in fade-in duration-150">
      <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative flex flex-col max-h-[90vh] overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="p-2.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-300">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">{t('sha256Modal.title')}</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                v1.17
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono truncate max-w-[420px]">
              {item.file_name}
            </p>
          </div>
        </div>

        {/* Auto-detected Checksum Banner if available */}
        {item.detected_checksum && (
          <div className="mb-4 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-semibold text-[10px]">
                {formatSourceBadge(item.checksum_source)}
              </span>
              <span className="text-slate-300 text-[11px] truncate max-w-[340px] font-mono">
                {item.detected_checksum}
              </span>
            </div>
            <span className="text-cyan-400 text-[11px] font-medium shrink-0">
              ✓ {t('sha256Modal.autoDetectedBadge')}
            </span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-xl border border-slate-800 mb-4 shrink-0 overflow-x-auto custom-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('hash')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'hash'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('sha256Modal.tabHash')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('signatures')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'signatures'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t('sha256Modal.tabSignatures')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('virustotal')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'virustotal'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t('sha256Modal.tabVirusTotal')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('segments')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'segments'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{t('sha256Modal.tabSegments')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('motw')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'motw'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>{t('sha256Modal.tabMotw')}</span>
          </button>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="overflow-y-auto custom-scrollbar flex-1 pr-1 space-y-4 text-xs">
          {/* TAB 1: SHA-256 HASH */}
          {activeTab === 'hash' && (
            <div className="space-y-4">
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

              <button
                onClick={handleComputeHash}
                disabled={verifyingHash}
                className="w-full py-2 px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-glow-purple/20 cursor-pointer"
              >
                {verifyingHash ? (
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

              {computedHash && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {t('sha256Modal.calculatedHashLabel')}
                    </span>
                    <button
                      onClick={() => handleCopy(computedHash)}
                      className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHash ? t('common.copied') : t('common.copy')}</span>
                    </button>
                  </div>
                  <div className="p-2.5 rounded bg-slate-950 font-mono text-[11px] text-cyan-200 break-all select-all border border-slate-800/80 leading-relaxed">
                    {computedHash}
                  </div>

                  {isMatched && (
                    <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 flex items-center gap-2 font-medium">
                      <ShieldCheck className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                      <span>{t('sha256Modal.statusValid')}</span>
                    </div>
                  )}

                  {isMismatched && (
                    <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 space-y-1 font-medium">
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

              {hashError && (
                <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 flex-shrink-0 text-rose-400" />
                  <span>{hashError}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SIGNATURES (AUTHENTICODE & MINISIGN) */}
          {activeTab === 'signatures' && (
            <div className="space-y-4">
              {/* Authenticode / macOS Codesign */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t('sha256Modal.signatureSectionTitle')}</span>
                  </span>
                  <button
                    onClick={handleInspectSignature}
                    disabled={inspectingSig}
                    className="px-3 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900/50 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCw className={`w-3 h-3 ${inspectingSig ? 'animate-spin' : ''}`} />
                    <span>{inspectingSig ? t('sha256Modal.signatureInspecting') : t('sha256Modal.signatureInspectBtn')}</span>
                  </button>
                </div>

                {sigResult && (
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 space-y-1.5 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Statut :</span>
                      <span className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                        sigResult.is_signed && sigResult.is_trusted
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : sigResult.is_signed
                          ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {sigResult.is_signed && sigResult.is_trusted
                          ? t('sha256Modal.signatureValid')
                          : sigResult.is_signed
                          ? t('sha256Modal.signatureNotTrusted')
                          : t('sha256Modal.signatureNotSigned')}
                      </span>
                    </div>
                    {sigResult.publisher && (
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">{t('sha256Modal.signaturePublisher')}</span>
                        <span className="text-cyan-300 font-mono font-medium">{sigResult.publisher}</span>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 italic font-mono pt-1">
                      {sigResult.details}
                    </p>
                  </div>
                )}

                {sigError && (
                  <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 text-[11px]">
                    {sigError}
                  </div>
                )}
              </div>

              {/* Minisign Ed25519 */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-purple-400" />
                  <span>{t('sha256Modal.minisignSectionTitle')}</span>
                </span>

                <div className="space-y-2">
                  <div>
                    <label className="block text-slate-400 text-[11px] mb-0.5">
                      {t('sha256Modal.minisignPubKeyLabel')}
                    </label>
                    <input
                      type="text"
                      value={minisignPubKey}
                      onChange={(e) => setMinisignPubKey(e.target.value)}
                      placeholder={t('sha256Modal.minisignPubKeyPlaceholder')}
                      className="w-full glass-input rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 text-[11px] mb-0.5">
                      {t('sha256Modal.minisignSigLabel')}
                    </label>
                    <textarea
                      rows={2}
                      value={minisignSig}
                      onChange={(e) => setMinisignSig(e.target.value)}
                      placeholder={t('sha256Modal.minisignSigPlaceholder')}
                      className="w-full glass-input rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-slate-200"
                    />
                  </div>

                  <button
                    onClick={handleVerifyMinisign}
                    disabled={verifyingMinisign}
                    className="w-full py-1.5 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${verifyingMinisign ? 'animate-spin' : ''}`} />
                    <span>{t('sha256Modal.minisignVerifyBtn')}</span>
                  </button>

                  {minisignResult && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1 text-[11px]">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span className="font-semibold text-emerald-300">
                          {t('sha256Modal.minisignValid')}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Key ID : {minisignResult.key_id}
                      </div>
                      {minisignResult.trusted_comment && (
                        <div className="text-[10px] text-cyan-300 font-mono">
                          Commentaire : {minisignResult.trusted_comment}
                        </div>
                      )}
                    </div>
                  )}

                  {minisignError && (
                    <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 text-[11px]">
                      {minisignError}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: VIRUSTOTAL (HASH-ONLY PRIVACY-FIRST) */}
          {activeTab === 'virustotal' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-slate-300 text-[11px] flex items-start gap-2.5">
                <ShieldQuestion className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <p>{t('sha256Modal.vtNotice')}</p>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {t('sha256Modal.vtApiKeyLabel')}
                </label>
                <input
                  type="password"
                  value={vtApiKey}
                  onChange={(e) => setVtApiKey(e.target.value)}
                  placeholder={t('sha256Modal.vtApiKeyPlaceholder')}
                  className="w-full glass-input rounded-lg px-3 py-2 font-mono text-[11px] text-slate-100 placeholder-slate-500"
                />
              </div>

              <button
                onClick={handleCheckVirusTotal}
                disabled={scanningVt}
                className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RotateCw className={`w-4 h-4 ${scanningVt ? 'animate-spin' : ''}`} />
                <span>{scanningVt ? t('sha256Modal.vtScanning') : t('sha256Modal.vtScanBtn')}</span>
              </button>

              {vtResult && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {vtResult.is_clean ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-rose-400" />
                      )}
                      <span className={`font-bold text-sm ${vtResult.is_clean ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {vtResult.is_clean ? t('sha256Modal.vtClean') : t('sha256Modal.vtMalicious')}
                      </span>
                    </div>

                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-slate-200">
                      {vtResult.malicious} / {vtResult.malicious + vtResult.harmless + vtResult.suspicious + 65}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <div className="text-slate-400">Malveillant</div>
                      <div className={`font-bold text-xs ${vtResult.malicious > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                        {vtResult.malicious}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <div className="text-slate-400">Suspect</div>
                      <div className={`font-bold text-xs ${vtResult.suspicious > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                        {vtResult.suspicious}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <div className="text-slate-400">Sain</div>
                      <div className="font-bold text-xs text-emerald-400">
                        {vtResult.harmless}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <a
                      href={`https://www.virustotal.com/gui/file/${computedHash || item.computed_sha256 || item.expected_sha256}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 text-[11px] font-medium flex items-center gap-1 transition-colors"
                    >
                      <span>{t('sha256Modal.vtOpenReport')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {vtError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs">
                  {vtError}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SEGMENT INTEGRITY & GRANULAR REPAIR */}
          {activeTab === 'segments' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 text-[11px] flex items-start gap-2.5">
                <Wrench className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <p>{t('sha256Modal.segmentsNotice')}</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleCheckSegments}
                  disabled={checkingSegments || repairingSegments}
                  className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${checkingSegments ? 'animate-spin' : ''}`} />
                  <span>{checkingSegments ? t('sha256Modal.segmentsChecking') : t('sha256Modal.segmentsCheckBtn')}</span>
                </button>

                {segmentsResult && segmentsResult.corrupted_segments.length > 0 && (
                  <button
                    onClick={handleRepairSegments}
                    disabled={repairingSegments}
                    className="flex-1 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-glow-amber/20"
                  >
                    <Wrench className={`w-3.5 h-3.5 ${repairingSegments ? 'animate-spin' : ''}`} />
                    <span>{repairingSegments ? t('sha256Modal.segmentsRepairing') : t('sha256Modal.segmentsRepairBtn')}</span>
                  </button>
                )}
              </div>

              {segmentsResult && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Total segments :</span>
                    <span className="font-mono font-bold text-slate-200">{segmentsResult.total_segments}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Segments valides :</span>
                    <span className="font-mono font-bold text-emerald-400">{segmentsResult.valid_segments}</span>
                  </div>

                  {segmentsResult.corrupted_segments.length === 0 ? (
                    <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-medium">
                      ✓ {t('sha256Modal.segmentsAllValid').replace('{total}', String(segmentsResult.total_segments))}
                    </div>
                  ) : (
                    <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 space-y-1 font-medium">
                      <div>
                        ⚠️ {t('sha256Modal.segmentsCorruptDetected')
                          .replace('{count}', String(segmentsResult.corrupted_segments.length))
                          .replace('{total}', String(segmentsResult.total_segments))}
                      </div>
                      <div className="text-[10px] font-mono text-rose-400">
                        Index corrompus : [{segmentsResult.corrupted_segments.join(', ')}]
                      </div>
                    </div>
                  )}
                </div>
              )}

              {segmentsMsg && (
                <div className="p-2.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 text-[11px]">
                  {segmentsMsg}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: MARK OF THE WEB (WINDOWS ADS ZONE.IDENTIFIER) */}
          {activeTab === 'motw' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 text-[11px] flex items-start gap-2.5">
                <Lock className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <p>{t('sha256Modal.motwNotice')}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">Statut NTFS Zone.Identifier :</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    motwApplied
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}>
                    {motwApplied ? t('sha256Modal.motwStatusApplied') : t('sha256Modal.motwStatusNone')}
                  </span>
                </div>

                <button
                  onClick={handleApplyMotw}
                  disabled={applyingMotw}
                  className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${applyingMotw ? 'animate-spin' : ''}`} />
                  <span>{applyingMotw ? t('sha256Modal.motwApplying') : t('sha256Modal.motwApplyBtn')}</span>
                </button>
              </div>

              {motwMsg && (
                <div className="p-2.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 text-[11px]">
                  {motwMsg}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
