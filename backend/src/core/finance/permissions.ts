export function determineInitialApprovalStatus(role: string | undefined): 'pending' | 'approved' {
  if (role === 'owner') {
    return 'approved';
  }
  return 'pending';
}

export function canReviewEntries(role: string | undefined): boolean {
  return role === 'owner';
}

export function canReadReports(role: string | undefined): boolean {
  return role === 'owner';
}
