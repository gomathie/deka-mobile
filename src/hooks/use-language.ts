import { useSyncExternalStore } from 'react';

import { i18n } from '@/i18n';

function subscribe(changed: () => void) {
  i18n.on('languageChanged', changed);
  return () => i18n.off('languageChanged', changed);
}
const read = () => i18n.language || 'en';

/** The language on screen now. It changes outside React, so it is subscribed to (see use-today). */
export function useLanguage() {
  return useSyncExternalStore(subscribe, read);
}
