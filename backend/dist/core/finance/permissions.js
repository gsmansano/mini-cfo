export function determineInitialApprovalStatus(role) {
    if (role === 'owner' || role === 'admin') {
        return 'approved';
    }
    return 'pending';
}
export function canReviewEntries(role) {
    return role === 'owner' || role === 'admin';
}
