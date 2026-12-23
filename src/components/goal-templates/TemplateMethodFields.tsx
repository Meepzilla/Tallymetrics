'use client';

import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import GoalTypeSelect from '@/components/goal-templates/GoalTypeSelect';
import { CLINICAL_CATEGORY_TYPES } from '@/lib/capture-methods';
import { goalTypeLabel } from '@/lib/helpers';
import type { GoalTemplateSchema } from '@/lib/schemas';
import type { GoalType } from '@/lib/types';

type TemplateFormData = z.infer<typeof GoalTemplateSchema>;

const SAME = 'SAME_AS_METHOD';

/**
 * A goal template's data capture method, and the clinical category it is filed under. The category follows the
 * method until another is chosen (an AAC goal recorded as Communication Trials). `savedType` is the category of a
 * template being edited: a clinical one stays when only the method is changed, so an AAC goal is still an AAC goal.
 */
export default function TemplateMethodFields({ form, idPrefix, savedType }: { form: UseFormReturn<TemplateFormData>; idPrefix: string; savedType?: GoalType }) {
  const type = form.watch('type');
  const capture = (form.watch('dataCaptureType') || type) as GoalType;
  const customType = form.watch('customType');
  const isCustom = capture === 'CUSTOM';
  const categories = [...CLINICAL_CATEGORY_TYPES, ...(type === capture || CLINICAL_CATEGORY_TYPES.includes(type) ? [] : [type])]
    .filter(t => t !== capture)
    .sort((a, b) => goalTypeLabel(a).localeCompare(goalTypeLabel(b)));
  return (
    <div className={isCustom ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
      <FormField
        control={form.control}
        name="dataCaptureType"
        render={() => (
          <FormItem>
            <FormLabel htmlFor={`${idPrefix}-method`}>Data Capture Method</FormLabel>
            <GoalTypeSelect
              id={`${idPrefix}-method`}
              type={capture}
              customType={customType}
              placeholder="Select a data capture method"
              onChange={(next, nextCustom) => {
                const keepsCategory = type === savedType && CLINICAL_CATEGORY_TYPES.includes(type);
                const following = type === 'CUSTOM' || (type === capture && !keepsCategory);
                form.setValue('dataCaptureType', next, { shouldDirty: true, shouldValidate: true });
                if (following || next === 'CUSTOM') form.setValue('type', next, { shouldDirty: true });
                form.setValue('customType', nextCustom, { shouldDirty: true, shouldValidate: true });
                if (nextCustom) {
                  if (nextCustom.defaultTarget !== undefined) form.setValue('sessionTargetValue', nextCustom.defaultTarget, { shouldDirty: true });
                  form.setValue('targetDirection', nextCustom.direction, { shouldDirty: true });
                }
              }}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      {!isCustom && (
        <FormField
          control={form.control}
          name="type"
          render={() => (
            <FormItem>
              <FormLabel htmlFor={`${idPrefix}-category`}>Clinical Goal Category</FormLabel>
              <Select value={type === capture ? SAME : type}
                onValueChange={v => { if (v) form.setValue('type', v === SAME ? capture : v as GoalType, { shouldDirty: true, shouldValidate: true }); }}>
                <SelectTrigger id={`${idPrefix}-category`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SAME}>Same as the method</SelectItem>
                  {categories.map(t => <SelectItem key={t} value={t}>{goalTypeLabel(t)}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormDescription>Files the template under another area, such as an AAC goal recorded with Communication Trials.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </div>
  );
}
