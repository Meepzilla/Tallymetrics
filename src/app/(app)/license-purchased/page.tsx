'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CircleCheck, KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { licensingEnabled } from '@/lib/licensing/config';
import {
  LICENSE_ERROR_MESSAGES, activateLicense, parseCheckoutSessionId, waitForCheckoutKey,
} from '@/lib/licensing/client';
import { refreshEntitlement } from '@/lib/licensing/entitlement-store';
import { storageKey } from '@/lib/storage-names';

// Where Stripe sends a buyer after paying (the Payment Link's success URL,
// /license-purchased/?session_id={CHECKOUT_SESSION_ID}): shows their license key and offers to activate it here.
//
// The session ID only lets this page ask the license server for the key bought in that checkout; it can't enable or
// unlock anything. While licensing is off (lib/licensing/config.ts) the page reads nothing and sends nothing.

// The checkout ID, kept for this tab only, so the key comes back if the page reloads (the app locked, or updated itself)
// before the buyer has copied it. The server's 24-hour limit still applies, and Delete All Data clears it.
const CHECKOUT_KEY = storageKey('checkout_session');
const keptCheckout = () => { try { return window.sessionStorage.getItem(CHECKOUT_KEY); } catch { return null; } };
const keepCheckout = (id: string | null) => {
  try {
    if (id) window.sessionStorage.setItem(CHECKOUT_KEY, id);
    else window.sessionStorage.removeItem(CHECKOUT_KEY);
  } catch { /* storage unavailable: the key is still shown this once */ }
};

type View =
  | { kind: 'off' }
  | { kind: 'loading' }
  | { kind: 'no-session' }
  | { kind: 'error'; message: string }
  | { kind: 'key'; key: string; emailing: boolean; activated: boolean; activateError?: string };

export default function LicensePurchasedPage() {
  const [view, setView] = useState<View>(() => (licensingEnabled() ? { kind: 'loading' } : { kind: 'off' }));
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!licensingEnabled()) return;
    const sessionId = parseCheckoutSessionId(new URLSearchParams(window.location.search).get('session_id'))
      ?? parseCheckoutSessionId(keptCheckout());
    // Once the key is shown, the checkout ID comes out of the address bar, history and bookmarks. It stays until then,
    // so reloading the page asks again.
    const forgetSessionId = () => window.history.replaceState(null, '', window.location.pathname);
    if (!sessionId) {
      setView({ kind: 'no-session' });
      return;
    }
    let cancelled = false;
    waitForCheckoutKey(sessionId).then(result => {
      if (cancelled) return;
      if (result.ok) {
        keepCheckout(sessionId);
        forgetSessionId();
        setView({ kind: 'key', key: result.key, emailing: result.emailing, activated: false });
      } else if (result.error === 'pending') {
        setView({ kind: 'error', message: 'Your payment hasn\'t reached the license server yet. Wait a minute, then reload this page. If it still doesn\'t appear, write to devinllewis+tallymetrics@pm.me with your receipt: your key can be recovered from it.' });
      } else if (result.error === 'expired') {
        // The checkout ID only shows the key for a day after buying (it lingers in history); support can still recover it.
        keepCheckout(null);
        forgetSessionId();
        setView({ kind: 'error', message: 'This page only shows the key for a day after buying. Write to devinllewis+tallymetrics@pm.me with your receipt: your key can be recovered from it.' });
      }
      else if (result.error === 'revoked') {
        // Asking again won't change the answer, so the checkout ID comes out of the address bar too.
        keepCheckout(null);
        forgetSessionId();
        setView({ kind: 'error', message: LICENSE_ERROR_MESSAGES.revoked });
      }
      else setView({ kind: 'error', message: result.error === 'offline' ? LICENSE_ERROR_MESSAGES.offline : LICENSE_ERROR_MESSAGES.server_error });
    });
    return () => { cancelled = true; };
  }, []);

  const copy = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const activate = async (key: string, emailing: boolean) => {
    setBusy(true);
    const result = await activateLicense(key);
    setBusy(false);
    // As in Settings → License: the new license should lift read-only now, not at the app's next check.
    if (result.ok) void refreshEntitlement({ afterChange: true });
    setView(result.ok
      ? { kind: 'key', key, emailing, activated: true }
      : { kind: 'key', key, emailing, activated: false, activateError: LICENSE_ERROR_MESSAGES[result.error] });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="flex items-center gap-3 text-3xl font-bold">
            <KeyRound className="h-8 w-8 text-primary" aria-hidden="true" /> Your License
          </CardTitle>
          <CardDescription>Thank you for buying Tallymetrics.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4" aria-live="polite">
          {view.kind === 'off' && <p>Licenses aren&apos;t available in this version of the app.</p>}
          {view.kind === 'loading' && <p>Getting your license key…</p>}
          {view.kind === 'no-session' && (
            <p>This page shows your key after a purchase. If you&apos;ve already bought a license, enter its key in <Link className="underline" href="/settings/#license">Settings → License</Link>.</p>
          )}
          {view.kind === 'error' && <p role="alert">{view.message}</p>}
          {view.kind === 'key' && (
            <>
              <p>Your license key:</p>
              <p className="rounded-lg border p-4 text-center font-mono text-2xl tracking-wider select-all">{view.key}</p>
              <p className="text-sm text-muted-foreground">
                {view.emailing
                  ? <>It should also arrive by email at the address you gave at checkout, separately from your receipt. Check your junk folder if you don&apos;t see it. </>
                  : <>It isn&apos;t in your receipt email. </>}
                Save it somewhere safe, such as a password manager. You&apos;ll need it to use Tallymetrics on another
                device.
              </p>
              {/* Checkout returns to the browser, whose storage the Home Screen app doesn't share, so this stays after activating. */}
              <p className="rounded-lg border p-4 text-sm">
                <strong>Do you open Tallymetrics from a Home Screen icon?</strong> Copy this key, open that app and enter
                it in Settings → License. The browser and the Home Screen app are licensed separately, and each counts as
                one of your 3 devices, so you don&apos;t need to activate it here too.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => copy(view.key)}>{copied ? 'Copied' : 'Copy key'}</Button>
                {!view.activated && (
                  <Button type="button" onClick={() => activate(view.key, view.emailing)} disabled={busy}>
                    {busy ? 'Activating…' : 'Activate on this device'}
                  </Button>
                )}
              </div>
              {view.activated && (
                <p className="flex items-center gap-2"><CircleCheck className="h-5 w-5 text-primary" aria-hidden="true" /> Activated on this device.</p>
              )}
              {view.activateError && <p role="alert" className="text-sm text-destructive">{view.activateError}</p>}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
