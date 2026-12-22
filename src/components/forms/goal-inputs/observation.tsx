'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { NotesTextarea } from '@/components/ui/notes-textarea';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { FormItem, FormLabel, type GoalInputContext } from './shared';

// Data Entry inputs for goal types (see goal-data-input.tsx, which picks the inputs for a goal's type).

/** Qualitative observation and cognitive: notes and a 1-5 rating. */
export function ObservationInputs({ ctx }: { ctx: GoalInputContext }) {
  const { goal, data, isArchived, isLocked, handleChange, handleInteraction } = ctx;
  const ratingValue = data.rating ?? 3;
  const isRated = data.recorded === true || (data.rating !== undefined && Number(data.rating) !== 3);
  const notesId = `obs-notes-${goal.id}`;
  const ratingLabelId = `obs-rating-${goal.id}`;
  return (
    <>
      <FormItem>
        <FormLabel htmlFor={notesId}>Observation Notes</FormLabel>
        <NotesTextarea
          id={notesId}
          value={data.notes || ''}
          onValueChange={v => handleChange('notes', v)}
          placeholder="Describe observed behaviors, participation, etc."
          rows={1}
          className="text-sm"
          disabled={isArchived || isLocked}
        />
      </FormItem>
      <FormItem>
        <FormLabel id={ratingLabelId}>Rating (1-5)</FormLabel>
        <Slider
          value={[ratingValue]}
          min={1} max={5} step={1}
          aria-labelledby={ratingLabelId}
          onValueChange={(value) => handleChange('rating', value[0])}
          className={cn('pt-2', !isRated && 'opacity-60')}
          disabled={isArchived || isLocked}
        />
        <div className="mt-1 flex items-center justify-center gap-2 text-xs">
          {isRated ? (
            <span className="font-medium text-foreground">Rating: {ratingValue} / 5</span>
          ) : (
            <>
              <span className="text-muted-foreground">Not rated yet ({ratingValue})</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 coarse:min-h-11 px-2.5 text-xs touch-manipulation"
                disabled={isArchived || isLocked}
                onClick={(e) => handleInteraction(e, () => handleChange('rating', ratingValue))}
              >
                Record {ratingValue}
              </Button>
            </>
          )}
        </div>
      </FormItem>
    </>
  );
}

/** Prompting: notes (the prompt levels are counted below the inputs). */
export function PromptingInputs({ ctx }: { ctx: GoalInputContext }) {
  const { goal, data, isArchived, isLocked, handleChange } = ctx;
  const notesId = `prompt-notes-${goal.id}`;
  return (
    <FormItem>
      <FormLabel htmlFor={notesId}>Context/Observation Notes</FormLabel>
      <NotesTextarea
        id={notesId}
        value={data.notes || ''}
        onValueChange={v => handleChange('notes', v)}
        placeholder="Describe the task or context for the prompting"
        rows={2}
        className="text-sm"
        disabled={isArchived || isLocked}
      />
    </FormItem>
  );
}
