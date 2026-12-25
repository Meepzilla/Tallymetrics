// The app moved from its first web address to app.tallymetrics.app. A browser keeps each address's data separate, so the
// old address keeps serving the app and never redirects: a redirect would lock people out of the data they have there.
// It shows how to move instead (components/MoveNotice.tsx).

export const APP_HOST = 'app.tallymetrics.app';
export const APP_ADDRESS = `https://${APP_HOST}`;
export const OLD_APP_HOST = 'tallymetrics.devinllewis-git.workers.dev';

/** Whether this copy of the app is open at the old address (preview builds and the Android app are not). */
export function atOldAddress(host: string = typeof window === 'undefined' ? '' : window.location.hostname): boolean {
  return host === OLD_APP_HOST;
}
