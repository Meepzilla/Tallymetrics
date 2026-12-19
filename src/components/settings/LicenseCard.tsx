'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate } from '@/lib/helpers';
import { licensingEnabled } from '@/lib/licensing/config';
import {
  LICENSE_ERROR_MESSAGES, activateLicense, refreshLicenseIfDue, removeLicense, storedLicenseKey,
} from '@/lib/licensing/client';
import { maskLicenseKey } from '@/lib/licensing/key-format';
import { PLAN_LABELS, type LicenseStatus } from '@/lib/licensing/status';

// Settings → License: enter a license key, see the plan and when it renews or ends, and remove it from this device.
// Shown only when licensing is turned on in the build (lib/licensing/config.ts); until then this renders nothing and
// makes no requests.

function statusLine(status: LicenseStatus): string {
  const plan = status.plan ? PLAN_LABELS[status.plan] : '';
  const date = (ms?: number) => (ms ? formatDate(new Date(ms)) : '');
  switch (status.state) {
    case 'none': return 'No license on this device.';
    case 'invalid': return 'The license on this device couldn\'t be checked. Enter the key again.';
    case 'active': return `${plan} license, active. ${status.plan === 'monthly' || status.plan === 'yearly' ? 'Renews or ends' : 'Checks in again by'} ${date(status.expiresAt)}.`;
    case 'grace': return `${plan} license ended on ${date(status.expiresAt)}. It keeps working until ${date(status.graceEndsAt)}; go online to refresh it, or renew.`;
    case 'expired': return `${plan} license ended on ${date(status.expiresAt)}. Your data is still here and can always be viewed, backed up and exported.`;
  }
}

export default function LicenseCard() {
  if (!licensingEnabled()) return null;
  return <LicenseCardBody />;
}

function LicenseCardBody() {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    refreshLicenseIfDue().then(next => {
      if (cancelled) return;
      setStatus(next);
      setSavedKey(storedLicenseKey());
    });
    return () => { cancelled = true; };
  }, []);

  const activate = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await activateLicense(typed);
    setBusy(false);
    if (result.ok) {
      setStatus(result.status);
      setSavedKey(storedLicenseKey());
      setTyped('');
    } else {
      setError(LICENSE_ERROR_MESSAGES[result.error]);
    }
  };

  const remove = async () => {
    setBusy(true);
    await removeLicense();
    setBusy(false);
    setSavedKey(null);
    setStatus({ state: 'none' });
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" aria-hidden="true" /> License</CardTitle>
        <CardDescription>
          Your license key is checked with the license server. Only the key, a random ID for this device and the app
          version are sent; no student data ever is.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p aria-live="polite">{status ? statusLine(status) : 'Checking license…'}</p>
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
        {savedKey && (
          <Button type="button" variant="outline" onClick={remove} disabled={busy}>
            Remove license from this device
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
