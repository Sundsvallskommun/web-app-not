import { mockAdUsername } from '@utils/test/mock-data';
import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { assigning, closing, parking, reopening, resuming, statusChange } from './errand-status-changes';

describe('errand status changes', () => {
  it('changes only the status of an errand that is not parked', () => {
    expect(statusChange({ status: 'NEW' }, 'ONGOING')).toEqual({ status: 'ONGOING' });
  });

  it('clears the suspension when a parked errand moves on', () => {
    expect(statusChange({ status: 'SUSPENDED' }, 'ONGOING')).toEqual({ status: 'ONGOING', suspension: {} });
    expect(closing({ status: 'SUSPENDED' })).toEqual({ status: 'SOLVED', suspension: {} });
  });

  it('closes as SOLVED, and resumes and reopens as ONGOING', () => {
    expect(closing({ status: 'NEW' })).toEqual({ status: 'SOLVED' });
    expect(reopening({ status: 'SOLVED' })).toEqual({ status: 'ONGOING' });
    expect(resuming({ status: 'SUSPENDED' })).toEqual({ status: 'ONGOING', suspension: {} });
  });

  it('assigns a handler, and starts work on a new errand', () => {
    expect(assigning({ status: 'NEW' }, mockAdUsername)).toEqual({ assignedUserId: mockAdUsername, status: 'ONGOING' });
    expect(assigning({ status: 'SUSPENDED' }, mockAdUsername)).toEqual({ assignedUserId: mockAdUsername });
  });

  it('parks from now until seven in the morning of the chosen day', () => {
    const now = dayjs('2026-12-02T10:15:00');
    expect(parking('2026-12-16', now)).toEqual({
      status: 'SUSPENDED',
      suspension: {
        suspendedFrom: now.toISOString(),
        suspendedTo: dayjs('2026-12-16T07:00:00').toISOString(),
      },
    });
  });
});
