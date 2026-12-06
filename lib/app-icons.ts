import type { Metadata } from 'next';

/** Versioned URLs refresh icons without changing installed app identities. */
export function appIcons(app: 'verwaltung' | 'fahrlehrer' | 'schueler'): Metadata['icons'] {
  const base = `/assets/app-icons/${app === 'fahrlehrer' ? 'v4' : 'v3'}/${app}`; // v4: Fahrlehrer-Symbol in Rot
  return {
    icon: [
      { url: `${base}.svg`, type: 'image/svg+xml' },
      { url: `${base}-32.png`, sizes: '32x32', type: 'image/png' },
      { url: `${base}-192.png`, sizes: '192x192', type: 'image/png' },
    ],
    shortcut: [{ url: `${base}-32.png`, type: 'image/png' }],
    apple: [{ url: `${base}-180.png`, sizes: '180x180', type: 'image/png' }],
  };
}
