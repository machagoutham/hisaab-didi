export type TransactionType = 'advance' | 'payment';

export interface LedgerTransaction {
  id: string;
  /** Stable household identity for new records; legacy rows may omit it. */
  householdId?: string;
  household: string;
  amount: number;
  type: TransactionType;
  createdAt: string;
  note?: string;
}
