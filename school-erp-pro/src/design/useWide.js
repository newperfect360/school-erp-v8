import { useSyncExternalStore } from 'react';
// True on tablets and computers; phones get cards instead of wide tables.
const query = () => window.matchMedia('(min-width: 701px)');
const subscribe = callback => { const media = query(); media.addEventListener('change', callback); return () => media.removeEventListener('change', callback); };
export default function useWide() { return useSyncExternalStore(subscribe, () => query().matches, () => true); }
