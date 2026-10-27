import { useEffect, useRef } from 'react';

interface UseClipboardMonitorProps {
  enabled: boolean;
  onUrlDetected: (url: string) => void;
}

export function useClipboardMonitor({ enabled, onUrlDetected }: UseClipboardMonitorProps) {
  const lastCapturedRef = useRef<string>('');

  useEffect(() => {
    if (!enabled) return;

    const checkClipboard = async () => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.readText) return;
        const text = await navigator.clipboard.readText();
        const trimmed = text.trim();

        // Strictly check for valid HTTP / HTTPS url
        if (
          (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
          trimmed !== lastCapturedRef.current
        ) {
          // Check if it looks like a valid downloadable resource URL
          try {
            new URL(trimmed);
            lastCapturedRef.current = trimmed;
            onUrlDetected(trimmed);
          } catch {
            // Not a valid URL
          }
        }
      } catch {
        // Clipboard read permission might not be granted yet or window blurred
      }
    };

    // Check when window gains focus
    const handleFocus = () => {
      checkClipboard();
    };

    window.addEventListener('focus', handleFocus);

    // Periodic check every 2 seconds while app is active
    const interval = setInterval(checkClipboard, 2000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [enabled, onUrlDetected]);
}
