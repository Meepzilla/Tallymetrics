'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  DatabaseBackup,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import BackupRestoreCard from '@/components/settings/BackupRestoreCard';
import CommFunctionsCard from '@/components/settings/CommFunctionsCard';
import PasscodeCard from '@/components/settings/PasscodeCard';
import SingleTabGate from '@/components/SingleTabGate';
import DeleteDataCard from '@/components/settings/DeleteDataCard';
import ImportStudentsCard from '@/components/settings/ImportStudentsCard';
import InterfaceSettingsCard from '@/components/settings/InterfaceSettingsCard';
import AbcListsCard from '@/components/settings/AbcListsCard';
import BuiltInGoalsCard from '@/components/settings/BuiltInGoalsCard';
import CustomGoalTypesCard from '@/components/settings/CustomGoalTypesCard';
import LicenseCard from '@/components/settings/LicenseCard';
import AppUpdateControl from '@/components/settings/AppUpdateControl';

type SettingsTab = 'general' | 'data' | 'security' | 'goals' | 'danger';

interface CategoryDef {
  id: SettingsTab;
  label: string;
  count: number;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
  keywords: string;
}

const CATEGORIES: CategoryDef[] = [
  {
    id: 'general',
    label: 'Interface & License',
    count: 2,
    icon: SlidersHorizontal,
    keywords:
      'interface display size theme light dark system custom colors accent background menu bar position sidebar single-key shortcuts one tab at a time school district name school year first day last day reload license key activate buy remove devices plan update check for updates refresh app files',
  },
  {
    id: 'data',
    label: 'Data & Backups',
    count: 2,
    icon: DatabaseBackup,
    keywords:
      'backup restore export import json encrypted password add to this device replace all data storage usage indexeddb students spreadsheet pdf csv review import',
  },
  {
    id: 'security',
    label: 'Security & Privacy',
    count: 1,
    icon: ShieldCheck,
    keywords:
      'passcode protection lock now change passcode turn on turn off recovery key auto-lock lock after idle single tab gate privacy notice',
  },
  {
    id: 'goals',
    label: 'Goal Customization',
    count: 4,
    icon: Sparkles,
    keywords:
      'custom goal types archived update existing abc data lists antecedents behaviors consequences function communication functions hidden show again built-in goals restore reset defaults',
  },
  {
    id: 'danger',
    label: 'Delete Data',
    count: 1,
    icon: Trash2,
    danger: true,
    keywords:
      'delete data clean up archived students select all clear selection delete selected delete all data everything wipe erase reset',
  },
];

const VALID_TABS = new Set<SettingsTab>(CATEGORIES.map((c) => c.id));

/** Cards that other pages link to by their id (/settings#import-students), and the category each one is in. */
const CARD_TABS: Record<string, SettingsTab> = {
  license: 'general',
  'import-students': 'data',
  'custom-goal-types': 'goals',
  'communication-functions': 'goals',
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [searchTerm, setSearchTerm] = useState('');

  // The card a link asked for, scrolled to once its category is showing (a new object each time, so the same link
  // works twice).
  const [linkedCard, setLinkedCard] = useState<{ id: string } | null>(null);

  // Links to a category (/settings#data) or to one card (/settings#import-students).
  useEffect(() => {
    const show = (hash: string) => {
      const id = hash.replace(/^#/, '');
      const isCard = Object.hasOwn(CARD_TABS, id);
      if (!isCard && !VALID_TABS.has(id as SettingsTab)) return;
      setActiveTab(isCard ? CARD_TABS[id] : (id as SettingsTab));
      setSearchTerm('');
      setLinkedCard(isCard ? { id } : null);
    };
    const readHash = () => show(window.location.hash);
    // An in-app link followed while Settings is already open changes the address without a hashchange event.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (link?.hash && link.origin === window.location.origin && /^\/settings\/?$/.test(link.pathname)) show(link.hash);
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('hashchange', readHash);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    if (linkedCard) document.getElementById(linkedCard.id)?.scrollIntoView({ block: 'start' });
  }, [linkedCard]);

  const handleSelectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchTerm('');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${tab}`);
    }
  };

  const query = searchTerm.trim().toLowerCase();
  const visibleTabs = useMemo(() => {
    if (!query) return new Set<SettingsTab>([activeTab]);
    const words = query.split(/\s+/).filter(Boolean);
    return new Set<SettingsTab>(
      CATEGORIES.filter((c) => {
        const hay = `${c.label} ${c.keywords}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      }).map((c) => c.id)
    );
  }, [activeTab, query]);

  const showSection = (id: SettingsTab) => visibleTabs.has(id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 tracking-tight">
            <Settings className="h-7 w-7 text-primary" />
            Application Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage application behavior. How student data is stored and protected:{' '}
            <Link href="/privacy" className="underline hover:text-primary">
              Privacy Notice
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[268px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <aside className="lg:sticky lg:top-4 min-w-0">
          <Card className="p-3 shadow-sm">
            <div className="relative mb-2.5">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Find any setting..."
                aria-label="Find a setting"
                className="pl-8 h-9 text-sm"
              />
            </div>

            <nav
              aria-label="Settings categories"
              className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0"
            >
              {CATEGORIES.map((category) => {
                const Icon = category.icon;
                const isActive = !query && activeTab === category.id;
                const isMatch = Boolean(query) && visibleTabs.has(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleSelectTab(category.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex w-auto lg:w-full min-w-0 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors text-left',
                      category.danger && 'lg:mt-2 lg:pt-2.5 lg:border-t lg:rounded-t-none',
                      isActive && !category.danger && 'bg-primary text-primary-foreground',
                      isActive && category.danger && 'bg-destructive text-destructive-foreground lg:rounded-md lg:border-t-transparent',
                      !isActive && !category.danger && 'text-foreground hover:bg-muted',
                      !isActive && category.danger && 'text-destructive hover:bg-destructive/10',
                      isMatch && !isActive && 'ring-1 ring-primary/40 bg-primary/5'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 flex-1">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="lg:truncate">{category.label}</span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none',
                        isActive ? 'bg-background/20 text-current' : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {category.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Which version this device is running (it updates when the app is reopened after a new release). */}
            <div className="hidden lg:block mt-3 pt-3 border-t text-[11px] leading-relaxed text-muted-foreground">
              <p className="font-semibold text-foreground">
                Tallymetrics version {process.env.NEXT_PUBLIC_APP_VERSION}
              </p>
              {process.env.NEXT_PUBLIC_BUILD_ID && (
                <p>build {process.env.NEXT_PUBLIC_BUILD_ID}</p>
              )}
              {process.env.NEXT_PUBLIC_BUILD_TIME && (
                <p>built {new Date(process.env.NEXT_PUBLIC_BUILD_TIME).toLocaleString()}</p>
              )}
              <AppUpdateControl />
              <p className="mt-1">All student data stays on this device.</p>
            </div>
          </Card>
        </aside>

        <main className="space-y-4 min-w-0">
          {query && visibleTabs.size === 0 && (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              <p className="font-medium text-foreground">No settings match &ldquo;{searchTerm.trim()}&rdquo;</p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-2 font-medium text-primary hover:underline"
              >
                Clear search
              </button>
            </Card>
          )}

          {/* Keep all cards mounted so in-progress inputs and SingleTabGate state survive tab switches. */}
          <div className={showSection('general') ? 'space-y-4' : 'hidden'}>
            <InterfaceSettingsCard />
            {/* Renders nothing until licensing is turned on in the build (lib/licensing/config.ts). */}
            <LicenseCard />
            <Card className="p-4 shadow-sm text-sm">
              <p className="font-medium">Legal</p>
              <p className="mt-1 text-muted-foreground">
                <Link href="/terms" className="underline hover:text-primary">Terms of Service</Link>
                {' · '}
                <Link href="/refund" className="underline hover:text-primary">Refund and Cancellation Policy</Link>
                {' · '}
                <Link href="/privacy" className="underline hover:text-primary">Privacy Notice</Link>
              </p>
            </Card>
          </div>

          <div className={showSection('data') ? 'space-y-4' : 'hidden'}>
            <BackupRestoreCard />
            <ImportStudentsCard />
          </div>

          <div className={showSection('security') ? 'space-y-4' : 'hidden'}>
            <SingleTabGate
              scope="passcode-settings"
              title="Passcode Protection"
              description="Only one browser tab can change passcode settings at a time while One Tab at a Time is turned on. Close Settings in the other tab or switch to this tab to continue."
            >
              <PasscodeCard />
            </SingleTabGate>
          </div>

          <div className={showSection('goals') ? 'space-y-4' : 'hidden'}>
            <CustomGoalTypesCard />
            <AbcListsCard />
            <CommFunctionsCard />
            <BuiltInGoalsCard />
          </div>

          <div className={showSection('danger') ? 'space-y-4' : 'hidden'}>
            <DeleteDataCard />
          </div>

          {/* Mobile version footer */}
          <div className="lg:hidden text-center text-xs text-muted-foreground pt-2">
            <p>
              Tallymetrics version {process.env.NEXT_PUBLIC_APP_VERSION}
              {process.env.NEXT_PUBLIC_BUILD_ID && ` (build ${process.env.NEXT_PUBLIC_BUILD_ID})`}
              {process.env.NEXT_PUBLIC_BUILD_TIME &&
                ` · built ${new Date(process.env.NEXT_PUBLIC_BUILD_TIME).toLocaleString()}`}
            </p>
            <AppUpdateControl compact />
          </div>
        </main>
      </div>
    </div>
  );
}
