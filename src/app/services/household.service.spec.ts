import { HouseholdService } from './household.service';
import { LedgerService } from './ledger.service';

describe('Household identity and migration safety', () => {
  beforeEach(() => localStorage.clear());

  it('normalizes English household names without changing the display name', () => {
    const service = new HouseholdService();
    const account = service.ensure('  Ram   Sir ');

    expect(service.resolve('ram sir').account?.id).toBe(account.id);
    expect(service.resolve('ram sir').account?.displayName).toBe('Ram Sir');
  });

  it('stores new transactions with a stable household ID without merging scripts', () => {
    const ledger = new LedgerService();
    ledger.addTransaction({ household: 'Ram', amount: 300, type: 'payment' });
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify([
      ...ledger.getTransactions(),
      { id: 'legacy', household: 'రామ్', amount: 200, type: 'advance', createdAt: new Date().toISOString() }
    ]));

    const balance = ledger.getHouseholdBalance('राम');
    expect(ledger.getTransactions().find(transaction => transaction.id !== 'legacy')?.householdId).toBeTruthy();
    expect(balance.received).toBe(0);
  });

  it('merges selected accounts with a backup and preserves transaction IDs', () => {
    const ledger = new LedgerService();
    const service = new HouseholdService();
    const primary = service.ensure('Ram');
    const secondary = service.ensure('Rama');
    const records = [
      { id: 'ram-1', household: 'Ram', householdId: primary.id, amount: 100, type: 'payment', createdAt: new Date().toISOString() },
      { id: 'rama-1', household: 'Rama', householdId: secondary.id, amount: 200, type: 'advance', createdAt: new Date().toISOString() }
    ];
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify(records));

    ledger.mergeHouseholds(primary.id, secondary.id, 'Ram');

    const merged = JSON.parse(localStorage.getItem('hisaab-didi-transactions') ?? '[]');
    expect(merged.map((record: { id: string }) => record.id)).toEqual(['ram-1', 'rama-1']);
    expect(merged[1].householdId).toBe(primary.id);
    expect(JSON.parse(localStorage.getItem('hisaab-didi-households') ?? '[]')).toHaveLength(1);
    expect(localStorage.getItem('hisaab-didi-merge-backup')).toContain('rama-1');
  });

  it('stops a merge with duplicate transaction IDs before changing the ledger', () => {
    const service = new HouseholdService();
    const primary = service.ensure('Ram');
    const secondary = service.ensure('Rama');
    const original = JSON.stringify([
      { id: 'same', household: 'Ram', householdId: primary.id, amount: 100, type: 'payment', createdAt: new Date().toISOString() },
      { id: 'same', household: 'Rama', householdId: secondary.id, amount: 200, type: 'advance', createdAt: new Date().toISOString() }
    ]);
    localStorage.setItem('hisaab-didi-transactions', original);
    const ledger = new LedgerService();

    expect(() => ledger.mergeHouseholds(primary.id, secondary.id, 'Ram')).toThrow('duplicate transaction IDs');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(original);
  });

  it('archives a household without deleting its identity or records', () => {
    const service = new HouseholdService();
    const account = service.ensure('Reddy sir');
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify([{
      id: 'record-1', householdId: account.id, household: 'Reddy sir', amount: 500,
      type: 'advance', createdAt: new Date().toISOString()
    }]));

    service.archiveAccount(account.id);

    expect(service.getActiveAccounts()).toEqual([]);
    expect(JSON.parse(localStorage.getItem('hisaab-didi-transactions') ?? '[]')[0].id)
      .toBe('record-1');
    expect(JSON.parse(localStorage.getItem(service.storageKey) ?? '[]')[0].archivedAt).toBeTruthy();
  });
});
