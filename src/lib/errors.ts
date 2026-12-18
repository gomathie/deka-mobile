import type { TFunction } from 'i18next';

import { RequestError } from './session';

/**
 * What a person reads when a call fails. A refusal shows the server's own
 * words when it gave some (they are already in the person's language);
 * everything else gets a plain sentence. Never a status code or a stack.
 */
export function errorText(t: TFunction, error: unknown): string {
  if (!(error instanceof RequestError)) return t('common.noConnection');
  const serverWords = error.message && !['request', 'response', 'session', 'company', 'scope', 'busy', 'server'].includes(error.message);
  switch (error.status) {
    case 403:
      return serverWords && error.message !== 'This action is unauthorized.' ? error.message : t('common.notAllowed');
    case 404:
      return t('common.notFound');
    // 409 means only one thing on the server: this key already made a record
    // with other details (lead, 16:20). 'busy' is the app's own sign-in guard.
    case 409:
      return error.message === 'busy' ? t('common.somethingWrong') : t('common.alreadySent');
    case 422:
      return serverWords ? error.message : t('common.somethingWrong');
    case 429:
      return t('common.tooMany');
    default:
      return error.status >= 500 ? t('common.serverTrouble') : t('common.somethingWrong');
  }
}

/** The server's message for one field, if it named that field. */
export function fieldError(error: unknown, field: string) {
  return error instanceof RequestError ? error.errors?.[field]?.[0] : undefined;
}
