export const CATEGORIES = ['phone', 'wallet', 'keys', 'bag', 'clothing', 'electronics', 'jewelry', 'document', 'pet', 'other'];
export const COLLECTIONS = {
  users: 'users', lost: 'lost_items', found: 'found_items', matches: 'matches',
  verifications: 'verification_requests', notifications: 'notifications', recovery: 'recovery_records', activities: 'activities',
};
export const ITEM_STATUS = { OPEN: 'open', MATCHED: 'matched', RECOVERED: 'recovered', FLAGGED: 'flagged' };
export const MATCH_STATUS = {
  SUGGESTED: 'suggested', VERIFYING: 'verification_in_progress', AWAITING_ADMIN: 'awaiting_admin_approval',
  APPROVED: 'approved', RECOVERED: 'recovered', REJECTED: 'rejected',
};
export const MAX_VERIFY_ATTEMPTS = 3;
export const PASS_SCORE = 0.6;
export const RECOVERY_STEPS = ['approved', 'pickup_arranged', 'recovered'];
