'use client';

import Link from 'next/link';
import { studentProfileLink } from '@/lib/student-nav';
import { cn } from '@/lib/utils';

/** A student's name in a session (Data Entry, Sessions, Session Details), as a link to their profile. */
export default function SessionStudentLink({ studentId, name, className }: { studentId: string; name: string; className?: string }) {
  return (
    <Link
      {...studentProfileLink(studentId)}
      aria-label={`Open ${name}'s profile`}
      className={cn('rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', className)}
    >
      {name}
    </Link>
  );
}
