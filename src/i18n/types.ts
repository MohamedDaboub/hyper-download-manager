export type Language =
  | 'fr'
  | 'en'
  | 'es'
  | 'pt'
  | 'de'
  | 'it'
  | 'zh'
  | 'ja'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'bn';

export interface LanguageOption {
  code: Language;
  name: string; // Native name
  englishName: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', englishName: 'English' },
  { code: 'fr', name: 'Français', englishName: 'French' },
  { code: 'es', name: 'Español', englishName: 'Spanish' },
  { code: 'pt', name: 'Português', englishName: 'Portuguese' },
  { code: 'zh', name: '中文', englishName: 'Chinese' },
  { code: 'hi', name: 'हिन्दी', englishName: 'Hindi' },
  { code: 'ar', name: 'العربية', englishName: 'Arabic' },
  { code: 'bn', name: 'বাংলা', englishName: 'Bengali' },
  { code: 'ru', name: 'Русский', englishName: 'Russian' },
  { code: 'de', name: 'Deutsch', englishName: 'German' },
  { code: 'it', name: 'Italiano', englishName: 'Italian' },
  { code: 'ja', name: '日本語', englishName: 'Japanese' },
];

export interface Translations {
  common: Record<string, string>;
  nav: Record<string, string>;
  topbar: Record<string, string>;
  downloadList: Record<string, string>;
  downloadCard: Record<string, string>;
  addModal: Record<string, string>;
  videoPreview: Record<string, string>;
  sha256Modal: Record<string, string>;
  updateUrlModal: Record<string, string>;
  batchModal: Record<string, string>;
  diagnosticModal: Record<string, string>;
  downloadDetail: Record<string, string>;
  settings: Record<string, string>;
  systemResilience: Record<string, string>;
  guide: Record<string, any>;
  groups?: Record<string, any>;
  roadmap?: Record<string, any>;
  securityModal?: Record<string, any>;
  observabilityModal?: Record<string, any>;
  supplyChainModal?: Record<string, any>;
  torrentSwarmModal?: Record<string, any>;
  automation?: Record<string, any>;
  extensionSnippetModal?: Record<string, any>;
  segmentGrid?: Record<string, any>;
  floatingWidget?: Record<string, any>;
  onboarding?: Record<string, any>;
  commandPalette?: Record<string, any>;
  benchmark?: Record<string, any>;
  [section: string]: Record<string, any> | undefined;
}
