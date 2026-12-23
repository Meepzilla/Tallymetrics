'use client';

import React from 'react';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CAPTURE_METHOD_GROUPS, CAPTURE_METHODS } from '@/lib/capture-methods';
import { useAuth } from '@/hooks/use-auth';
import { useCustomGoalTypes } from '@/hooks/use-custom-goal-types';

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  /** The "no filter" entry, worded to match the filters beside it. */
  allLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}

/** Goal template filter by capture method: ALL, a method's id, or CUSTOM:<id> for one of the user's own goal types. */
export function MethodFilterSelect({ value, onChange, allLabel = 'All Methods', icon, className }: FilterSelectProps) {
  const { currentUser } = useAuth();
  const { customTypes } = useCustomGoalTypes(currentUser?.uid);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label="Filter by method">
        {icon}
        <SelectValue placeholder={allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">{allLabel}</SelectItem>
        {CAPTURE_METHOD_GROUPS.map(group => (
          <SelectGroup key={group.id}>
            <SelectLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">{group.label}</SelectLabel>
            {CAPTURE_METHODS.filter(m => m.group === group.id).map(m => (
              <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
            ))}
          </SelectGroup>
        ))}
        {customTypes.filter(t => !t.isArchived).map(ct => (
          <SelectItem key={ct.id} value={`CUSTOM:${ct.id}`}>{ct.name} (custom)</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Narrows a method to one of its uses; nothing for a method with a single use, a custom type or no method. */
export function UsedForFilterSelect({ method, value, onChange, icon, className }: Omit<FilterSelectProps, 'allLabel'> & { method: string }) {
  const uses = CAPTURE_METHODS.find(m => m.id === method)?.uses ?? [];
  if (uses.length < 2) return null;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label="Used for">
        {icon}
        <SelectValue placeholder="All uses" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All uses</SelectItem>
        {uses.map(use => (
          <SelectItem key={use.type} value={use.type}>{use.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
