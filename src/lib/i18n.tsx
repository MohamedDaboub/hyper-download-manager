import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'fr' | 'en';

export interface Translations {
  [key: string]: string | Translations;
}

export const translations: Record<Language, Record<string, any>> = {
  fr: {
    common: {
      ok: 'OK',
      cancel: 'Annuler',
      save: 'Enregistrer les paramètres',
      saving: 'Enregistrement en cours...',
      saved: 'Paramètres enregistrés !',
      close: 'Fermer',
      delete: 'Supprimer',
      remove: 'Retirer',
      edit: 'Modifier',
      test: 'Tester',
      copy: 'Copier',
      copied: 'Copié !',
      active: 'Actif',
      inactive: 'Inactif',
      loading: 'Chargement...',
      error: 'Erreur',
      success: 'Succès',
      refresh: 'Actualiser',
      browse: 'Parcourir...',
      unknown: 'Inconnu',
      remaining: 'restant',
      speed: 'Débit',
      eta: 'Temps restant',
      seconds: 'sec',
      minutes: 'min',
    },
    nav: {
      brandTitle: 'HYPER DM',
      brandSubtitle: 'Moteur Haute Performance Rust',
      sectionDownloads: 'Téléchargements',
      sectionDiscover: 'Système & Vision',
      all: 'Tous',
      downloading: 'En cours',
      paused: 'En pause',
      completed: 'Terminés',
      failed: 'Échecs',
      howItWorks: 'Comment ça marche',
      roadmap: 'Feuille de route (Roadmap)',
      globalSpeed: 'Débit global',
      localCapture: 'Capture locale',
      clipboard: 'Presse-papiers',
      settingsAndIntegrations: 'Paramètres & Intégrations',
    },
    topbar: {
      searchPlaceholder: 'Rechercher par nom de fichier ou URL...',
      portOpen: 'Ouvert',
      portClosed: 'Fermé',
      portTitle: 'Port local {port} : {status} (cliquer pour diagnostic)',
      speedLimitTitle: 'Limite globale de bande passante active : {speed}',
      speedLimitMax: 'Max : {speed}',
      nightScheduleTitle: 'Téléchargements programmés de {start} à {end}',
      instantSpeedTitle: 'Débit instantané : {speed} • Débit par minute : {speedMin} (Cliquer pour basculer)',
      activeCount: '({count} actif{plural})',
      stopAll: 'Arrêter tout ({count})',
      stopAllTitle: 'Arrêter / Mettre en pause immédiatement tous les téléchargements actifs',
      clipboardOn: 'Presse-papiers ON',
      clipboardOff: 'Presse-papiers OFF',
      clipboardActiveTitle: 'Surveillance du presse-papiers active (cliquer pour désactiver)',
      clipboardInactiveTitle: 'Activer la capture automatique depuis le presse-papiers',
      newDownload: 'Nouveau téléchargement',
      switchLang: 'Passer en anglais',
    },
    downloadList: {
      emptyTitle: 'Aucun téléchargement en cours',
      emptyDesc: 'Collez une URL HTTP ou HTTPS pour démarrer un téléchargement haute performance avec multi-flux et écriture directe sur disque.',
      addFirst: 'Ajouter votre premier téléchargement',
      noResults: 'Aucun résultat trouvé',
      noCategoryResults: 'Aucun téléchargement dans cette catégorie',
      noResultsDesc: 'Aucun fichier ne correspond à "{query}".',
      changeFilterDesc: 'Changez de filtre ou ajoutez un nouveau téléchargement.',
      downloadsCount: '{count} téléchargement{plural}',
      transferred: '{bytes} transférés',
      batchImportExport: 'Import / Export',
      batchTitle: 'Importer ou exporter des liens en masse (TXT / JSON)',
      resumeAll: 'Démarrer tout',
      resumeAllTitle: 'Reprendre tous les téléchargements en pause',
      stopAll: 'Arrêter tout ({count})',
      clearCompleted: 'Nettoyer terminés',
      clearCompletedTitle: 'Supprimer tous les téléchargements terminés de la liste',
      cancelAll: 'Annuler tout',
      cancelAllTitle: 'Annuler et supprimer tous les téléchargements en cours',
    },
    downloadCard: {
      activeStreams: '{count} flux actif{plural}',
      singleStream: 'Flux unique',
      sqliteCheckpoints: 'Checkpoints SQLite actifs',
      endgameMode: 'Mode Endgame',
      aimdControl: 'Régulation AIMD',
      workStealing: 'Work Stealing actif',
      resolvedBy: 'Résolu par : {id}',
      pause: 'Mettre en pause',
      resume: 'Reprendre',
      cancel: 'Annuler',
      delete: 'Supprimer',
      openFolder: 'Ouvrir le dossier',
      preview: 'Aperçu vidéo',
      sha256Verify: 'Vérifier SHA-256',
      extractArchive: 'Extraire l\'archive',
      antivirusScan: 'Analyser avec Antivirus',
      retrySingleStream: 'Réessayer en 1 flux',
      updateUrl: 'Actualiser l\'URL du lien',
      statusIdle: 'En attente',
      statusAnalyzing: 'Analyse...',
      statusQueued: 'En file d\'attente',
      statusDownloading: 'Téléchargement',
      statusPaused: 'En pause',
      statusCompleted: 'Terminé',
      statusFailed: 'Échec : {reason}',
      statusVerifyingHash: 'Vérification SHA-256...',
      statusCancelled: 'Annulé',
    },
    addModal: {
      title: 'Nouveau téléchargement haute performance',
      urlPlaceholder: 'https://exemple.com/gros-fichier.iso ou lien hébergeur / magnet / torrent...',
      pasteClipboard: 'Coller',
      analyze: 'Analyser',
      analyzing: 'Analyse en cours...',
      mirrorsMetalink: 'Miroirs redondants & Metalink (Multi-sources RFC 5854)',
      destinationFolder: 'DOSSIER DE DESTINATION',
      destinationPlaceholder: 'Chemin absolu de destination...',
      streamsLabel: 'NOMBRE DE FLUX PARALLÈLES :',
      sha256Label: 'EMPREINTE SHA-256 ATTENDUE (OPTIONNEL)',
      sha256Placeholder: 'e.g. e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      startImmediately: 'Démarrer le téléchargement immédiatement après l\'ajout',
      downloadBtn: 'Télécharger ({streams} flux)',
      downloadFolderBtn: 'Télécharger tout le dossier ({count} fichiers)',
      cancelBtn: 'Annuler',
      singleStreamBlocked: '(Bloqué à 1 : serveur incompatible)',
      http206Supported: 'Multi-flux HTTP 206 pris en charge',
      htmlWarningTitle: 'Avertissement : Page web HTML détectée (~50 Ko)',
      htmlWarningDesc: 'Le serveur ne renvoie pas le fichier binaire mais une page web. Si vous téléchargez depuis Google Drive (>100 Mo) ou un hébergeur, ceci est la page de confirmation.',
      folderContentTitle: 'Contenu du dossier partagé ({count} fichiers)',
    },
    settings: {
      title: 'Paramètres du gestionnaire',
      subtitle: 'Configuration réseau, sécurité, capture de liens et stockage',
      languageLabel: 'Langue de l\'application (Language)',
      languageDesc: 'Basculez l\'interface entre Français et Anglais instantanément.',
      generalSection: 'Général & Performances réseau',
      defaultStreams: 'Flux par défaut (1 à 64) :',
      defaultStreamsDesc: '8 flux offrent un excellent compromis entre débit et charge serveur.',
      maxActiveDownloads: 'Téléchargements simultanés max :',
      maxActiveDownloadsDesc: 'Les tâches suivantes sont mises en file d\'attente automatiquement.',
      destinationDir: 'Dossier de destination par défaut',
      globalSpeedLimit: 'Limite globale de bande passante (Ko/s) :',
      globalSpeedLimitDesc: '0 = aucune limitation. Exemple : 5000 pour brider à 5 Mo/s.',
      scheduleTitle: 'Planification nocturne des téléchargements',
      scheduleDesc: 'Télécharger uniquement pendant les heures creuses',
      postActionTitle: 'Action à la fin de tous les téléchargements :',
      soundTitle: 'Notification sonore à la fin d\'un téléchargement',
      apiSection: 'Serveur local & API v2.0 RESTful',
      apiDesc: 'Intégration d\'extensions Chrome/Firefox, scripts Python et compatibilité OpenAPI 3.0',
      openApiLink: 'Consulter la spécification OpenAPI 3.0 (/api/v2/openapi.json)',
      updatesSection: 'Mises à jour logicielles & Règles signées Ed25519',
    },
  },
  en: {
    common: {
      ok: 'OK',
      cancel: 'Cancel',
      save: 'Save Settings',
      saving: 'Saving settings...',
      saved: 'Settings saved!',
      close: 'Close',
      delete: 'Delete',
      remove: 'Remove',
      edit: 'Edit',
      test: 'Test',
      copy: 'Copy',
      copied: 'Copied!',
      active: 'Active',
      inactive: 'Inactive',
      loading: 'Loading...',
      error: 'Error',
      success: 'Success',
      refresh: 'Refresh',
      browse: 'Browse...',
      unknown: 'Unknown',
      remaining: 'remaining',
      speed: 'Speed',
      eta: 'ETA',
      seconds: 'sec',
      minutes: 'min',
    },
    nav: {
      brandTitle: 'HYPER DM',
      brandSubtitle: 'High Performance Rust Engine',
      sectionDownloads: 'Downloads',
      sectionDiscover: 'System & Vision',
      all: 'All',
      downloading: 'Downloading',
      paused: 'Paused',
      completed: 'Completed',
      failed: 'Failed',
      howItWorks: 'How it Works',
      roadmap: 'Roadmap & Milestones',
      globalSpeed: 'Global Speed',
      localCapture: 'Local Capture',
      clipboard: 'Clipboard',
      settingsAndIntegrations: 'Settings & Integrations',
    },
    topbar: {
      searchPlaceholder: 'Search by file name or URL...',
      portOpen: 'Open',
      portClosed: 'Closed',
      portTitle: 'Local port {port}: {status} (click for diagnostics)',
      speedLimitTitle: 'Global bandwidth limit active: {speed}',
      speedLimitMax: 'Max: {speed}',
      nightScheduleTitle: 'Scheduled downloads from {start} to {end}',
      instantSpeedTitle: 'Current speed: {speed} • Speed per minute: {speedMin} (Click to toggle)',
      activeCount: '({count} active)',
      stopAll: 'Stop All ({count})',
      stopAllTitle: 'Stop / Pause all active downloads immediately',
      clipboardOn: 'Clipboard ON',
      clipboardOff: 'Clipboard OFF',
      clipboardActiveTitle: 'Clipboard monitoring active (click to disable)',
      clipboardInactiveTitle: 'Enable automatic link capture from clipboard',
      newDownload: 'New Download',
      switchLang: 'Passer en français',
    },
    downloadList: {
      emptyTitle: 'No downloads in progress',
      emptyDesc: 'Paste an HTTP or HTTPS URL to start a high-performance download with multi-stream acceleration and direct-to-disk writing.',
      addFirst: 'Add your first download',
      noResults: 'No results found',
      noCategoryResults: 'No downloads in this category',
      noResultsDesc: 'No file matches "{query}".',
      changeFilterDesc: 'Switch categories or add a new download.',
      downloadsCount: '{count} download{plural}',
      transferred: '{bytes} transferred',
      batchImportExport: 'Import / Export',
      batchTitle: 'Bulk import or export links (TXT / JSON)',
      resumeAll: 'Resume All',
      resumeAllTitle: 'Resume all paused downloads',
      stopAll: 'Stop All ({count})',
      clearCompleted: 'Clear Completed',
      clearCompletedTitle: 'Remove all completed downloads from the list',
      cancelAll: 'Cancel All',
      cancelAllTitle: 'Cancel and discard all in-progress downloads',
    },
    downloadCard: {
      activeStreams: '{count} active stream{plural}',
      singleStream: 'Single stream',
      sqliteCheckpoints: 'SQLite Checkpoints active',
      endgameMode: 'Endgame Mode',
      aimdControl: 'AIMD Congestion Control',
      workStealing: 'Work Stealing active',
      resolvedBy: 'Resolved by: {id}',
      pause: 'Pause',
      resume: 'Resume',
      cancel: 'Cancel',
      delete: 'Delete',
      openFolder: 'Open Folder',
      preview: 'Video Preview',
      sha256Verify: 'Verify SHA-256',
      extractArchive: 'Extract Archive',
      antivirusScan: 'Scan with Antivirus',
      retrySingleStream: 'Retry in 1 stream',
      updateUrl: 'Update Link URL',
      statusIdle: 'Idle',
      statusAnalyzing: 'Analyzing...',
      statusQueued: 'Queued',
      statusDownloading: 'Downloading',
      statusPaused: 'Paused',
      statusCompleted: 'Completed',
      statusFailed: 'Failed: {reason}',
      statusVerifyingHash: 'Verifying SHA-256...',
      statusCancelled: 'Cancelled',
    },
    addModal: {
      title: 'New High-Performance Download',
      urlPlaceholder: 'https://example.com/big-file.iso or file host / magnet / torrent link...',
      pasteClipboard: 'Paste',
      analyze: 'Analyze',
      analyzing: 'Analyzing URL...',
      mirrorsMetalink: 'Redundant Mirrors & Metalink (RFC 5854 Multi-Source)',
      destinationFolder: 'DESTINATION FOLDER',
      destinationPlaceholder: 'Absolute destination directory path...',
      streamsLabel: 'NUMBER OF PARALLEL STREAMS:',
      sha256Label: 'EXPECTED SHA-256 CHECKSUM (OPTIONAL)',
      sha256Placeholder: 'e.g. e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      startImmediately: 'Start download immediately after adding',
      downloadBtn: 'Download ({streams} streams)',
      downloadFolderBtn: 'Download entire folder ({count} files)',
      cancelBtn: 'Cancel',
      singleStreamBlocked: '(Locked to 1: server incompatible)',
      http206Supported: 'Multi-stream HTTP 206 supported',
      htmlWarningTitle: 'Warning: HTML web page detected (~50 KB)',
      htmlWarningDesc: 'The server returned a web page instead of the binary file. If downloading from Google Drive (>100 MB) or a file host, this is likely a confirmation page.',
      folderContentTitle: 'Shared folder contents ({count} files)',
    },
    settings: {
      title: 'Download Manager Settings',
      subtitle: 'Network configuration, security, link capture and storage',
      languageLabel: 'Application Language (Langue)',
      languageDesc: 'Switch the user interface between French and English instantly.',
      generalSection: 'General & Network Performance',
      defaultStreams: 'Default parallel streams (1 to 64):',
      defaultStreamsDesc: '8 streams offer an optimal balance between throughput and server load.',
      maxActiveDownloads: 'Maximum simultaneous downloads:',
      maxActiveDownloadsDesc: 'Subsequent downloads will queue automatically.',
      destinationDir: 'Default destination folder',
      globalSpeedLimit: 'Global bandwidth limit (KB/s):',
      globalSpeedLimitDesc: '0 = unlimited. Example: 5000 to cap at 5 MB/s.',
      scheduleTitle: 'Nightly Download Scheduler',
      scheduleDesc: 'Only download during off-peak hours',
      postActionTitle: 'Action upon all downloads completing:',
      soundTitle: 'Audio notification on download completion',
      apiSection: 'Local Server & RESTful API v2.0',
      apiDesc: 'Browser extensions integration (Chrome/Firefox), Python scripts, and OpenAPI 3.0 compatibility',
      openApiLink: 'View OpenAPI 3.0 specification (/api/v2/openapi.json)',
      updatesSection: 'Software Updates & Ed25519-Signed Rules',
    },
  },
};

export function getNestedTranslation(obj: any, path: string): string | undefined {
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function translate(
  lang: Language,
  key: string,
  params?: Record<string, string | number>
): string {
  let template = getNestedTranslation(translations[lang], key);
  if (!template && lang !== 'fr') {
    template = getNestedTranslation(translations.fr, key);
  }
  if (!template) {
    return key;
  }

  if (params) {
    let result = template;
    for (const [pKey, pVal] of Object.entries(params)) {
      result = result.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
    }
    return result;
  }

  return template;
}

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType>({
  language: 'fr',
  setLanguage: () => {},
  t: (key: string, params?: Record<string, string | number>) => translate('fr', key, params),
});

export const I18nProvider: React.FC<{
  initialLanguage?: Language;
  onLanguageChange?: (lang: Language) => void;
  children: React.ReactNode;
}> = ({ initialLanguage, onLanguageChange, children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (initialLanguage) return initialLanguage;
    const stored = localStorage.getItem('hyper_dm_lang');
    return stored === 'en' || stored === 'fr' ? stored : 'fr';
  });

  useEffect(() => {
    if (initialLanguage && initialLanguage !== language) {
      setLanguageState(initialLanguage);
    }
  }, [initialLanguage]);

  const setLanguage = (newLang: Language) => {
    setLanguageState(newLang);
    localStorage.setItem('hyper_dm_lang', newLang);
    if (onLanguageChange) {
      onLanguageChange(newLang);
    }
  };

  const t = (key: string, params?: Record<string, string | number>) =>
    translate(language, key, params);

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
