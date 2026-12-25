'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRightLeft } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { APP_ADDRESS, APP_HOST, atOldAddress } from '@/lib/app-address';

// Shown only at the app's old web address (lib/app-address.ts); renders nothing anywhere else.

function useAtOldAddress() {
  // After mounting, so the static page and the first render agree.
  const [old, setOld] = useState(false);
  useEffect(() => setOld(atOldAddress()), []);
  return old;
}

const newAddress = (
  <a href={APP_ADDRESS} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">{APP_HOST}</a>
);

/** On every page of the old address: how to take the data on this device to the new one. */
export default function MoveNotice() {
  if (!useAtOldAddress()) return null;
  return (
    <div className="px-4 pt-4 sm:px-6 lg:px-8">
      <Alert role="status">
        <ArrowRightLeft className="h-4 w-4" aria-hidden />
        <AlertTitle>Tallymetrics has moved to {APP_HOST}</AlertTitle>
        <AlertDescription>
          Your students and sessions don&apos;t move by themselves. They stay on this device, at this address, until you
          move them with a backup.
          <details className="mt-2">
            <summary className="cursor-pointer font-medium">How to move</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Here, save any unfinished Data Entry, then save a backup in{' '}
                <Link href="/settings#data" className="underline underline-offset-2">Settings → Data &amp; Backups</Link> and
                check that the file is there. Have your license key ready if you have one.
              </li>
              <li>
                Open {newAddress}. If you use Tallymetrics from the Home Screen, add the new address to the Home Screen first
                and do the next steps in that app: its data is separate from the browser&apos;s.
              </li>
              {/* Replace, not Add: adding keeps the new address's own built-in goals, so changes made to them here would be lost. */}
              <li>
                There, restore the backup in Settings → Data &amp; Backups and choose Replace All Data. If you&apos;ve already
                entered students or sessions there, choose Add to This Device instead; your changes to built-in goals then
                don&apos;t carry over. Enter your license key in Settings → License.
              </li>
              <li>
                Check your students, sessions and goals there. Set your school name, school year dates and display settings
                again: they aren&apos;t in the backup. Record new sessions only there from then on.
              </li>
              {/* An ended license in its grace period can't be added at a new address, and removing it here ends the grace. */}
              <li>
                Once the new address shows your license as active, remove it here in Settings → License, so this address stops
                counting as one of your devices. If the new address says the key is on too many devices, remove it here first.
                If it says the key has ended, renew before removing it here.
              </li>
            </ol>
          </details>
        </AlertDescription>
      </Alert>
    </div>
  );
}

/** On the first screen of a new device at the old address, before anything is entered there. */
export function StartAtNewAddress() {
  const old = useAtOldAddress();
  // A buyer sent back here by Stripe is on the way to their license key; don't send them away from it.
  const buying = (usePathname() ?? '').startsWith('/license-purchased');
  if (!old || buying) return null;
  return (
    <p className="rounded-lg border p-4 text-sm">
      <strong>Tallymetrics has moved.</strong> Set it up at {newAddress} instead. Anything you enter here won&apos;t be there.
    </p>
  );
}
