'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MethodFilterSelect, UsedForFilterSelect } from '@/components/goal-templates/MethodFilterSelects';
import type { useTemplatePicker } from '@/hooks/use-template-picker';

/** Search box plus Method, Used for and Skill Area filters for a goal template picker. */
export default function TemplatePickerFilters({ picker }: { picker: ReturnType<typeof useTemplatePicker> }) {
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
        <MethodFilterSelect className="h-9" value={picker.methodFilter} onChange={picker.setMethodFilter} />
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
          <UsedForFilterSelect className="h-9" method={picker.methodFilter} value={picker.useFilter} onChange={picker.setUseFilter} />
        </div>
      </div>
    </div>
  );
}
