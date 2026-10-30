export type Language = 'fr' | 'en';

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
  [section: string]: Record<string, any>;
}
