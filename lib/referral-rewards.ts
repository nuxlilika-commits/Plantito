/** Invitee must deposit at least this much to count toward milestones. */
export const REFERRAL_MIN_DEPOSIT = 500

/** Milestone bonuses unlocked by qualifying referral count. */
export const REFERRAL_MILESTONES = [
  { people: 1, reward: 50 },
  { people: 3, reward: 100 },
  { people: 5, reward: 150 },
  { people: 10, reward: 250 },
  { people: 15, reward: 300 },
] as const
