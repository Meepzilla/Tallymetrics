'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Clock, Lock } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { formatDate } from '@/lib/helpers';
import { licensingEnabled } from '@/lib/licensing/config';
import { refreshEntitlement, useEntitlement } from '@/lib/licensing/entitlement-store';
import type { Entitlement } from '@/lib/licensing/entitlement';
import { TRIAL_DAYS } from '@/lib/licensing/trial';

// Keeps the app's entitlement current and says, on every page, when the app is on its free trial, in a license's
// grace period, or read-only. Renders nothing and runs nothing while licensing is off (lib/licensing/config.ts).

/** How often the license is checked with the server while the app is open. */
export const RECHECK_MS = 5 * 60 * 1000;
/** Coming back to the app doesn't check again this soon after the last check, so switching windows doesn't flood the server. */
export const RETURN_COOLDOWN_MS = 45 * 1000;

export default function LicenseBanner() {
  if (!licensingEnabled()) return null;
  return <LicenseBannerBody />;
}

/**
 * Checks the license with the server at launch and every RECHECK_MS while open (`check`), and on window focus or when
 * the page becomes visible (`checkOnReturn`, at most once per RETURN_COOLDOWN_MS), whatever the token's age
 * (refreshEntitlement shares one request among overlapping checks). Returns the teardown. Exported for tests.
 */
export function startLicenseChecks(
  check: () => void = () => { void refreshEntitlement(); },
  checkOnReturn: () => void = () => { void refreshEntitlement({ cooldownMs: RETURN_COOLDOWN_MS }); },
): () => void {
  const onFocus = () => checkOnReturn();
  const onVisible = () => { if (document.visibilityState === 'visible') checkOnReturn(); };
  check();
  const timer = setInterval(check, RECHECK_MS);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(timer);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

function LicenseBannerBody() {
  const entitlement = useEntitlement();
  useEffect(() => startLicenseChecks(), []);
  return <LicenseNotice entitlement={entitlement} />;
}

const toLicense = <Link href="/settings/#license" className="font-medium underline underline-offset-2">Settings → License</Link>;

/** The notice for an entitlement; nothing when there is nothing to say. Exported for tests. */
export function LicenseNotice({ entitlement }: { entitlement: Entitlement }) {
  if (!entitlement.showReminder) return null;
  const wrap = (children: React.ReactNode) => <div className="px-4 pt-4 sm:px-6 lg:px-8">{children}</div>;
  if (entitlement.level === 'limited') {
    if (entitlement.districtSuspended) {
      return wrap(
        <Alert variant="destructive" role="alert">
          <Lock className="h-4 w-4" aria-hidden />
          <AlertTitle>District license paused</AlertTitle>
          <AlertDescription>
            Your district&apos;s Tallymetrics license is currently paused, so the app is read-only. You can still view,
            export, back up and delete your data. Access resumes automatically once your district reactivates it, or you can
            enter another key in {toLicense}.
          </AlertDescription>
        </Alert>,
      );
    }
    return wrap(
      <Alert variant="destructive" role="alert">
        <Lock className="h-4 w-4" aria-hidden />
        <AlertTitle>Read-only</AlertTitle>
        <AlertDescription>
          {entitlement.trial ? `The ${TRIAL_DAYS}-day free trial has ended` : 'There is no current license on this device'}. You can still view,
          export, back up and delete your data. To record sessions or make changes, enter a license key in {toLicense}.
        </AlertDescription>
      </Alert>,
    );
  }
  if (entitlement.level === 'trial' && entitlement.trial) {
    const { daysLeft, endsOn } = entitlement.trial;
    return wrap(
      <Alert role="status">
        <Clock className="h-4 w-4" aria-hidden />
        <AlertTitle>{TRIAL_DAYS}-day free trial: {daysLeft} day{daysLeft === 1 ? '' : 's'} left</AlertTitle>
        <AlertDescription>
          The trial ends on {formatDate(new Date(`${endsOn}T12:00:00`))}. After that the app is read-only until a license is
          entered in {toLicense}; your data stays and can always be exported.
        </AlertDescription>
      </Alert>,
    );
  }
  if (entitlement.level === 'grace') {
    return wrap(
      <Alert role="status">
        <Clock className="h-4 w-4" aria-hidden />
        <AlertTitle>License ended</AlertTitle>
        <AlertDescription>Everything keeps working for now. Go online to refresh it, or renew in {toLicense}.</AlertDescription>
      </Alert>,
    );
  }
  return null;
}
