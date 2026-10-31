import { DownloadStatus } from '../types/download';
import { Language } from '../i18n/types';

export function formatBytes(bytes: number | null | undefined, decimals = 2): string {
  if (bytes === null || bytes === undefined || isNaN(bytes)) return 'Taille inconnue';
  if (bytes === 0) return '0 o';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const safeI = Math.min(i, sizes.length - 1);
  const val = (bytes / Math.pow(k, safeI)).toFixed(dm).replace('.', ',');

  return `${val} ${sizes[safeI]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 o/s';
  return `${formatBytes(bytesPerSec)}/s`;
}

/**
 * Formats speed in bytes per minute: e.g. "870,00 Mo/min"
 * (calculates speed per minute: bytesPerSec * 60)
 */
export function formatSpeedPerMin(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 o/min';
  const bytesPerMin = bytesPerSec * 60;
  return `${formatBytes(bytesPerMin)}/min`;
}

/**
 * Formats dual speed in both seconds and minutes:
 * e.g. "14,50 Mo/s • 870,00 Mo/min"
 */
export function formatDualSpeed(bytesPerSec: number, separator = ' • '): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 o/s';
  const sec = formatSpeed(bytesPerSec);
  const min = formatSpeedPerMin(bytesPerSec);
  return `${sec}${separator}${min}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !isFinite(seconds) || seconds <= 0) {
    return 'Calcul en cours';
  }

  const sec = Math.round(seconds);
  if (sec < 60) {
    return `Environ ${sec} seconde${sec > 1 ? 's' : ''} restante${sec > 1 ? 's' : ''}`;
  }

  const mins = Math.floor(sec / 60);
  const remainingSec = sec % 60;
  if (mins < 60) {
    return `Environ ${mins} min ${remainingSec > 0 ? `${remainingSec}s` : ''} restante${mins > 1 ? 's' : ''}`;
  }

  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `Environ ${hours} h ${remainingMins > 0 ? `${remainingMins}m` : ''} restante${hours > 1 ? 's' : ''}`;
}

export function formatPercentage(downloaded: number, total: number | null | undefined): string {
  if (!total || total <= 0) return '0,0 %';
  const pct = Math.min(100, (downloaded / total) * 100);
  return `${pct.toFixed(1).replace('.', ',')} %`;
}

export function getStatusText(status: DownloadStatus, lang: Language = 'fr'): string {
  if (lang === 'ar') {
    if (typeof status === 'string') {
      switch (status) {
        case 'idle':
          return 'خامل';
        case 'analyzing':
          return 'جار التحليل';
        case 'queued':
          return 'في قائمة الانتظار';
        case 'downloading':
          return 'جار التحميل';
        case 'paused':
          return 'متوقف مؤقتاً';
        case 'completed':
          return 'مكتمل';
        case 'verifying_sha256':
          return 'التحقق من SHA-256';
        case 'cancelled':
          return 'ملغى';
      }
    } else if ('failed' in status) {
      return `فشل: ${status.failed.reason}`;
    }
    return 'غير معروف';
  }

  if (lang === 'es') {
    if (typeof status === 'string') {
      switch (status) {
        case 'idle':
          return 'En espera';
        case 'analyzing':
          return 'Analizando';
        case 'queued':
          return 'En cola';
        case 'downloading':
          return 'Descargando';
        case 'paused':
          return 'En pausa';
        case 'completed':
          return 'Completado';
        case 'verifying_sha256':
          return 'Verificando SHA-256';
        case 'cancelled':
          return 'Cancelado';
      }
    } else if ('failed' in status) {
      return `Error: ${status.failed.reason}`;
    }
    return 'Desconocido';
  }

  if (lang === 'en') {
    if (typeof status === 'string') {
      switch (status) {
        case 'idle':
          return 'Idle';
        case 'analyzing':
          return 'Analyzing';
        case 'queued':
          return 'Queued';
        case 'downloading':
          return 'Downloading';
        case 'paused':
          return 'Paused';
        case 'completed':
          return 'Completed';
        case 'verifying_sha256':
          return 'Verifying SHA-256';
        case 'cancelled':
          return 'Cancelled';
      }
    } else if ('failed' in status) {
      return `Failed: ${status.failed.reason}`;
    }
    return 'Unknown';
  }

  if (typeof status === 'string') {
    switch (status) {
      case 'idle':
        return 'En attente';
      case 'analyzing':
        return 'Analyse en cours';
      case 'queued':
        return 'En file d\'attente';
      case 'downloading':
        return 'Téléchargement';
      case 'paused':
        return 'En pause';
      case 'completed':
        return 'Terminé';
      case 'verifying_sha256':
        return 'Vérification SHA-256';
      case 'cancelled':
        return 'Annulé';
    }
  } else if ('failed' in status) {
    return `Échec : ${status.failed.reason}`;
  }
  return 'Inconnu';
}

export function getDomainFromUrl(urlStr: string): string {
  try {
    const url = new URL(urlStr);
    return url.hostname;
  } catch {
    return urlStr;
  }
}
