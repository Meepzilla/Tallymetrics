'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MethodFilterSelect, UsedForFilterSelect } from '@/components/goal-templates/MethodFilterSelects';
import { ListFilter, Search, ArrowUpDown, Layers, TrendingUp, X } from 'lucide-react';
import { CAPTURE_METHODS } from '@/lib/capture-methods';
import { useAuth } from '@/hooks/use-auth';
import { useCustomGoalTypes } from '@/hooks/use-custom-goal-types';
import { DEVELOPMENTAL_STAGES } from '@/lib/goal-development';

export type GoalTemplateSortOrder = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc' | 'developmental';
export type GoalTemplateTab = 'all' | 'custom' | 'builtin' | 'archived';
export type GoalViewMode = 'cards' | 'compact' | 'list';

interface GoalTemplateFiltersProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  /** ALL, a capture method's id, or CUSTOM:<id>. */
  filterMethod: string;
  setFilterMethod: (value: string) => void;
  /** ALL, or one of the method's stored goal types. */
  filterUse: string;
  setFilterUse: (value: string) => void;
  filterCategory: string;
  setFilterCategory: (value: string) => void;
  categories: string[];
  filterStage: string;
  setFilterStage: (value: string) => void;
  sortOrder: GoalTemplateSortOrder;
  setSortOrder: (value: GoalTemplateSortOrder) => void;
  resultCount: number;
  onResetFilters: () => void;
}

const GoalTemplateFilters: React.FC<GoalTemplateFiltersProps> = ({
  searchTerm,
  setSearchTerm,
  filterMethod,
  setFilterMethod,
  filterUse,
  setFilterUse,
  filterCategory,
  setFilterCategory,
  categories,
  filterStage,
  setFilterStage,
  sortOrder,
  setSortOrder,
  resultCount,
  onResetFilters,
}) => {
  const { currentUser } = useAuth();
  const { customTypes } = useCustomGoalTypes(currentUser?.uid);
  const method = CAPTURE_METHODS.find((m) => m.id === filterMethod);
  const methodLabel = method?.label ?? customTypes.find((t) => `CUSTOM:${t.id}` === filterMethod)?.name ?? 'Custom';
  const useLabel = method?.uses.find((u) => u.type === filterUse)?.label;

  const activeStageLabel = React.useMemo(
    () => DEVELOPMENTAL_STAGES.find((stage) => stage.id === filterStage)?.shortLabel ?? filterStage,
    [filterStage]
  );

  const hasFilters = Boolean(searchTerm.trim()) || filterMethod !== 'ALL' || filterCategory !== 'ALL' || filterStage !== 'ALL';

  return (
    <div className="space-y-2.5 pb-4 mb-4 border-b">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(200px,1.6fr)_repeat(5,minmax(135px,1fr))] gap-2">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Search goals, prompts, or skill areas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 w-full"
            aria-label="Search goal templates"
          />
        </div>
        <Select value={filterStage} onValueChange={setFilterStage}>
          <SelectTrigger className="w-full" aria-label="Filter by developmental stage">
            <TrendingUp className="mr-2 h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
            <SelectValue placeholder="All stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All developmental stages</SelectItem>
            {DEVELOPMENTAL_STAGES.map((stage) => (
              <SelectItem key={stage.id} value={stage.id}>
                {stage.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <MethodFilterSelect
          className="w-full"
          allLabel="All methods"
          icon={<ListFilter className="mr-2 h-4 w-4 text-muted-foreground shrink-0" aria-hidden />}
          value={filterMethod}
          onChange={setFilterMethod}
        />
        {categories.length > 0 && (
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-full" aria-label="Filter by skill area">
              <Layers className="mr-2 h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
              <SelectValue placeholder="All skill areas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All skill areas</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={sortOrder} onValueChange={(value) => setSortOrder(value as GoalTemplateSortOrder)}>
          <SelectTrigger className="w-full" aria-label="Sort templates">
            <ArrowUpDown className="mr-2 h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="developmental">Sort: Developmental order</SelectItem>
            <SelectItem value="name-asc">Sort: Name (A–Z)</SelectItem>
            <SelectItem value="name-desc">Sort: Name (Z–A)</SelectItem>
            <SelectItem value="date-desc">Sort: Newest first</SelectItem>
            <SelectItem value="date-asc">Sort: Oldest first</SelectItem>
          </SelectContent>
        </Select>
        {/* Last, and keeping its place when the method has one use, so nothing else moves. */}
        <div className="h-10">
          <UsedForFilterSelect className="w-full" method={filterMethod} value={filterUse} onChange={setFilterUse} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>
            <strong className="text-foreground tabular-nums">{resultCount}</strong>{' '}
            {resultCount === 1 ? 'goal' : 'goals'} shown
          </span>
          {searchTerm.trim() && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              &ldquo;{searchTerm.trim()}&rdquo;
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filterStage !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              Stage: {activeStageLabel}
              <button
                type="button"
                onClick={() => setFilterStage('ALL')}
                aria-label="Clear developmental stage filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filterMethod !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              {methodLabel}
              <button
                type="button"
                onClick={() => setFilterMethod('ALL')}
                aria-label="Clear method filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {useLabel && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              {useLabel}
              <button
                type="button"
                onClick={() => setFilterUse('ALL')}
                aria-label="Clear used for filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filterCategory !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              {filterCategory}
              <button
                type="button"
                onClick={() => setFilterCategory('ALL')}
                aria-label="Clear skill area filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 font-medium text-primary hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
        <span className="hidden sm:inline">
          Switch to <strong className="text-foreground">List</strong> view to scan large banks quickly
        </span>
      </div>
    </div>
  );
};

export default GoalTemplateFilters;
