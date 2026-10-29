import { describe, it, expect } from 'vitest';
import { translate, translations } from './i18n';

describe('i18n internationalization module', () => {
  it('correctly retrieves French and English keys', () => {
    expect(translate('fr', 'nav.sectionDownloads')).toBe('Téléchargements');
    expect(translate('en', 'nav.sectionDownloads')).toBe('Downloads');
  });

  it('handles interpolation parameters correctly', () => {
    expect(translate('fr', 'topbar.speedLimitMax', { speed: '5.0 Mo/s' })).toBe('Max : 5.0 Mo/s');
    expect(translate('en', 'topbar.speedLimitMax', { speed: '5.0 MB/s' })).toBe('Max: 5.0 MB/s');
  });

  it('interpolates plural and numeric values', () => {
    const fr = translate('fr', 'downloadCard.activeStreams', { count: 8, plural: 's' });
    expect(fr).toBe('8 flux actifs');

    const en = translate('en', 'downloadCard.activeStreams', { count: 8, plural: 's' });
    expect(en).toBe('8 active streams');
  });

  it('falls back to French if English key is missing or key itself if neither exists', () => {
    expect(translate('en', 'nonexistent.key.xyz')).toBe('nonexistent.key.xyz');
  });

  it('has symmetric keys between fr and en for top-level dictionaries', () => {
    const frKeys = Object.keys(translations.fr);
    const enKeys = Object.keys(translations.en);
    expect(frKeys.sort()).toEqual(enKeys.sort());

    for (const section of frKeys) {
      const frSub = Object.keys(translations.fr[section]).sort();
      const enSub = Object.keys(translations.en[section]).sort();
      expect(enSub).toEqual(frSub);
    }
  });
});
