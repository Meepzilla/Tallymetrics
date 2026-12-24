'use client';

import React, { useState, useMemo, Suspense, useEffect, useRef } from 'react';
import { LazyBoundary, retryableLazy } from '@/components/ui/lazy-boundary';
import { useStudentData } from '@/hooks/use-student-data';
import type { GoalTemplate } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  PlusCircle, Edit, Trash2, Info, BrainCircuit, Archive, ArchiveRestore, UserPlus, CopyCheck, MoreHorizontal,
} from 'lucide-react';
import { getHideBuiltInGoals, setHideBuiltInGoals } from '@/lib/builtin-goals';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { matchesMethodFilter } from '@/lib/capture-methods';
import { formatGoalTarget, goalTypeLabel } from '@/lib/helpers';
import { compareDevelopmentalOrder, getDevelopmentalStage } from '@/lib/goal-development';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import GoalTemplateFilters, {
  type GoalTemplateSortOrder,
  type GoalTemplateTab,
  type GoalViewMode,
} from '@/components/goal-templates/GoalTemplateFilters';
import GoalTextPopover from '@/components/forms/GoalTextPopover';
import { DataLoadWarning } from '@/components/DataLoadWarning';

// Lazy load modals
const AddGoalTemplateModal = retryableLazy(() => import('@/components/modals/add-goal-template-modal'));
const EditGoalTemplateModal = retryableLazy(() => import('@/components/modals/edit-goal-template-modal'));
const ConfirmationModal = retryableLazy(() => import('@/components/modals/confirmation-modal'));
const GoalBankDetailsDialog = retryableLazy(() => import('@/components/goal-templates/GoalBankDetailsDialog'));
const AssignTemplateDialog = retryableLazy(() => import('@/components/goal-templates/AssignTemplateDialog'));
const DuplicateFinderDialog = retryableLazy(() => import('@/components/goal-templates/DuplicateFinderDialog'));

// Templates rendered at first and per "Show more": the goal bank has over 1,000.
const PAGE_SIZE = 60;

export default function GoalTemplatesPage() {
  const {
    goalTemplates,
    loading,
    error,
    isAddGoalTemplateModalOpen,
    openAddGoalTemplateModal,
    closeAddGoalTemplateModal,
    openEditGoalTemplateModal,
    closeEditGoalTemplateModal,
    openDeleteConfirmationModal,
    editingGoalTemplate,
    deletingStudent,
    updateGoalTemplate,
    deleteGoalTemplate,
    closeDeleteConfirmationModal,
  } = useStudentData();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMethod, setMethod] = useState<string>('ALL');
  const [filterUse, setFilterUse] = useState<string>('ALL');
  // A use belongs to one method, so choosing another method starts again at all its uses.
  const setFilterMethod = (method: string) => {
    setMethod(method);
    setFilterUse('ALL');
  };
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStage, setFilterStage] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [detailsTemplate, setDetailsTemplate] = useState<GoalTemplate | null>(null);
  const [viewMode, setViewMode] = useState<GoalViewMode>('cards');
  const [sortOrder, setSortOrder] = useState<GoalTemplateSortOrder>('name-asc');
  const [activeTab, setActiveTab] = useState<GoalTemplateTab>('all');
  // Read from the device after the first render (the page is made at build time).
  useEffect(() => {
    if (getHideBuiltInGoals()) setActiveTab('custom');
  }, []);
  const [builtInToDelete, setBuiltInToDelete] = useState<GoalTemplate | null>(null);
  const [assigningTemplate, setAssigningTemplate] = useState<GoalTemplate | null>(null);
  const [isDuplicateFinderOpen, setIsDuplicateFinderOpen] = useState(false);

  // The Add, Edit and Archive/Delete template dialogs are kept in app-wide state, so one left open when the page is
  // left (Back, a sidebar link) would show again on the next visit and act on the template as it was then. They
  // close when the page closes (as the profile's dialogs do).
  const deletingRef = useRef(deletingStudent);
  deletingRef.current = deletingStudent;
  useEffect(() => () => {
    closeAddGoalTemplateModal();
    closeEditGoalTemplateModal();
    if (deletingRef.current?.type === 'goalTemplate') closeDeleteConfirmationModal();
  }, [closeAddGoalTemplateModal, closeEditGoalTemplateModal, closeDeleteConfirmationModal]);

  const tabCounts = useMemo(() => {
    let all = 0;
    let custom = 0;
    let builtin = 0;
    let archived = 0;
    for (const t of goalTemplates) {
      if (t.isArchived) {
        archived += 1;
      } else {
        all += 1;
        if (t.isDefault) builtin += 1;
        else custom += 1;
      }
    }
    return { all, custom, builtin, archived };
  }, [goalTemplates]);

  const filteredAndSortedTemplates = useMemo(() => {
    const getSafeTimestamp = (date: Date | string): number => {
      if (date instanceof Date) return date.getTime();
      if (typeof date === 'string') return new Date(date).getTime();
      return 0;
    };

    let templates = goalTemplates.filter((template) => {
      if (activeTab === 'archived') return Boolean(template.isArchived);
      if (template.isArchived) return false;
      if (activeTab === 'custom') return !template.isDefault;
      if (activeTab === 'builtin') return Boolean(template.isDefault);
      return true;
    });

    if (filterMethod !== 'ALL') {
      templates = templates.filter((template) => matchesMethodFilter(template, filterMethod, filterUse));
    }
    if (filterCategory !== 'ALL') {
      templates = templates.filter((template) => template.category === filterCategory);
    }
    if (filterStage !== 'ALL') {
      templates = templates.filter((template) => getDevelopmentalStage(template)?.id === filterStage);
    }

    // Keyword filter: every word must appear in the name, goal text or skill area.
    if (searchTerm.trim()) {
      const searchWords = searchTerm.toLowerCase().split(' ').filter((word) => word);
      templates = templates.filter((template) => {
        const templateText = `${template.name} ${template.smartGoalPrompt || ''} ${template.generatedSmartGoal || ''} ${template.category || ''}`.toLowerCase();
        return searchWords.every((word) => templateText.includes(word));
      });
    }

    templates.sort((a, b) => {
      switch (sortOrder) {
        case 'developmental':
          return compareDevelopmentalOrder(a, b);
        case 'date-asc':
          return getSafeTimestamp(a.createdAt) - getSafeTimestamp(b.createdAt);
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'date-desc':
        default:
          return getSafeTimestamp(b.createdAt) - getSafeTimestamp(a.createdAt);
      }
    });

    return templates;
  }, [goalTemplates, activeTab, filterMethod, filterUse, filterCategory, filterStage, searchTerm, sortOrder]);

  // Only the skill areas of the goals visible in the current tab.
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          goalTemplates
            .filter((t) => {
              if (activeTab === 'archived') return Boolean(t.isArchived);
              if (t.isArchived) return false;
              if (activeTab === 'custom') return !t.isDefault;
              if (activeTab === 'builtin') return Boolean(t.isDefault);
              return true;
            })
            .map((t) => t.category)
            .filter((c): c is string => Boolean(c))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [goalTemplates, activeTab]
  );

  // Start again from the top when the list changes.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeTab, filterMethod, filterUse, filterCategory, filterStage, searchTerm, sortOrder]);

  const handleTabChange = (tab: GoalTemplateTab) => {
    setActiveTab(tab);
    if (tab === 'custom') setHideBuiltInGoals(true);
    else if (tab === 'all' || tab === 'builtin') setHideBuiltInGoals(false);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setFilterMethod('ALL');
    setFilterCategory('ALL');
    setFilterStage('ALL');
  };

  // The dialog gets the template as it is: its title and button read the current state ("Archive" for a visible
  // template) and it flips isArchived itself when confirmed.
  const handleArchiveToggle = (template: GoalTemplate) => {
    openDeleteConfirmationModal(template, 'goalTemplate');
  };

  const renderOverflowMenu = (template: GoalTemplate) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          aria-label={`More actions for ${template.name}`}
          title="More actions"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {template.isDefault && (
          <DropdownMenuItem onClick={() => setDetailsTemplate(template)}>
            <Info className="mr-2 h-4 w-4" /> Purpose &amp; ideas
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => openEditGoalTemplateModal(template)}>
          <Edit className="mr-2 h-4 w-4" /> Edit template
        </DropdownMenuItem>
        {template.isDefault ? (
          <DropdownMenuItem onClick={() => handleArchiveToggle(template)}>
            {template.isArchived ? (
              <>
                <ArchiveRestore className="mr-2 h-4 w-4 text-green-600" /> Restore to library
              </>
            ) : (
              <>
                <Archive className="mr-2 h-4 w-4 text-orange-600" /> Archive
              </>
            )}
          </DropdownMenuItem>
        ) : (
          template.isArchived && (
            <DropdownMenuItem onClick={() => void updateGoalTemplate(template.id, { isArchived: false })}>
              <ArchiveRestore className="mr-2 h-4 w-4 text-green-600" /> Restore to library
            </DropdownMenuItem>
          )
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() =>
            template.isDefault
              ? setBuiltInToDelete(template)
              : openDeleteConfirmationModal(template, 'goalTemplate')
          }
        >
          <Trash2 className="mr-2 h-4 w-4" /> Delete…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const tabs: Array<{ id: GoalTemplateTab; label: string; count: number }> = [
    { id: 'all', label: 'All Active', count: tabCounts.all },
    { id: 'custom', label: 'My Goals', count: tabCounts.custom },
    { id: 'builtin', label: 'Built-in Bank', count: tabCounts.builtin },
    { id: 'archived', label: 'Archived', count: tabCounts.archived },
  ];

  const hasFilters = Boolean(searchTerm.trim()) || filterMethod !== 'ALL' || filterCategory !== 'ALL' || filterStage !== 'ALL';
  const visibleTemplates = filteredAndSortedTemplates.slice(0, visibleCount);

  return (
    <div className="space-y-5">
      {/* One list that can't be read doesn't stop the page: what loaded is shown. */}
      <DataLoadWarning error={error} />
      {isAddGoalTemplateModalOpen && (
        <LazyBoundary label="Add Goal Template dialog" onDismiss={closeAddGoalTemplateModal}>
          <Suspense fallback={null}><AddGoalTemplateModal /></Suspense>
        </LazyBoundary>
      )}
      {detailsTemplate && (
        <LazyBoundary label="Goal Details dialog" onDismiss={() => setDetailsTemplate(null)}>
          <Suspense fallback={null}><GoalBankDetailsDialog template={detailsTemplate} onClose={() => setDetailsTemplate(null)} /></Suspense>
        </LazyBoundary>
      )}
      {assigningTemplate && (
        <LazyBoundary label="Assign Goal dialog" onDismiss={() => setAssigningTemplate(null)}>
          <Suspense fallback={null}><AssignTemplateDialog template={assigningTemplate} onClose={() => setAssigningTemplate(null)} /></Suspense>
        </LazyBoundary>
      )}
      {isDuplicateFinderOpen && (
        <LazyBoundary label="Duplicate Finder dialog" onDismiss={() => setIsDuplicateFinderOpen(false)}>
          <Suspense fallback={null}><DuplicateFinderDialog open onClose={() => setIsDuplicateFinderOpen(false)} /></Suspense>
        </LazyBoundary>
      )}
      {editingGoalTemplate && (
        <LazyBoundary label="Edit Goal Template dialog" onDismiss={closeEditGoalTemplateModal}>
          <Suspense fallback={null}><EditGoalTemplateModal templateToEdit={editingGoalTemplate} /></Suspense>
        </LazyBoundary>
      )}
      {/* A built-in template is archived or unarchived (by its current state; never archived reads as visible), a
          template of your own is deleted. */}
      {deletingStudent && deletingStudent.type === 'goalTemplate' && (
        <LazyBoundary label="Confirmation dialog" onDismiss={closeDeleteConfirmationModal}>
          <Suspense fallback={null}>
            <ConfirmationModal
              isOpen={!!deletingStudent}
              onClose={() => closeDeleteConfirmationModal()}
              title={
                (deletingStudent.item as GoalTemplate)?.isDefault
                  ? ((deletingStudent.item as GoalTemplate).isArchived ? 'Unarchive Default Template' : 'Archive Default Template')
                  : `Delete Template: ${(deletingStudent.item as GoalTemplate)?.name}`
              }
              description={
                (deletingStudent.item as GoalTemplate)?.isDefault
                  ? ((deletingStudent.item as GoalTemplate).isArchived
                      ? 'This will make the template visible in the main library again. Are you sure?'
                      : 'Archiving a default template will hide it from the main library. You can view and unarchive it later. Are you sure?')
                  : 'Are you sure you want to permanently delete this custom goal template? This action cannot be undone.'
              }
              itemToDelete={(deletingStudent.item as GoalTemplate)?.isDefault ? undefined : (deletingStudent.item as GoalTemplate)}
              itemToUpdate={(deletingStudent.item as GoalTemplate)?.isDefault ? (deletingStudent.item as GoalTemplate) : undefined}
              updateAction={(id, data) => updateGoalTemplate(id, data)}
              confirmText={
                (deletingStudent.item as GoalTemplate)?.isDefault
                  ? ((deletingStudent.item as GoalTemplate).isArchived ? 'Yes, Unarchive' : 'Yes, Archive')
                  : 'Yes, Delete'
              }
              deleteActionType="goalTemplate"
            />
          </Suspense>
        </LazyBoundary>
      )}

      <AlertDialog open={!!builtInToDelete} onOpenChange={(open) => { if (!open) setBuiltInToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this built-in goal?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{builtInToDelete?.name}&rdquo; will be removed from the Goals library and the goal picker. Goals already given to students are kept. You can restore it any time in Settings → Built-in goals.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (builtInToDelete) void deleteGoalTemplate(builtInToDelete.id); setBuiltInToDelete(null); }}>
              Yes, Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 tracking-tight">
            <BrainCircuit className="h-7 w-7 text-primary" />
            Goals Library
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Browse built-in SLP goals and your custom templates. Assign directly to students.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setIsDuplicateFinderOpen(true)} size="sm" variant="outline">
            <CopyCheck className="mr-2 h-4 w-4" /> Find Duplicates
          </Button>
          <Button onClick={() => openAddGoalTemplateModal()} size="sm">
            <PlusCircle className="mr-2 h-4 w-4" /> New Goal
          </Button>
        </div>
      </div>

      <Card className="shadow-md overflow-hidden">
        {/* Segmented tabs + layout switcher */}
        <div className="flex flex-wrap items-end justify-between gap-2 px-4 sm:px-6 pt-3 border-b bg-card">
          <nav className="flex gap-1 overflow-x-auto" aria-label="Goal source filter">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors',
                    isActive
                      ? 'border-primary text-foreground font-semibold'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none',
                      isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div
            role="group"
            aria-label="Layout mode"
            className="inline-flex rounded-md border bg-muted/60 p-0.5 mb-2 shrink-0"
          >
            {([
              ['cards', 'Cards'],
              ['compact', 'Compact'],
              ['list', 'List'],
            ] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={cn(
                  'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === mode
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <CardContent className="p-4 sm:p-6">
          <GoalTemplateFilters
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            filterMethod={filterMethod}
            setFilterMethod={setFilterMethod}
            filterUse={filterUse}
            setFilterUse={setFilterUse}
            filterCategory={filterCategory}
            setFilterCategory={setFilterCategory}
            categories={categories}
            filterStage={filterStage}
            setFilterStage={setFilterStage}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            resultCount={filteredAndSortedTemplates.length}
            onResetFilters={resetFilters}
          />

          {loading && (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => <TemplateCardSkeleton key={i} />)}
            </div>
          )}

          {!loading && filteredAndSortedTemplates.length === 0 && (
            <div className="text-center py-12 px-4 rounded-lg border border-dashed text-muted-foreground">
              <Info className="mx-auto h-10 w-10 mb-3 text-primary/80" />
              <p className="font-medium text-foreground">No matching goals</p>
              <p className="text-sm mt-1">
                {hasFilters
                  ? 'Try removing a filter or searching with different keywords.'
                  : activeTab === 'archived'
                    ? 'Archived templates will appear here.'
                    : 'Create a custom goal template to get started.'}
              </p>
              {hasFilters && (
                <Button variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          )}

          {!loading && filteredAndSortedTemplates.length > 0 && viewMode === 'list' && (
            <div className="rounded-lg border overflow-x-auto bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Goal</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Skill Area</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleTemplates.map((template) => {
                    const preview = template.generatedSmartGoal || template.smartGoalPrompt || '';
                    return (
                      <TableRow key={template.id} className={cn(template.isArchived && 'opacity-65')}>
                        <TableCell className="max-w-[340px]">
                          <div className="font-medium text-foreground leading-snug">
                            <GoalTextPopover name={template.name} smartGoal={template.generatedSmartGoal} description={template.smartGoalPrompt} className="break-words" />
                          </div>
                          {preview && (
                            <div className="text-xs text-muted-foreground truncate mt-0.5" title={preview}>
                              {preview}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="secondary" className="whitespace-nowrap inline-flex items-center gap-1">
                              {template.type === 'CUSTOM' && template.customType?.color && (
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: template.customType.color }}
                                  aria-hidden
                                />
                              )}
                              {goalTypeLabel(template.type, template.customType)}
                            </Badge>
                            {template.dataCaptureType && template.dataCaptureType !== template.type && template.type !== 'CUSTOM' && (
                              <Badge variant="outline" className="whitespace-nowrap">
                                Capture: {goalTypeLabel(template.dataCaptureType)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {template.category || '—'}
                        </TableCell>
                        <TableCell>
                          {template.sessionTargetValue !== undefined ? (
                            <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/5 whitespace-nowrap">
                              {formatGoalTarget(template, template.sessionTargetValue, template.targetDirection, template.sessionTargetUses)}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {template.isArchived ? (
                            <Badge variant="outline" className="border-orange-500/60 text-orange-600 dark:text-orange-400 whitespace-nowrap">Archived</Badge>
                          ) : template.isDefault ? (
                            <Badge variant="outline" className="whitespace-nowrap">Built-in</Badge>
                          ) : (
                            <Badge variant="outline" className="border-primary/40 text-primary bg-primary/5 whitespace-nowrap">Custom</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {!template.isArchived ? (
                              <Button
                                size="sm"
                                className="h-8 px-2.5 text-xs"
                                onClick={() => setAssigningTemplate(template)}
                                aria-label={`Assign ${template.name} to students`}
                              >
                                <UserPlus className="mr-1 h-3.5 w-3.5" /> Assign
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs"
                                onClick={() =>
                                  template.isDefault
                                    ? handleArchiveToggle(template)
                                    : void updateGoalTemplate(template.id, { isArchived: false })
                                }
                              >
                                <ArchiveRestore className="mr-1 h-3.5 w-3.5" /> Restore
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-2.5 text-xs"
                              onClick={() => openEditGoalTemplateModal(template)}
                              aria-label={`Edit ${template.name}`}
                            >
                              Edit
                            </Button>
                            {renderOverflowMenu(template)}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {!loading && filteredAndSortedTemplates.length > 0 && viewMode !== 'list' && (
            <div
              className={cn(
                'grid gap-3.5',
                viewMode === 'compact'
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              )}
            >
              {visibleTemplates.map((template) => {
                const preview = template.generatedSmartGoal || template.smartGoalPrompt;
                const isCustom = !template.isDefault;
                return (
                  <Card
                    key={template.id}
                    className={cn(
                      'flex flex-col justify-between hover:border-primary/60 hover:shadow-md transition-all',
                      isCustom && 'border-l-4 border-l-primary',
                      template.isArchived && 'opacity-65 bg-muted/30'
                    )}
                  >
                    <CardHeader className="pb-2.5 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <CardTitle className="min-w-0 text-base font-semibold leading-snug">
                          <GoalTextPopover name={template.name} smartGoal={template.generatedSmartGoal} description={template.smartGoalPrompt} className="break-words" />
                        </CardTitle>
                        {template.isArchived ? (
                          <Badge variant="outline" className="shrink-0 border-orange-500/60 text-orange-600 dark:text-orange-400">
                            Archived
                          </Badge>
                        ) : (
                          isCustom && (
                            <Badge variant="outline" className="shrink-0 border-primary/40 text-primary bg-primary/5">
                              Custom
                            </Badge>
                          )
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="w-fit inline-flex items-center gap-1">
                          {template.type === 'CUSTOM' && template.customType?.color && (
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: template.customType.color }}
                              aria-hidden
                            />
                          )}
                          {goalTypeLabel(template.type, template.customType)}
                        </Badge>
                        {template.dataCaptureType && template.dataCaptureType !== template.type && template.type !== 'CUSTOM' && (
                          <Badge variant="outline" className="w-fit">
                            Capture: {goalTypeLabel(template.dataCaptureType)}
                          </Badge>
                        )}
                        {template.category && (
                          <Badge variant="outline" className="w-fit">
                            {template.category}
                          </Badge>
                        )}
                        {template.sessionTargetValue !== undefined && (
                          <Badge
                            variant="outline"
                            className="w-fit border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/5"
                          >
                            {formatGoalTarget(template, template.sessionTargetValue, template.targetDirection, template.sessionTargetUses)}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>

                    {viewMode === 'cards' && preview && (
                      <CardContent className="flex-grow pt-0 pb-3">
                        <CardDescription className="text-sm leading-relaxed line-clamp-3" title={preview}>
                          {preview}
                        </CardDescription>
                      </CardContent>
                    )}

                    <CardFooter className="flex justify-between items-center gap-2 pt-2.5 pb-3 border-t mt-auto">
                      {!template.isArchived ? (
                        <Button
                          size="sm"
                          className="h-8 px-3 text-xs"
                          onClick={() => setAssigningTemplate(template)}
                          aria-label={`Assign ${template.name} to students`}
                        >
                          <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Assign
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs"
                          onClick={() =>
                            template.isDefault
                              ? handleArchiveToggle(template)
                              : void updateGoalTemplate(template.id, { isArchived: false })
                          }
                        >
                          <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" /> Restore
                        </Button>
                      )}
                      <div className="flex items-center gap-1">
                        {template.isDefault && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2.5 text-xs"
                            onClick={() => setDetailsTemplate(template)}
                            title="Purpose & activity ideas"
                            aria-label={`Purpose and activity ideas for ${template.name}`}
                          >
                            Ideas
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => openEditGoalTemplateModal(template)}
                          aria-label={`Edit ${template.name}`}
                        >
                          Edit
                        </Button>
                        {renderOverflowMenu(template)}
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}

          {!loading && filteredAndSortedTemplates.length > visibleCount && (
            <div className="flex flex-col items-center gap-1.5 pt-5">
              <p className="text-xs text-muted-foreground">
                Showing {visibleCount} of {filteredAndSortedTemplates.length} goals
              </p>
              <Button variant="outline" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                Show More
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TemplateCardSkeleton() {
  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="pb-2.5 space-y-2">
        <Skeleton className="h-5 w-3/4" />
        <div className="flex gap-1.5">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      </CardHeader>
      <CardContent className="flex-grow pt-0 pb-3 space-y-1.5">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
        <Skeleton className="h-3.5 w-2/3" />
      </CardContent>
      <CardFooter className="flex justify-between items-center pt-2.5 pb-3 border-t">
        <Skeleton className="h-8 w-20 rounded-md" />
        <div className="flex gap-1">
          <Skeleton className="h-8 w-14 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </CardFooter>
    </Card>
  );
}
