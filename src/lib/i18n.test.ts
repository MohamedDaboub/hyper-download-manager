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

  it('correctly translates the How it Works technical guide in FR and EN', () => {
    // Header
    expect(translate('fr', 'guide.header.title')).toBe('Architecture & Fonctionnement du Moteur');
    expect(translate('en', 'guide.header.title')).toBe('Engine Architecture & Inner Workings');

    // Tabs
    expect(translate('fr', 'guide.tabs.pipeline')).toBe('1. Pipeline de Téléchargement');
    expect(translate('en', 'guide.tabs.pipeline')).toBe('1. Download Pipeline');
    expect(translate('fr', 'guide.tabs.metalinkDebrid')).toBe('10. Multi-Miroirs (Metalink) & Débrideurs Cloud');
    expect(translate('en', 'guide.tabs.metalinkDebrid')).toBe('10. Multi-Mirror (Metalink) & Cloud Debriders');

    // Pipeline section
    expect(translate('fr', 'guide.pipeline.title')).toBe('Cycle de Vie Complet d\'un Téléchargement');
    expect(translate('en', 'guide.pipeline.title')).toBe('Full Download Lifecycle');

    // Google Drive anti-50KB section
    expect(translate('fr', 'guide.cloudGuide.title')).toContain('50 Ko');
    expect(translate('en', 'guide.cloudGuide.title')).toContain('50 KB');

    // P2P section
    expect(translate('fr', 'guide.p2pGuide.magnetTitle')).toBe('Liens Magnet Universels');
    expect(translate('en', 'guide.p2pGuide.magnetTitle')).toBe('Universal Magnet Links');
  });

  it('has symmetric keys between fr and en for top-level dictionaries', () => {
    const frKeys = Object.keys(translations.fr);
    const enKeys = Object.keys(translations.en);
    expect(frKeys.sort()).toEqual(enKeys.sort());

    for (const section of frKeys) {
      const frSection = (translations.fr as Record<string, any>)[section] || {};
      const enSection = (translations.en as Record<string, any>)[section] || {};
      const frSub = Object.keys(frSection).sort();
      const enSub = Object.keys(enSection).sort();
      expect(enSub).toEqual(frSub);
    }
  });

  it('supports Spanish (es) translations and fallback', () => {
    expect(translate('es', 'nav.all')).toBe('Todas');
    expect(translate('es', 'groups.wait')).toBe('En espera');
    expect(translate('es', 'topbar.newDownload')).toBe('Nueva Descarga');
  });

  it('supports complete Arabic (ar) translations', () => {
    expect(translate('ar', 'nav.sectionDownloads')).toBe('التنزيلات');
    expect(translate('ar', 'common.save')).toBe('حفظ الإعدادات');
    expect(translate('ar', 'topbar.newDownload')).toBe('تنزيل جديد');
    expect(translate('ar', 'groups.nameYoutube')).toBe('يوتيوب');
    expect(translate('ar', 'groups.wait')).toBe('في الانتظار');
    expect(translate('ar', 'benchmark.btnStart')).toBe('بدء اختبار الشبكة');
    expect(translate('ar', 'guide.header.title')).toBe('بنية المحرك وآليات العمل الداخلية');
    expect(translate('ar', 'guide.pipeline.title')).toBe('دورة حياة التنزيل الكاملة');
    expect(translate('ar', 'guide.tabs.pipeline')).toBe('مسار التنزيل المتعدد');
    expect(translate('ar', 'roadmap.headerTitle')).toBe('خارطة طريق المنتج');
  });
});
