export function isOwner(role: string | undefined): boolean {
  return role === 'owner';
}

export function determineInitialApprovalStatus(role: string | undefined): 'pending' | 'approved' {
  return isOwner(role) ? 'approved' : 'pending';
}

export function canReviewEntries(role: string | undefined): boolean {
  return isOwner(role);
}

export function canReadReports(role: string | undefined): boolean {
  return isOwner(role);
}

export type EntryChangeAccess = 'allowed' | 'not_found' | 'forbidden' | 'locked';

export type EntryOwnership = {
  created_by_user_id: string;
  approval_status: 'pending' | 'approved' | 'rejected';
};

export function entryChangeAccess(role: string | undefined, userId: string, entry: EntryOwnership): EntryChangeAccess {
  if (isOwner(role)) {
    return 'allowed';
  }
  if (role !== 'staff') {
    return 'forbidden';
  }
  if (entry.created_by_user_id !== userId) {
    return 'not_found';
  }
  return entry.approval_status === 'pending' ? 'allowed' : 'locked';
}
