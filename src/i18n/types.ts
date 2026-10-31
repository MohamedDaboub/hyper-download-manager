export type Language = 'fr' | 'en' | 'es';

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
  [section: string]: Record<string, any> | undefined;
}
