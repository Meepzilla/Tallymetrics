'use client';

import React, { useId, useState } from 'react';
import { ClipboardList, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { soapNoteText, soapObjectiveText, soapPlanStart, type WholeSessionNote } from '@/lib/session-result';

// Copy as SOAP: the generated note under Objective, with Subjective, Assessment and Plan for the clinician to write.
// Plan starts from the goals' typed next steps, as written, until the clinician changes it. What is typed here is
// only for the copy: it is never saved, and closing the form clears it.

export default function SoapNoteForm({ note, studentName, compact = false }: { note: WholeSessionNote | null; studentName?: string; compact?: boolean }) {
  const { toast } = useToast();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [subjective, setSubjective] = useState('');
  const [assessment, setAssessment] = useState('');
  // null until the clinician edits the Plan: it then shows the next steps as they are now.
  const [plan, setPlan] = useState<string | null>(null);
  if (!note) return null;
  const planText = plan ?? soapPlanStart(note);

  const close = () => { setOpen(false); setSubjective(''); setAssessment(''); setPlan(null); };
  const copy = async () => {
    const ok = window.confirm(
      `This note is about ${studentName || 'this student'} and is plain text once it leaves the app. ` +
        'Paste it only somewhere your district approves for student records. Continue?',
    );
    if (!ok) return;
    try {
      await navigator.clipboard.writeText(soapNoteText(note, { subjective, assessment, plan: planText }));
      toast({ title: 'SOAP note copied', description: 'What you typed here is not saved in the app.' });
    } catch {
      toast({ title: "Couldn't copy", description: 'Select the text and copy it instead.', variant: 'destructive' });
    }
  };

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={() => setOpen(true)}>
        <ClipboardList className="mr-1.5 h-4 w-4" aria-hidden />
        Copy as SOAP
      </Button>
    );
  }

  const field = (key: string, label: string, value: string, onChange: (v: string) => void, hint: string) => (
    <div className="space-y-1">
      <label htmlFor={`${id}-${key}`} className="font-semibold">{label}</label>
      <Textarea id={`${id}-${key}`} rows={compact ? 2 : 3} value={value} onChange={e => onChange(e.target.value)} placeholder={hint} />
    </div>
  );

  return (
    <section className={`w-full space-y-3 rounded-md border p-3 ${compact ? 'text-xs' : 'text-sm'}`} aria-label="SOAP note" data-testid="soap-form">
      <p className="text-muted-foreground">Objective is written from the session data. Type the other sections if you want them; nothing typed here is saved.</p>
      {field('subjective', 'Subjective', subjective, setSubjective, 'Optional: what the student or others reported')}
      <div className="space-y-1">
        <p className="font-semibold">Objective</p>
        <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-2" data-testid="soap-objective">{soapObjectiveText(note)}</p>
      </div>
      {field('assessment', 'Assessment', assessment, setAssessment, 'Optional: your interpretation')}
      {field('plan', 'Plan', planText, v => setPlan(v), 'Optional: next steps (starts from the goals\u2019 next steps)')}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" className="min-h-10" onClick={close}>Close</Button>
        <Button type="button" size="sm" className="min-h-10" onClick={copy}>
          <Copy className="mr-1.5 h-4 w-4" aria-hidden />
          Copy SOAP note
        </Button>
      </div>
    </section>
  );
}
