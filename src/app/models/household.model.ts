export interface HouseholdAccount {
  id: string;
  displayName: string;
  aliases: string[];
  identityKey: string;
  createdAt: string;
  /** Set when the household is removed from this device profile; records remain intact. */
  archivedAt?: string;
}

export type HouseholdMatchStatus = 'none' | 'exact' | 'ambiguous';

export interface HouseholdMatch {
  status: HouseholdMatchStatus;
  account?: HouseholdAccount;
  candidates: HouseholdAccount[];
}
