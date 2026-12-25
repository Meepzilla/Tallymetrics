'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { formatDate } from '@/lib/helpers';
import { readLocal } from '@/lib/safe-storage';
import { licensingEnabled } from '@/lib/licensing/config';
import {
  LICENSE_ERROR_MESSAGES, LICENSE_KEY_KEY, LICENSE_SUSPENDED_KEY, LICENSE_TOKEN_KEY, activateLicense,
  currentLicenseStatus, getDeviceId, isLicenseSuspended, refreshLicenseIfDue,
  removeLicense, setTrialSharing, storedLicenseKey, subscribeTrialSharing, trialSharing, trialStartKnown,
  withClientReference,
} from '@/lib/licensing/client';
import { maskLicenseKey } from '@/lib/licensing/key-format';
import { refreshEntitlement, useEntitlement } from '@/lib/licensing/entitlement-store';
import { PLAN_LABELS, type LicenseStatus } from '@/lib/licensing/status';
import { TRIAL_DAYS } from '@/lib/licensing/trial';
import {
  CUSTOMER_PORTAL_URL, DISTRICT_OFFERS, SITE_QUOTE_CONTACT, SOLO_PLANS, isContactLink, isStripeLink,
} from '@/lib/licensing/plans';

// Settings → License: enter a license key, see the plan and when it renews or ends, and remove it from this device.
// Shown only when LICENSING_ENABLED is true (lib/licensing/config.ts); while it is off this renders nothing and makes no
// requests.

function statusLine(status: LicenseStatus, suspended = false): string {
  const plan = status.plan ? PLAN_LABELS[status.plan] : '';
  const date = (ms?: number) => (ms ? formatDate(new Date(ms)) : '');
  switch (status.state) {
    case 'none':
      if (suspended) {
        return 'Your district\'s license is currently paused, so the app is read-only. Keep this key on the device and access will resume automatically once your district reactivates it.';
      }
      return 'No license on this device.';
    case 'invalid': return 'The license on this device couldn\'t be checked. Enter the key again.';
    case 'active': return `${plan} license, active. ${status.plan === 'monthly' || status.plan === 'yearly' ? 'Renews or ends' : 'Checks in again by'} ${date(status.expiresAt)}.`;
    case 'grace': return `${plan} license ended on ${date(status.expiresAt)}. It keeps working until ${date(status.graceEndsAt)}; go online to refresh it, or renew.`;
    case 'expired': return `${plan} license ended on ${date(status.expiresAt)}. Your data is still here and can always be viewed, backed up and exported.`;
  }
}

/** The plans to buy, for a device without a current license. A plan whose link isn't set up yet says so. */
function BuyPlans() {
  const onSale = SOLO_PLANS.filter(p => isStripeLink(p.paymentLink));
  return (
    <section aria-labelledby="license-plans" className="space-y-3">
      <h3 id="license-plans" className="font-semibold">Buy a license</h3>
      {/* Set apart and above the Buy buttons on purpose: the renewal terms, with the amounts, what cancelling does and the
          refund rule, have to be plain before someone buys (docs/legal/README.md, question 1). */}
      {onSale.length > 0 && (
        <div role="group" aria-labelledby="renewal-terms" className="space-y-2 rounded-lg border-2 border-primary p-4">
          <p id="renewal-terms" className="text-lg font-bold">Solo plans renew automatically</p>
          <p>
            Your card is charged <strong>{onSale.map(p => `${p.price} every ${p.plan === 'yearly' ? 'year' : 'month'} (${p.name})`).join(' or ')}</strong>,
            plus any tax, until you cancel. We&apos;ll tell you before any price change. Cancelling stops the next renewal,
            and the app keeps working until the end of the period you paid for.
          </p>
          <p>
            Refunds: a month already started isn&apos;t refunded. A yearly plan is refunded in full if you ask within 30
            days of the purchase or of a renewal.
          </p>
          <p className="text-sm">
            Cancel any time through{' '}
            {isStripeLink(CUSTOMER_PORTAL_URL)
              ? <a href={CUSTOMER_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">Manage subscription</a>
              : 'Manage subscription'}, or by writing to devinllewis+tallymetrics@pm.me. By buying, you agree to these
            renewal terms, the <Link href="/terms" className="underline hover:text-primary">Terms of Service</Link> and the{' '}
            <Link href="/refund" className="underline hover:text-primary">Refund and Cancellation Policy</Link>. After you
            pay, your license key is shown in your browser and emailed to you: enter it above.
          </p>
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {SOLO_PLANS.map(p => (
          <li key={p.plan} className="flex flex-col gap-2 rounded-lg border p-4">
            <span className="font-medium">{p.name}</span>
            <span><span className="text-2xl font-bold">{p.price}</span> <span className="text-sm text-muted-foreground">{p.per}</span></span>
            <span className="text-sm text-muted-foreground">{p.summary}</span>
            {isStripeLink(p.paymentLink)
              ? <Button asChild className="mt-auto"><a href={withClientReference(p.paymentLink, getDeviceId())} target="_blank" rel="noopener noreferrer">Buy {p.name}</a></Button>
              : <span className="mt-auto text-sm text-muted-foreground">Not available yet.</span>}
          </li>
        ))}
      </ul>
      <div className="space-y-2 rounded-lg border p-4 text-sm">
        <p className="font-medium">Districts</p>
        <ul className="space-y-1">
          {DISTRICT_OFFERS.map(o => (
            <li key={o.plan}><span className="font-medium">{o.name}:</span> {o.price} {o.per}. <span className="text-muted-foreground">{o.summary}</span></li>
          ))}
        </ul>
        <p className="text-muted-foreground">Billed by quote and invoice; purchase orders accepted.</p>
        {isContactLink(SITE_QUOTE_CONTACT)
          && <a className="underline" href={SITE_QUOTE_CONTACT} target="_blank" rel="noopener noreferrer">Ask for a quote</a>}
      </div>
    </section>
  );
}

/**
 * Whether this trial's device ID is shared with Tallymetrics: shown during a trial, and afterwards for as long as the
 * server may still hold the record, so it can be deleted.
 */
function TrialSharingSwitch({ running }: { running: boolean }) {
  const sharing = useSyncExternalStore(subscribeTrialSharing, trialSharing, () => null);
  const [busy, setBusy] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  // Stays up once shown, so turning it off after the trial doesn't make it vanish under the pointer.
  const [held, setHeld] = useState(false);
  if (!held && (sharing === 'sent' || sharing === 'del')) setHeld(true);
  if (!held && !(running && trialStartKnown())) return null;
  const on = sharing === 'due' || sharing === 'sent';
  const change = async (next: boolean) => {
    setBusy(true);
    const result = await setTrialSharing(next);
    setNotSaved(next !== (result === 'due' || result === 'sent'));
    setBusy(false);
  };
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
      <div className="space-y-1">
        <Label htmlFor="trial-sharing">Share this trial&apos;s device ID</Label>
        <p id="trial-sharing-about" className="text-sm text-muted-foreground">
          Helps us see which trials lead to a purchase. It sends this device&apos;s random ID, the day the trial started and the
          kind of device and browser, never student data. If you buy on this device, the trial can be matched to your
          purchase. Turning it off deletes the record and changes nothing else. A trial is still counted once by its start
          day, with nothing that says whose it is.
        </p>
        <p role="status" className="text-sm">
          {!busy && notSaved && 'This choice couldn\'t be saved on this device, which may be out of storage space. Free some space, then try again.'}
          {!busy && !notSaved && sharing === 'del' && 'Off. The record will be deleted when this device next reaches the license server.'}
        </p>
      </div>
      <Switch id="trial-sharing" checked={on} onCheckedChange={change} disabled={busy || (!on && !running)} aria-describedby="trial-sharing-about" />
    </div>
  );
}

/**
 * How to stop the automatic renewal. A solo key's owner gets the steps. Someone on any other license (a district's, say)
 * gets one line, because a solo plan they bought earlier goes on renewing and nothing else here would say so.
 * lapsed: past its end, so the last payment may have failed. Cancelling then doesn't drop that payment.
 */
function RenewalHelp({ solo, lapsed }: { solo: boolean; lapsed: boolean }) {
  if (!isStripeLink(CUSTOMER_PORTAL_URL)) return null;
  if (!solo) {
    return (
      <p className="text-sm text-muted-foreground">
        Also bought a solo plan yourself? It keeps renewing until you cancel it in{' '}
        <a href={CUSTOMER_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">Manage subscription</a>.
      </p>
    );
  }
  return (
    <section aria-labelledby="license-renewal" className="space-y-2 rounded-lg border p-4 text-sm">
      <h3 id="license-renewal" className="font-semibold">Stop automatic renewal</h3>
      <p>
        A plan bought online renews every month or year until you cancel. To stop it, open Manage subscription, sign in
        with the email you bought it with, and cancel there.{' '}
        {lapsed
          ? 'If your last payment failed, Stripe may still try to collect it after you cancel: write to us to have it dropped.'
          : 'You won\'t be charged for another period, and the app keeps working until the end of the one you paid for.'}
      </p>
      <p>
        Can&apos;t sign in there, or no longer have that email? Write to devinllewis+tallymetrics@pm.me and we&apos;ll stop
        it for you.
      </p>
      <p>Removing the license from this device, or deleting the app, doesn&apos;t stop the payments.</p>
      <Button asChild variant="outline">
        <a href={CUSTOMER_PORTAL_URL} target="_blank" rel="noopener noreferrer">Manage subscription</a>
      </Button>
    </section>
  );
}

export default function LicenseCard() {
  if (!licensingEnabled()) return null;
  return <LicenseCardBody />;
}

const NOT_FREED_MESSAGE = "The license was removed from this device, but the license server couldn't be reached, so this device still counts toward the key's limit. To free its place, enter the key here again when you're online, then remove it.";

function LicenseCardBody() {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [suspended, setSuspended] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entitlement = useEntitlement();
  const seenEntitlement = useRef(entitlement);

  useEffect(() => {
    let cancelled = false;
    const tokenBefore = readLocal(LICENSE_TOKEN_KEY);
    refreshLicenseIfDue().then(next => {
      // A refresh that got a new token, or removed a revoked key, changes what the app may do; tell the rest of the app
      // (read-only or not) rather than waiting for its next check. Nothing changed means no second request.
      if (readLocal(LICENSE_TOKEN_KEY) !== tokenBefore) void refreshEntitlement();
      if (cancelled) return;
      setStatus(next);
      setSavedKey(storedLicenseKey());
      setSuspended(isLicenseSuspended());
    });
    return () => { cancelled = true; };
  }, []);

  // A license bought and activated in another tab (Buy opens one) shows here too, so this card doesn't go on offering to
  // sell a second one. It reads only what is stored on the device: asking the server here would loop, because each answer
  // changes the entitlement.
  const loaded = status !== null;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const reread = () => {
      if (busyRef.current) return;
      void currentLicenseStatus().then(next => {
        if (cancelled || busyRef.current) return;
        setStatus(next);
        setSavedKey(storedLicenseKey());
        setSuspended(isLicenseSuspended());
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || [LICENSE_KEY_KEY, LICENSE_TOKEN_KEY, LICENSE_SUSPENDED_KEY].includes(event.key)) reread();
    };
    if (seenEntitlement.current !== entitlement) reread();
    seenEntitlement.current = entitlement;
    window.addEventListener('storage', onStorage);
    return () => { cancelled = true; window.removeEventListener('storage', onStorage); };
  }, [loaded, entitlement]);

  const activate = async (event: React.FormEvent) => {
    event.preventDefault();
    // Enter can submit the form again before the disabled button stops it; one activation at a time.
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await activateLicense(typed);
    setBusy(false);
    if (result.ok) {
      setStatus(result.status);
      setSavedKey(storedLicenseKey());
      setSuspended(false);
      setTyped('');
      void refreshEntitlement({ afterChange: true });
    } else {
      setError(LICENSE_ERROR_MESSAGES[result.error]);
    }
  };

  const remove = async () => {
    setBusy(true);
    // An earlier failed activation's message no longer applies once the license is removed.
    setError(null);
    const placeFreed = await removeLicense();
    setBusy(false);
    if (placeFreed === false) setError(NOT_FREED_MESSAGE);
    setSavedKey(null);
    setSuspended(false);
    setStatus({ state: 'none' });
    void refreshEntitlement({ afterChange: true });
  };

  return (
    <Card id="license" className="scroll-mt-20 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" aria-hidden="true" /> License</CardTitle>
        <CardDescription>
          Your license key is checked with the license server. Only the key, a random ID for this device, the app
          version and the kind of device and browser are sent; no student data ever is.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p aria-live="polite">{status ? statusLine(status, suspended) : 'Checking license…'}</p>
        {status && status.state !== 'active' && status.state !== 'grace' && !suspended && !entitlement.districtSuspended && entitlement.trial && (
          <p className="text-sm">
            {entitlement.trial.state === 'active'
              ? `${TRIAL_DAYS}-day free trial: ${entitlement.trial.daysLeft} day${entitlement.trial.daysLeft === 1 ? '' : 's'} left. No card needed.`
              : `The ${TRIAL_DAYS}-day free trial has ended; the app is read-only until a license is entered.`}
          </p>
        )}
        {status && <TrialSharingSwitch running={entitlement.trial?.state === 'active' && !savedKey} />}
        {savedKey && <p className="text-sm text-muted-foreground">Key: <span className="font-mono">{maskLicenseKey(savedKey)}</span></p>}
        <form onSubmit={activate} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <Label htmlFor="license-key">{savedKey ? 'Use a different license key' : 'License key'}</Label>
            <Input
              id="license-key"
              value={typed}
              onChange={e => setTyped(e.target.value)}
              placeholder="TM-XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby={error ? 'license-error' : undefined}
              aria-invalid={error ? true : undefined}
            />
          </div>
          <Button type="submit" disabled={busy || typed.trim() === ''}>{busy ? 'Checking…' : 'Activate'}</Button>
        </form>
        {error && <p id="license-error" role="alert" className="text-sm text-destructive">{error}</p>}
        {savedKey && status?.plan && <RenewalHelp solo={status.plan === 'monthly' || status.plan === 'yearly'} lapsed={status.state !== 'active'} />}
        {savedKey && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={remove} disabled={busy}>
              Remove license from this device
            </Button>
          </div>
        )}
        {status && status.state !== 'active' && <BuyPlans />}
      </CardContent>
    </Card>
  );
}
