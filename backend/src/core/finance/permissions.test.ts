import { describe, expect, it } from 'vitest';
import { canReadReports, canReviewEntries, determineInitialApprovalStatus, entryChangeAccess } from './permissions';

describe('determineInitialApprovalStatus', () => {
  it('approves owner entries', () => {
    expect(determineInitialApprovalStatus('owner')).toBe('approved');
  });

  it('keeps staff and unknown roles pending', () => {
    expect(determineInitialApprovalStatus('staff')).toBe('pending');
    expect(determineInitialApprovalStatus('viewer')).toBe('pending');
    expect(determineInitialApprovalStatus('admin')).toBe('pending');
    expect(determineInitialApprovalStatus(undefined)).toBe('pending');
  });
});

describe('canReviewEntries', () => {
  it('lets only the owner review', () => {
    expect(canReviewEntries('owner')).toBe(true);
    expect(canReviewEntries('staff')).toBe(false);
    expect(canReviewEntries('viewer')).toBe(false);
    expect(canReviewEntries('admin')).toBe(false);
    expect(canReviewEntries(undefined)).toBe(false);
  });
});

describe('canReadReports', () => {
  it('lets only the owner read reports', () => {
    expect(canReadReports('owner')).toBe(true);
    for (const role of ['staff', 'viewer', 'admin', undefined]) {
      expect(canReadReports(role)).toBe(false);
    }
  });
});

describe('entryChangeAccess', () => {
  const me = 'user-1';
  const entry = (created_by_user_id: string, approval_status: 'pending' | 'approved' | 'rejected') => ({
    created_by_user_id,
    approval_status,
  });

  it('lets the owner change any entry in any state', () => {
    expect(entryChangeAccess('owner', me, entry('someone-else', 'approved'))).toBe('allowed');
    expect(entryChangeAccess('owner', me, entry(me, 'rejected'))).toBe('allowed');
  });

  it('lets staff change only their own pending entries', () => {
    expect(entryChangeAccess('staff', me, entry(me, 'pending'))).toBe('allowed');
    expect(entryChangeAccess('staff', me, entry(me, 'approved'))).toBe('locked');
    expect(entryChangeAccess('staff', me, entry(me, 'rejected'))).toBe('locked');
  });

  it('hides other people entries from staff', () => {
    expect(entryChangeAccess('staff', me, entry('someone-else', 'pending'))).toBe('not_found');
  });

  it('forbids viewers and unknown roles', () => {
    expect(entryChangeAccess('viewer', me, entry(me, 'pending'))).toBe('forbidden');
    expect(entryChangeAccess(undefined, me, entry(me, 'pending'))).toBe('forbidden');
  });
});
