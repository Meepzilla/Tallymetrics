'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import type { GoalTemplate } from '@/lib/types';
import { defaultTemplateKey } from '@/lib/goal-constants';

interface GoalBankDetails {
  purpose: string;
  activityIdeas: string[];
  tags?: Record<string, string>;
}

// Purpose and activity ideas for built-in templates. Kept out of the app bundle and the stored templates, and
// loaded the first time a goal's details are opened. Goal bank templates are looked up by bankId in details.json
// (written by scripts/import-goal-bank.py, with tags); the other built-in templates by the name they were added
// under, in built-in-details.json.
const loaded = new Map<string, Promise<Record<string, GoalBankDetails>>>();
function loadDetails(url: string) {
  let promise = loaded.get(url);
  if (!promise) {
    promise = fetch(url).then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    loaded.set(url, promise);
    promise.catch(() => { loaded.delete(url); });
  }
  return promise;
}

export default function GoalBankDetailsDialog({ template, onClose }: { template: GoalTemplate | null; onClose: () => void }) {
  // undefined while loading; null when there are none for this goal.
  const [details, setDetails] = useState<GoalBankDetails | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDetails(undefined);
    setError(null);
    if (!template) return;
    const key = template.bankId ?? defaultTemplateKey(template);
    loadDetails(template.bankId ? '/goal-bank/details.json' : '/goal-bank/built-in-details.json')
      .then(all => setDetails(Object.hasOwn(all, key) ? all[key] : null))
      .catch(() => setError("Details couldn't be loaded. Connect to the internet once so the app can store them."));
  }, [template]);

  return (
    <Dialog open={!!template} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template?.name}</DialogTitle>
          <DialogDescription>
            {[template?.category, template?.source].filter(Boolean).join(' · ')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          {template?.generatedSmartGoal && (
            <section>
              <h3 className="font-semibold mb-1">Goal</h3>
              <p>{template.generatedSmartGoal}</p>
            </section>
          )}
          {error && <p className="text-destructive">{error}</p>}
          {details === null && <p className="text-muted-foreground">No purpose or activity ideas for this goal.</p>}
          {details === undefined && !error && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
          {details && (
            <>
              {details.purpose && (
                <section>
                  <h3 className="font-semibold mb-1">Purpose</h3>
                  <p className="text-muted-foreground">{details.purpose}</p>
                </section>
              )}
              {details.activityIdeas.length > 0 && (
                <section>
                  <h3 className="font-semibold mb-1">Activity Ideas</h3>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    {details.activityIdeas.map((idea, i) => <li key={i}>{idea}</li>)}
                  </ul>
                </section>
              )}
              {details.tags && Object.keys(details.tags).length > 0 && (
                <section>
                  <h3 className="font-semibold mb-1">Tags</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(details.tags).flatMap(([key, value]) =>
                      value.split(';').map(v => v.trim()).filter(Boolean).map(v => (
                        <Badge key={`${key}-${v}`} variant="outline" title={key}>{key}: {v}</Badge>
                      ))
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
