'use client';

import React, { Suspense, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { LazyBoundary, retryableLazy } from '@/components/ui/lazy-boundary';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/use-auth';
import { useCustomGoalTypes } from '@/hooks/use-custom-goal-types';
import { CAPTURE_METHOD_GROUPS, captureMethodOf, isRetiredType, searchCaptureMethods, type CaptureSearchResult } from '@/lib/capture-methods';
import { CUSTOM_MEASURE_KIND_INFO, cloneCustomGoalType } from '@/lib/goal-types/custom';
import { goalTypeLabel } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import type { CustomGoalType, GoalType } from '@/lib/types';

// Picks how a goal's data is recorded: first the method (searchable, by its name or the older goal type names),
// then what it is used for, where one method serves several kinds of goal. See capture-methods.ts.

const CustomGoalTypeModal = retryableLazy(() => import('@/components/modals/custom-goal-type-modal'));

interface GoalTypeSelectProps {
  id?: string;
  type: GoalType;
  customType?: CustomGoalType;
  onChange: (type: GoalType, customType?: CustomGoalType) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Names the picker where no label points at it. */
  ariaLabel?: string;
  /** Whether custom goal types are offered (and can be made). */
  allowCustom?: boolean;
  compact?: boolean;
}

interface Option {
  key: string;
  label: string;
  detail: string;
  color?: string;
  selected: boolean;
  choose: () => void;
}

export default function GoalTypeSelect({
  id,
  type,
  customType,
  onChange,
  disabled,
  placeholder = 'Select a goal type',
  ariaLabel,
  allowCustom = true,
  compact,
}: GoalTypeSelectProps) {
  const { currentUser } = useAuth();
  const { customTypes, saveCustomType } = useCustomGoalTypes(currentUser?.uid);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const triggerId = id ?? `${baseId}-method`;

  // A goal recorded with a type no longer offered keeps it as a choice while it is edited, so trying another
  // method can be undone.
  const [retiredType, setRetiredType] = useState<GoalType | null>(null);
  if (isRetiredType(type) && retiredType !== type) setRetiredType(type);

  const method = captureMethodOf(type);
  const availableCustomTypes = useMemo(() => {
    const active = customTypes.filter(t => !t.isArchived);
    if (type === 'CUSTOM' && customType && !active.some(t => t.id === customType.id)) {
      return [customType, ...active];
    }
    return active;
  }, [customTypes, type, customType]);

  const isCustom = type === 'CUSTOM';
  const currentLabel = isCustom ? customType?.name : method?.label ?? (type ? goalTypeLabel(type) : undefined);

  const pick = (nextType: GoalType, nextCustom?: CustomGoalType) => {
    setOpen(false);
    onChange(nextType, nextCustom);
  };

  const searching = query.trim() !== '';
  const methodOption = ({ method: m, use, replaces }: CaptureSearchResult): Option => ({
    key: use ? `${m.id}:${use.type}` : m.id,
    label: use ? `${m.label}: ${use.label}` : m.label,
    detail: replaces ? `Replaces ${replaces} for new goals` : m.description,
    selected: use ? type === use.type : m === method,
    // Picking the method the goal already has keeps its use.
    choose: () => (!use && m === method ? setOpen(false) : pick((use ?? m.uses[0]).type)),
  });
  const results = searchCaptureMethods(query);
  const lowerQuery = query.trim().toLowerCase();
  const customOptions: Option[] = !allowCustom ? [] : availableCustomTypes
    .filter(ct => !searching || `${ct.name} ${CUSTOM_MEASURE_KIND_INFO[ct.kind].shortLabel}`.toLowerCase().includes(lowerQuery))
    .map(ct => ({
      key: `CUSTOM:${ct.id}`, label: ct.name, detail: CUSTOM_MEASURE_KIND_INFO[ct.kind].shortLabel, color: ct.color,
      selected: isCustom && customType?.id === ct.id, choose: () => pick('CUSTOM', cloneCustomGoalType(ct)),
    }));
  const groups: { label: string; options: Option[] }[] = [
    { label: 'My custom types', options: customOptions },
    ...(searching
      ? [{ label: 'Matches', options: results.map(methodOption) }]
      : CAPTURE_METHOD_GROUPS.map(g => ({ label: g.label, options: results.filter(r => r.method.group === g.id).map(methodOption) }))),
  ].filter(g => g.options.length > 0);
  const options = groups.flatMap(g => g.options);
  const active = Math.min(activeIndex, options.length - 1);
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const openChanged = (next: boolean) => {
    if (next) {
      setQuery('');
      setActiveIndex(0);
    }
    setOpen(next);
  };
  const moveTo = (index: number) => {
    if (!options.length) return;
    const next = (index + options.length) % options.length;
    setActiveIndex(next);
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView?.({ block: 'nearest' });
  };
  const onSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveTo(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveTo(active - 1); }
    else if (e.key === 'Enter') {
      // The list is inside the goal's form: Enter picks the choice, and must not submit it.
      e.preventDefault();
      e.stopPropagation();
      options[active]?.choose();
    }
  };

  const uses = method ? [...method.uses, ...(method.retired ?? []).filter(u => u.type === type || u.type === retiredType)] : [];

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={openChanged} modal>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={triggerId}
            aria-label={ariaLabel ? `${ariaLabel}: ${currentLabel ?? placeholder}` : undefined}
            disabled={disabled}
            className={cn(
              'flex w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-left ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
              compact ? 'h-8 text-xs' : 'h-10 text-sm',
            )}
          >
            <span className={cn('truncate', !currentLabel && 'text-muted-foreground')}>{currentLabel ?? placeholder}</span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] p-0" aria-label="Choose how data is recorded">
          <div className="relative border-b p-2">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              role="combobox"
              aria-expanded
              aria-controls={`${baseId}-list`}
              aria-activedescendant={options.length ? optionId(active) : undefined}
              aria-autocomplete="list"
              aria-label="Search methods and goal types"
              placeholder="Search, e.g. articulation or timer"
              value={query}
              onChange={e => { setQuery(e.target.value); setActiveIndex(0); }}
              onKeyDown={onSearchKeyDown}
              className="h-9 pl-8"
            />
          </div>
          <div ref={listRef} id={`${baseId}-list`} role="listbox" aria-label="Data capture methods"
            className="max-h-[min(20rem,50vh)] overflow-y-auto overscroll-contain p-1">
            {groups.map(group => (
              <div key={group.label} role="group" aria-label={group.label}>
                <div className="px-2 pb-1 pt-2 text-[11px] uppercase tracking-wider text-muted-foreground" aria-hidden>{group.label}</div>
                {group.options.map(option => {
                  const index = options.indexOf(option);
                  return (
                    <div
                      key={option.key}
                      id={optionId(index)}
                      data-index={index}
                      role="option"
                      aria-selected={option.selected}
                      onClick={option.choose}
                      onMouseMove={() => { if (index !== active) setActiveIndex(index); }}
                      className={cn('flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5', index === active && 'bg-accent text-accent-foreground')}
                    >
                      <Check className={cn('h-4 w-4 shrink-0', !option.selected && 'invisible')} aria-hidden />
                      {option.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: option.color }} aria-hidden />}
                      <span className="min-w-0">
                        <span className="block text-sm">{option.label}</span>
                        <span className={cn('block text-xs', index === active ? 'text-accent-foreground' : 'text-muted-foreground')}>{option.detail}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {options.length === 0 && <p role="status" className="px-3 pb-3 text-sm text-muted-foreground">No method matches “{query.trim()}”.</p>}
          {allowCustom && (
            <button
              type="button"
              onClick={() => { setOpen(false); setIsBuilderOpen(true); }}
              className="flex min-h-11 w-full items-center gap-2 border-t px-3 text-sm font-medium text-primary hover:bg-accent focus:outline-none focus-visible:bg-accent"
            >
              <Plus className="h-4 w-4" aria-hidden /> Create a new goal type…
            </button>
          )}
        </PopoverContent>
      </Popover>

      {uses.length > 1 && (
        <div className="space-y-1">
          <Label htmlFor={`${triggerId}-use`} className={compact ? 'sr-only' : 'text-xs text-muted-foreground'}>
            {ariaLabel ? `Used for, ${ariaLabel}` : 'Used for'}
          </Label>
          <Select value={type} onValueChange={v => { if (v) onChange(v as GoalType, undefined); }} disabled={disabled}>
            <SelectTrigger id={`${triggerId}-use`} className={compact ? 'h-8 text-xs' : undefined}><SelectValue /></SelectTrigger>
            <SelectContent>
              {uses.map(u => <SelectItem key={u.type} value={u.type}>{u.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      {isBuilderOpen && (
        <LazyBoundary label="The goal type editor" onDismiss={() => setIsBuilderOpen(false)}>
          <Suspense fallback={null}>
            <CustomGoalTypeModal
              isOpen={isBuilderOpen}
              onClose={() => setIsBuilderOpen(false)}
              saveCustomType={saveCustomType}
              onSave={(saved) => {
                onChange('CUSTOM', cloneCustomGoalType(saved));
              }}
            />
          </Suspense>
        </LazyBoundary>
      )}
    </div>
  );
}
