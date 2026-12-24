'use client';

import { useMemo, useState } from 'react';
import type { GoalTemplate, Student } from '@/lib/types';
import { templateMatchesSearch } from '@/lib/helpers';
import { matchesMethodFilter } from '@/lib/capture-methods';
import { getRecentTemplateIds, hasTemplateGoal } from '@/lib/goal-templates';
import { compareDevelopmentalOrder, getDevelopmentalStage } from '@/lib/goal-development';

export type TemplatePickerSortOrder = 'default' | 'developmental';

/**
 * Search and filters for choosing goal templates to give a student: matches the name, full goal text and
 * skill area; filters by capture method, its use, skill area and developmental stage; leaves out archived templates
 * and ones the student already has. With no search or filters, recently assigned templates come first.
 */
export function useTemplatePicker(goalTemplates: GoalTemplate[], student: Pick<Student, 'goals'> | null | undefined, userId: string | undefined) {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethod] = useState<string>('ALL');
  const [useFilter, setUseFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<TemplatePickerSortOrder>('default');

  // A use belongs to one method, so choosing another method starts again at all its uses.
  const setMethodFilter = (method: string) => {
    setMethod(method);
    setUseFilter('ALL');
  };
  const noFilters = !search.trim() && methodFilter === 'ALL' && useFilter === 'ALL' && categoryFilter === 'ALL' && stageFilter === 'ALL' && sortOrder === 'default';

  const categories = useMemo(
    () => Array.from(new Set(goalTemplates.filter(t => !t.isArchived).map(t => t.category).filter((c): c is string => !!c))).sort((a, b) => a.localeCompare(b)),
    [goalTemplates]
  );

  // Read once per template list change; it only changes when a goal is assigned. goalTemplates and student
  // aren't used inside, but they are what change when it does, so they make it read again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recentIds = useMemo(() => getRecentTemplateIds(userId), [userId, goalTemplates, student]);

  const templates = useMemo(() => {
    const rank = (t: GoalTemplate) => (noFilters && recentIds.includes(t.id) ? recentIds.indexOf(t.id) : recentIds.length);
    // Browsing: after the recent ones, your own templates, then the original built-in goals (short, plainly named),
    // then the goal bank's thousand or so, so the list doesn't open on the bank's long names.
    const group = (t: GoalTemplate) => (!noFilters ? 0 : !t.isDefault ? 0 : !t.source && !t.bankId ? 1 : 2);
    const useDevelopmental = sortOrder === 'developmental' || stageFilter !== 'ALL';
    return goalTemplates
      .filter(t => !t.isArchived
        // By capture type or clinical type: see matchesMethodFilter.
        && matchesMethodFilter(t, methodFilter, useFilter)
        && (categoryFilter === 'ALL' || t.category === categoryFilter)
        && (stageFilter === 'ALL' || getDevelopmentalStage(t)?.id === stageFilter)
        && templateMatchesSearch(t, search)
        && !(student && hasTemplateGoal(student, t)))
      .sort((a, b) =>
        useDevelopmental
          ? compareDevelopmentalOrder(a, b)
          : rank(a) - rank(b) || group(a) - group(b) || a.name.localeCompare(b.name),
      );
  }, [goalTemplates, student, search, methodFilter, useFilter, categoryFilter, stageFilter, sortOrder, noFilters, recentIds]);

  const isRecent = (template: GoalTemplate) => noFilters && recentIds.includes(template.id);

  return {
    search,
    setSearch,
    methodFilter,
    setMethodFilter,
    useFilter,
    setUseFilter,
    categoryFilter,
    setCategoryFilter,
    stageFilter,
    setStageFilter,
    sortOrder,
    setSortOrder,
    categories,
    templates,
    isRecent,
  };
}
