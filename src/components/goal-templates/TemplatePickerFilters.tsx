'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CAPTURE_METHOD_GROUPS, CAPTURE_METHODS } from '@/lib/capture-methods';
import type { useTemplatePicker } from '@/hooks/use-template-picker';
import { useAuth } from '@/hooks/use-auth';
import { useCustomGoalTypes } from '@/hooks/use-custom-goal-types';

/** Search box plus Method, Used for and Skill Area filters for a goal template picker. */
export default function TemplatePickerFilters({ picker }: { picker: ReturnType<typeof useTemplatePicker> }) {
  const { currentUser } = useAuth();
  const { customTypes } = useCustomGoalTypes(currentUser?.uid);
  const activeCustomTypes = customTypes.filter(t => !t.isArchived);
  const uses = CAPTURE_METHODS.find(m => m.id === picker.methodFilter)?.uses ?? [];
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search goal name or full goal text..."
          value={picker.search}
          onChange={(e) => picker.setSearch(e.target.value)}
          className="pl-9 h-9"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select value={picker.methodFilter} onValueChange={picker.setMethodFilter}>
          <SelectTrigger className="h-9" aria-label="Filter by method">
            <SelectValue placeholder="All Methods" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Methods</SelectItem>
            {CAPTURE_METHOD_GROUPS.map(group => (
              <SelectGroup key={group.id}>
                <SelectLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">{group.label}</SelectLabel>
                {CAPTURE_METHODS.filter(m => m.group === group.id).map(m => (
                  <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
                ))}
              </SelectGroup>
            ))}
            {activeCustomTypes.map(ct => (
              <SelectItem key={ct.id} value={`CUSTOM:${ct.id}`}>{ct.name} (custom)</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={picker.categoryFilter} onValueChange={picker.setCategoryFilter}>
          <SelectTrigger className="h-9" aria-label="Filter by skill area">
            <SelectValue placeholder="All Skill Areas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Skill Areas</SelectItem>
            {picker.categories.map(category => (
              <SelectItem key={category} value={category}>{category}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* The row keeps its height when the method has one use, so the goals below don't move. */}
        <div className="col-span-2 h-9">
          {uses.length > 1 && (
            <Select value={picker.useFilter} onValueChange={picker.setUseFilter}>
              <SelectTrigger className="h-9" aria-label="Used for">
                <SelectValue placeholder="All uses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All uses</SelectItem>
                {uses.map(use => (
                  <SelectItem key={use.type} value={use.type}>{use.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
    </div>
  );
}
