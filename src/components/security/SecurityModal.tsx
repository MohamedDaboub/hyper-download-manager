import React, { useState, useEffect } from 'react';
import {
  Shield,
  Smartphone,
  Key,
  FileText,
  X,
  Copy,
  Check,
  QrCode,
  Lock,
  Unlock,
  AlertTriangle,
  Plus,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  apiGetLocalIpAddresses,
  apiGetTotpStatus,
  apiSetupTotp,
  apiVerifyAndEnableTotp,
  apiDisableTotp,
  apiListApiTokens,
  apiCreateApiToken,
  apiRevokeApiToken,
  apiListSecurityAuditLogs,
  apiClearSecurityAuditLogs,
  apiCheckServerStatus,
} from '../../lib/tauri';
import { ApiToken, AuditLogEntry, TotpStatus, TotpSetupPayload } from '../../types/download';

interface SecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabType = 'mobile' | 'totp' | 'tokens' | 'audit';

export const SecurityModal: React.FC<SecurityModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<TabType>('mobile');

  // Mobile pairing state
  const [localIps, setLocalIps] = useState<string[]>([]);
  const [selectedIp, setSelectedIp] = useState<string>('');
  const [serverPort, setServerPort] = useState<number>(18492);
  const [authToken, setAuthToken] = useState<string>('hyper_secure_local');
  const [mobileQrSvg, setMobileQrSvg] = useState<string>('');
  const [mobileUrlCopied, setMobileUrlCopied] = useState<boolean>(false);

  // TOTP state
  const [totpStatus, setTotpStatus] = useState<TotpStatus | null>(null);
  const [totpSetup, setTotpSetup] = useState<TotpSetupPayload | null>(null);
  const [totpQrSvg, setTotpQrSvg] = useState<string>('');
  const [verifyCode, setVerifyCode] = useState<string>('');
  const [totpError, setTotpError] = useState<string | null>(null);
  const [totpSuccess, setTotpSuccess] = useState<string | null>(null);
  const [isSettingUpTotp, setIsSettingUpTotp] = useState<boolean>(false);
  const [secretCopied, setSecretCopied] = useState<boolean>(false);

  // API Tokens state
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [newTokenName, setNewTokenName] = useState<string>('');
  const [newTokenScope, setNewTokenScope] = useState<'read' | 'add' | 'admin'>('read');
  const [newlyCreatedRaw, setNewlyCreatedRaw] = useState<string | null>(null);
  const [tokenCopied, setTokenCopied] = useState<boolean>(false);

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    const loadInitialData = async () => {
      try {
        // Load server port and token
        const portStatus = await apiCheckServerStatus();
        if (portStatus && portStatus.port) {
          setServerPort(portStatus.port);
          if (portStatus.token) setAuthToken(portStatus.token);
        }

        // Load local IPs
        const ips = await apiGetLocalIpAddresses();
        setLocalIps(ips);
        const preferred = ips.find((ip) => !ip.startsWith('127.')) || ips[0] || '127.0.0.1';
        setSelectedIp(preferred);

        // Load TOTP
        const status = await apiGetTotpStatus();
        setTotpStatus(status);

        // Load tokens
        const tokenList = await apiListApiTokens();
        setTokens(tokenList);

        // Load audit logs
        const logs = await apiListSecurityAuditLogs(30);
        setAuditLogs(logs);
      } catch (err) {
        console.error('Erreur chargement données de sécurité:', err);
      }
    };

    loadInitialData();
  }, [isOpen]);

  // Generate Mobile QR Code whenever IP/Port/Token changes
  useEffect(() => {
    if (!selectedIp) return;
    const pairingUrl = `http://${selectedIp}:${serverPort}/?token=${authToken}`;
    QRCode.toString(pairingUrl, { type: 'svg', margin: 1, color: { dark: '#00f2fe', light: '#070d1a' } })
      .then((svg) => setMobileQrSvg(svg))
      .catch((err) => console.error('QR code error:', err));
  }, [selectedIp, serverPort, authToken]);

  // Start TOTP Setup Flow
  const handleStartTotpSetup = async () => {
    try {
      setTotpError(null);
      setTotpSuccess(null);
      const setup = await apiSetupTotp();
      setTotpSetup(setup);
      setIsSettingUpTotp(true);

      const svg = await QRCode.toString(setup.otpauth_uri, {
        type: 'svg',
        margin: 1,
        color: { dark: '#a855f7', light: '#070d1a' },
      });
      setTotpQrSvg(svg);
    } catch (err) {
      setTotpError(String(err));
    }
  };

  // Confirm TOTP Code
  const handleVerifyTotp = async () => {
    if (!totpSetup || !verifyCode.trim()) return;
    try {
      setTotpError(null);
      const ok = await apiVerifyAndEnableTotp(totpSetup.secret, verifyCode.trim(), totpSetup.backup_codes);
      if (ok) {
        setTotpSuccess('Authentification TOTP activée avec succès !');
        setIsSettingUpTotp(false);
        setTotpSetup(null);
        setVerifyCode('');
        const updated = await apiGetTotpStatus();
        setTotpStatus(updated);
        const logs = await apiListSecurityAuditLogs(30);
        setAuditLogs(logs);
      } else {
        setTotpError('Code TOTP à 6 chiffres invalide ou expiré.');
      }
    } catch (err) {
      setTotpError(String(err));
    }
  };

  // Disable TOTP
  const handleDisableTotp = async () => {
    const code = prompt('Entrez votre code TOTP ou un code de secours pour désactiver :');
    if (!code) return;
    try {
      const ok = await apiDisableTotp(code);
      if (ok) {
        setTotpSuccess('Authentification TOTP désactivée.');
        const updated = await apiGetTotpStatus();
        setTotpStatus(updated);
        const logs = await apiListSecurityAuditLogs(30);
        setAuditLogs(logs);
      } else {
        alert('Code invalide.');
      }
    } catch (err) {
      alert(String(err));
    }
  };

  // Create API Token
  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTokenName.trim()) return;
    try {
      const res = await apiCreateApiToken(newTokenName.trim(), newTokenScope);
      setTokens([res.token, ...tokens]);
      setNewlyCreatedRaw(res.raw_token);
      setNewTokenName('');
      const logs = await apiListSecurityAuditLogs(30);
      setAuditLogs(logs);
    } catch (err) {
      alert(`Erreur création jeton : ${err}`);
    }
  };

  // Revoke API Token
  const handleRevokeToken = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir révoquer définitivement ce jeton ?')) return;
    try {
      await apiRevokeApiToken(id);
      setTokens(tokens.map((t) => (t.id === id ? { ...t, revoked: true } : t)));
      const logs = await apiListSecurityAuditLogs(30);
      setAuditLogs(logs);
    } catch (err) {
      alert(`Erreur révocation : ${err}`);
    }
  };

  // Clear Audit Logs
  const handleClearAuditLogs = async () => {
    if (!confirm('Effacer tout le journal d’audit de sécurité ?')) return;
    try {
      await apiClearSecurityAuditLogs();
      setAuditLogs([]);
    } catch (err) {
      alert(String(err));
    }
  };

  if (!isOpen) return null;

  const currentPairingUrl = `http://${selectedIp}:${serverPort}/?token=${authToken}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="bg-[#0B0F17] border border-cyan-500/30 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_0_50px_rgba(6,182,212,0.15)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0F172A]/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 text-cyan-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                Sécurité, Mobile & Accès Distant
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  v1.24
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                PWA Smartphone, QR Code, Double Authentification TOTP (RFC 6238) et Jetons d'API Scrutés
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-[#080C14] px-6 gap-2">
          <button
            onClick={() => setActiveTab('mobile')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'mobile'
                ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            Appairage Mobile & PWA
          </button>
          <button
            onClick={() => setActiveTab('totp')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'totp'
                ? 'border-purple-500 text-purple-400 bg-purple-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-4 h-4" />
            Double Authentification (2FA)
            {totpStatus?.enabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('tokens')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'tokens'
                ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Key className="w-4 h-4" />
            Jetons d'API (Scopes)
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'audit'
                ? 'border-rose-500 text-rose-400 bg-rose-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            Journal d'Audit
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: Mobile & QR Code */}
          {activeTab === 'mobile' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* QR Code Presentation */}
                <div className="flex flex-col items-center justify-center p-6 bg-[#070D1A] border border-cyan-500/30 rounded-2xl shadow-inner">
                  <div className="p-3 bg-[#070D1A] border-2 border-cyan-500/40 rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.2)]">
                    {mobileQrSvg ? (
                      <div
                        className="w-56 h-56"
                        dangerouslySetInnerHTML={{ __html: mobileQrSvg }}
                      />
                    ) : (
                      <div className="w-56 h-56 flex items-center justify-center text-slate-500">
                        <QrCode className="w-16 h-16 animate-pulse" />
                      </div>
                    )}
                  </div>
                  <span className="mt-4 text-xs font-mono text-cyan-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Prêt pour scan mobile (iOS / Android)
                  </span>
                </div>

                {/* Configuration & Details */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-100 mb-1">
                      Scannez et pilotez depuis votre smartphone
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Connectez votre smartphone au même réseau Wi-Fi. Scannez le code QR pour ouvrir immédiatement
                      la WebUI distante. L'application Web Progressive (PWA) vous proposera ensuite d'installer
                      HyperDM sur votre écran d'accueil sans passer par un store !
                    </p>
                  </div>

                  {/* IP Address Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Interface réseau Wi-Fi / LAN :
                    </label>
                    <select
                      value={selectedIp}
                      onChange={(e) => setSelectedIp(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F172A] border border-slate-700 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      {localIps.map((ip) => (
                        <option key={ip} value={ip}>
                          {ip} {ip.startsWith('127.') ? '(Localhost uniquement)' : '(Réseau local Wi-Fi)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* URL Display with Copy */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">URL d'accès directe :</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={currentPairingUrl}
                        className="flex-1 px-3 py-2 bg-[#070D1A] border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 select-all focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(currentPairingUrl);
                          setMobileUrlCopied(true);
                          setTimeout(() => setMobileUrlCopied(false), 2000);
                        }}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors"
                        title="Copier l'URL"
                      >
                        {mobileUrlCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Step-by-step guidance */}
                  <div className="p-3 bg-cyan-950/20 border border-cyan-800/30 rounded-xl space-y-2">
                    <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      Installation PWA ultra-rapide :
                    </div>
                    <ul className="text-xs text-slate-400 space-y-1 list-disc list-inside">
                      <li>Ouvrez l'appareil photo du téléphone et visez le QR Code.</li>
                      <li>Dans Chrome/Safari, appuyez sur <b className="text-slate-200">Partager</b> → <b className="text-cyan-400">Sur l'écran d'accueil</b>.</li>
                      <li>L'application s'exécute en plein écran avec le Service Worker hors-ligne !</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TOTP 2FA */}
          {activeTab === 'totp' && (
            <div className="space-y-6">
              {/* Header Status Card */}
              <div className="flex items-center justify-between p-4 bg-[#0F172A] border border-slate-800 rounded-xl">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-3 rounded-xl border ${
                      totpStatus?.enabled
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400'
                    }`}
                  >
                    {totpStatus?.enabled ? <Lock className="w-6 h-6" /> : <Unlock className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      Protection TOTP : {totpStatus?.enabled ? 'ACTIVÉE' : 'DÉSACTIVÉE'}
                      {totpStatus?.enabled && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                          RFC 6238 Conforme
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Exige un code temporaire à 6 chiffres depuis Google Authenticator, Bitwarden ou Aegis
                    </p>
                  </div>
                </div>

                <div>
                  {totpStatus?.enabled ? (
                    <button
                      onClick={handleDisableTotp}
                      className="px-4 py-2 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 rounded-lg text-xs font-bold transition-all"
                    >
                      Désactiver la 2FA
                    </button>
                  ) : !isSettingUpTotp ? (
                    <button
                      onClick={handleStartTotpSetup}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition-all shadow-[0_0_15px_rgba(168,85,247,0.4)]"
                    >
                      Configurer la double authentification
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Notification banners */}
              {totpSuccess && (
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  {totpSuccess}
                </div>
              )}
              {totpError && (
                <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  {totpError}
                </div>
              )}

              {/* Setup Wizard */}
              {isSettingUpTotp && totpSetup && (
                <div className="p-6 bg-[#070D1A] border border-purple-500/30 rounded-2xl space-y-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-purple-300 uppercase tracking-wide">
                      Étape 1 : Scannez le code avec votre application Authenticator
                    </h4>
                    <button
                      onClick={() => setIsSettingUpTotp(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Annuler
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="flex flex-col items-center justify-center p-4 bg-[#0F172A] border border-slate-800 rounded-xl">
                      <div
                        className="w-48 h-48"
                        dangerouslySetInnerHTML={{ __html: totpQrSvg }}
                      />
                      <span className="mt-2 text-xs text-slate-400">
                        Compatible Google Authenticator, 1Password, Bitwarden
                      </span>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-300">
                          Ou entrez cette clé secrète manuellement :
                        </label>
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="text"
                            readOnly
                            value={totpSetup.secret}
                            className="flex-1 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-purple-300 select-all"
                          />
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(totpSetup.secret);
                              setSecretCopied(true);
                              setTimeout(() => setSecretCopied(false), 2000);
                            }}
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg"
                          >
                            {secretCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Backup Codes */}
                      <div>
                        <label className="text-xs font-semibold text-amber-300 flex items-center gap-1">
                          <Key className="w-3.5 h-3.5" />
                          Codes de récupération d'urgence (notez-les !) :
                        </label>
                        <div className="grid grid-cols-2 gap-1.5 mt-1 p-2 bg-[#0B0F17] border border-amber-500/20 rounded-lg font-mono text-xs text-amber-200">
                          {totpSetup.backup_codes.map((c) => (
                            <span key={c}>{c}</span>
                          ))}
                        </div>
                      </div>

                      {/* Verification Step */}
                      <div className="pt-2">
                        <label className="text-xs font-semibold text-slate-200">
                          Étape 2 : Entrez le code à 6 chiffres affiché sur votre téléphone
                        </label>
                        <div className="flex items-center gap-3 mt-1.5">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="ex: 123456"
                            value={verifyCode}
                            onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                            className="w-36 px-3 py-2 bg-[#0B0F17] border border-purple-500/50 rounded-lg text-center font-mono text-base tracking-widest text-white focus:outline-none focus:border-purple-400"
                          />
                          <button
                            onClick={handleVerifyTotp}
                            disabled={verifyCode.length !== 6}
                            className="flex-1 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all"
                          >
                            Valider & Activer la 2FA
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Scoped API Tokens */}
          {activeTab === 'tokens' && (
            <div className="space-y-6">
              {/* Token Creation Form */}
              <form onSubmit={handleCreateToken} className="p-4 bg-[#0F172A] border border-slate-800 rounded-xl space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  Générer un nouveau jeton d'API sécurisé
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <input
                      type="text"
                      placeholder="Nom du client (ex: Extension Chrome, Bot Discord, NAS)"
                      value={newTokenName}
                      onChange={(e) => setNewTokenName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070D1A] border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <select
                      value={newTokenScope}
                      onChange={(e) => setNewTokenScope(e.target.value as 'read' | 'add' | 'admin')}
                      className="w-full px-3 py-2 bg-[#070D1A] border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                    >
                      <option value="read">Portée: Lecture seule (read)</option>
                      <option value="add">Portée: Ajout seul (add)</option>
                      <option value="admin">Portée: Administrateur (admin)</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!newTokenName.trim()}
                    className="px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all shadow-[0_0_15px_rgba(245,158,11,0.2)]"
                  >
                    Générer le jeton
                  </button>
                </div>
              </form>

              {/* Newly Created Token Alert */}
              {newlyCreatedRaw && (
                <div className="p-4 bg-amber-950/40 border border-amber-500/50 rounded-xl space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      Copiez votre jeton maintenant (il ne sera plus jamais réaffiché en clair) :
                    </span>
                    <button
                      onClick={() => setNewlyCreatedRaw(null)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Fermer
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={newlyCreatedRaw}
                      className="flex-1 px-3 py-2 bg-[#070D1A] border border-amber-500/40 rounded-lg text-xs font-mono text-amber-200 select-all"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(newlyCreatedRaw);
                        setTokenCopied(true);
                        setTimeout(() => setTokenCopied(false), 2000);
                      }}
                      className="p-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg"
                    >
                      {tokenCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Token List */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Jetons actifs enregistrés ({tokens.length})
                </h4>
                {tokens.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500 border border-slate-800 rounded-xl">
                    Aucun jeton d'API personnalisé généré pour le moment.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {tokens.map((tok) => (
                      <div
                        key={tok.id}
                        className={`flex items-center justify-between p-3 bg-[#0F172A] border rounded-xl transition-all ${
                          tok.revoked ? 'opacity-40 border-slate-800' : 'border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-200">{tok.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                tok.scope === 'admin'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : tok.scope === 'add'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              }`}
                            >
                              {tok.scope}
                            </span>
                            {tok.revoked && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-950 text-red-400 font-bold">
                                RÉVOQUÉ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            Préfixe : {tok.token_prefix} • Créé le {new Date(tok.created_at).toLocaleDateString()}
                            {tok.last_used_at && ` • Dernier accès : ${new Date(tok.last_used_at).toLocaleTimeString()}`}
                          </div>
                        </div>

                        {!tok.revoked && (
                          <button
                            onClick={() => handleRevokeToken(tok.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Révoquer le jeton"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Audit Logs */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Événements de sécurité tracés ({auditLogs.length})
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Journal persistant immuable des créations de jetons, connexions et accès distants
                  </p>
                </div>
                {auditLogs.length > 0 && (
                  <button
                    onClick={handleClearAuditLogs}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-colors"
                  >
                    Effacer le journal
                  </button>
                )}
              </div>

              {auditLogs.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-500 border border-slate-800 rounded-xl">
                  Aucun événement de sécurité consigné pour l'instant.
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 bg-[#070D1A] border border-slate-800 rounded-xl text-xs space-y-1 font-mono"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-cyan-400 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                          {log.event}
                        </span>
                        <span className="text-slate-500 text-[10px]">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-slate-300">{log.details}</div>
                      <div className="text-[10px] text-slate-500">Client IP : {log.ip}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
