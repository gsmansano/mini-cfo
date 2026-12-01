import { describe, expect, it } from 'vitest';
import { canReadReports, canReviewEntries, determineInitialApprovalStatus } from './permissions';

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
