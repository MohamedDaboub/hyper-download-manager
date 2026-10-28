import { describe, it, expect } from 'vitest';
import {
  formatBytes,
  formatSpeed,
  formatSpeedPerMin,
  formatDualSpeed,
  formatDuration,
  formatPercentage,
  getDomainFromUrl,
  getStatusText,
} from './formatters';

describe('formatters', () => {
  it('formats bytes properly in French locale', () => {
    expect(formatBytes(0)).toBe('0 o');
    expect(formatBytes(1024)).toBe('1,00 Ko');
    expect(formatBytes(1048576)).toBe('1,00 Mo');
    expect(formatBytes(8420000000)).toBe('7,84 Go');
    expect(formatBytes(12884901888)).toBe('12,00 Go');
    expect(formatBytes(null)).toBe('Taille inconnue');
  });

  it('formats speeds cleanly in seconds and minutes', () => {
    expect(formatSpeed(0)).toBe('0 o/s');
    expect(formatSpeed(84600000)).toBe('80,68 Mo/s');
    expect(formatSpeedPerMin(0)).toBe('0 o/min');
    // 1048576 bytes/s = 1 Mo/s -> * 60 = 60 Mo/min
    expect(formatSpeedPerMin(1048576)).toBe('60,00 Mo/min');
    expect(formatDualSpeed(1048576)).toBe('1,00 Mo/s • 60,00 Mo/min');
  });

  it('formats durations in human-readable French', () => {
    expect(formatDuration(null)).toBe('Calcul en cours');
    expect(formatDuration(0)).toBe('Calcul en cours');
    expect(formatDuration(43)).toBe('Environ 43 secondes restantes');
    expect(formatDuration(125)).toBe('Environ 2 min 5s restantes');
    expect(formatDuration(3665)).toBe('Environ 1 h 1m restante');
  });

  it('formats percentages', () => {
    expect(formatPercentage(702, 1000)).toBe('70,2 %');
    expect(formatPercentage(0, 100)).toBe('0,0 %');
    expect(formatPercentage(100, 100)).toBe('100,0 %');
    expect(formatPercentage(50, 0)).toBe('0,0 %');
  });

  it('extracts domain names safely', () => {
    expect(getDomainFromUrl('https://releases.ubuntu.com/24.04/ubuntu.iso')).toBe('releases.ubuntu.com');
    expect(getDomainFromUrl('http://127.0.0.1:8080/data')).toBe('127.0.0.1');
    expect(getDomainFromUrl('malformed-url')).toBe('malformed-url');
  });

  it('provides localized status text', () => {
    expect(getStatusText('downloading')).toBe('Téléchargement');
    expect(getStatusText('paused')).toBe('En pause');
    expect(getStatusText('completed')).toBe('Terminé');
    expect(getStatusText({ failed: { reason: '404 Not Found' } })).toBe('Échec : 404 Not Found');
  });
});
