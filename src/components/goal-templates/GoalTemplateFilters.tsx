'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GOAL_TYPES } from '@/lib/goal-constants';
import { ListFilter, Search, ArrowUpDown, Layers, X } from 'lucide-react';
import { goalTypeLabel } from '@/lib/helpers';

export type GoalTemplateSortOrder = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc';
export type GoalTemplateTab = 'all' | 'custom' | 'builtin' | 'archived';
export type GoalViewMode = 'cards' | 'compact' | 'list';

interface GoalTemplateFiltersProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  filterType: string;
  setFilterType: (value: string) => void;
  filterCategory: string;
  setFilterCategory: (value: string) => void;
  categories: string[];
  sortOrder: GoalTemplateSortOrder;
  setSortOrder: (value: GoalTemplateSortOrder) => void;
  resultCount: number;
  onResetFilters: () => void;
}

const GoalTemplateFilters: React.FC<GoalTemplateFiltersProps> = ({
  searchTerm,
  setSearchTerm,
  filterType,
  setFilterType,
  filterCategory,
  setFilterCategory,
  categories,
  sortOrder,
  setSortOrder,
  resultCount,
  onResetFilters,
}) => {
  const sortedGoalTypes = React.useMemo(
    () => Object.values(GOAL_TYPES).sort((a, b) => a.localeCompare(b)),
    []
  );

  const hasFilters = Boolean(searchTerm.trim()) || filterType !== 'ALL' || filterCategory !== 'ALL';

  return (
    <div className="space-y-2.5 pb-4 mb-4 border-b">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.8fr)_repeat(3,minmax(145px,1fr))] gap-2">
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
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-full" aria-label="Filter by goal type">
            <ListFilter className="mr-2 h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
            <SelectValue placeholder="All goal types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All goal types</SelectItem>
            {sortedGoalTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {goalTypeLabel(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
            <SelectItem value="name-asc">Sort: Name (A–Z)</SelectItem>
            <SelectItem value="name-desc">Sort: Name (Z–A)</SelectItem>
            <SelectItem value="date-desc">Sort: Newest first</SelectItem>
            <SelectItem value="date-asc">Sort: Oldest first</SelectItem>
          </SelectContent>
        </Select>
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
          {filterType !== 'ALL' && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2.5 py-0.5 text-foreground">
              {goalTypeLabel(filterType)}
              <button
                type="button"
                onClick={() => setFilterType('ALL')}
                aria-label="Clear goal type filter"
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
