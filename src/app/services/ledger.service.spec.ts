import { indiaMonthKey, LedgerService } from './ledger.service';

describe('LedgerService', () => {
  beforeEach(() => localStorage.clear());

  it('returns an empty ledger for malformed stored data without rewriting it', () => {
    const malformed = '{"not":"an array"}';
    localStorage.setItem('hisaab-didi-transactions', malformed);
    const service = new LedgerService();

    expect(service.getTransactions()).toEqual([]);
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(malformed);
  });

  it('ignores malformed records while preserving valid records', () => {
    const valid = {
      id: 'valid', household: 'Reddy sir', amount: 1000, type: 'advance' as const,
      createdAt: new Date().toISOString()
    };
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify([
      valid,
      { ...valid, id: 'bad', amount: -4 },
      { ...valid, id: 'bad-date', createdAt: 'not-a-date' }
    ]));

    expect(new LedgerService().getTransactions()).toEqual([valid]);
  });

  it('handles malformed salary storage without throwing', () => {
    localStorage.setItem('hisaab-didi-salaries', 'null');

    expect(new LedgerService().getMonthlySalary('Reddy sir')).toBe(0);
  });

  it('reports write failures and does not silently save a transaction', () => {
    const service = new LedgerService();
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage full');
      });

    try {
      expect(() => service.addTransaction({
        household: 'Reddy sir', amount: 500, type: 'advance'
      })).toThrow();
      expect(service.lastStorageError).toBe('write');
    } finally {
      setItem.mockRestore();
    }
  });

  it('separates current-month advances and payments using local calendar dates', () => {
    const now = new Date(2026, 10, 28, 12, 0, 0);
    const currentMonth = new Date(2026, 10, 5, 12, 0, 0).toISOString();
    const previousMonth = new Date(2026, 9, 30, 12, 0, 0).toISOString();
    localStorage.setItem('hisaab-didi-salaries', JSON.stringify({ 'reddy sir': 4000 }));
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify([
      { id: 'a', household: 'Reddy sir', amount: 1000, type: 'advance', createdAt: currentMonth },
      { id: 'p', household: 'Reddy sir', amount: 1500, type: 'payment', createdAt: currentMonth },
      { id: 'old', household: 'Reddy sir', amount: 900, type: 'payment', createdAt: previousMonth }
    ]));

    const details = new LedgerService().getHouseholdBalance('Reddy sir', now);

    expect(details).toEqual({
      household: 'Reddy sir', monthlySalary: 4000, advances: 1000,
      payments: 1500, received: 2500, estimatedRemainder: 1500, hasSalary: true
    });
  });

  it('reports missing salary instead of inventing a salary-based balance', () => {
    const details = new LedgerService().getHouseholdBalance('Reddy sir');

    expect(details.hasSalary).toBe(false);
    expect(details.monthlySalary).toBe(0);
  });

  it('reports actual all-time records without counting them twice', () => {
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify([
      { id: 'a', household: 'Reddy sir', amount: 1000, type: 'advance', createdAt: new Date().toISOString() },
      { id: 'p', household: 'Reddy sir', amount: 500, type: 'payment', createdAt: new Date().toISOString() },
      { id: 'other', household: 'Other', amount: 900, type: 'payment', createdAt: new Date().toISOString() }
    ]));

    const report = new LedgerService().getLedgerReport('Reddy sir');

    expect(report.transactions.map(transaction => transaction.id)).toEqual(['a', 'p']);
    expect(report.advances).toBe(1000);
    expect(report.payments).toBe(500);
    expect(report.received).toBe(1500);
  });

  it('classifies month boundaries in India time, including year changes', () => {
    expect(indiaMonthKey('2026-11-30T18:29:59.000Z')).toBe('2026-11');
    expect(indiaMonthKey('2026-11-30T18:30:00.000Z')).toBe('2026-12');
    expect(indiaMonthKey('2026-12-31T18:30:00.000Z')).toBe('2027-01');
  });

  it('calculates a selected historical month without mutating records', () => {
    const transactions = [
      { id: 'nov', household: 'Reddy sir', amount: 8000, type: 'payment' as const, createdAt: '2026-11-15T10:00:00+05:30' },
      { id: 'dec', household: 'Reddy sir', amount: 3000, type: 'advance' as const, createdAt: '2026-12-15T10:00:00+05:30' }
    ];
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify(transactions));
    localStorage.setItem('hisaab-didi-salaries', JSON.stringify({ 'reddy sir': 30000 }));

    const service = new LedgerService();
    const before = localStorage.getItem('hisaab-didi-transactions');
    const november = service.getHouseholdBalanceForMonth('Reddy sir', '2026-11');

    expect(november.payments).toBe(8000);
    expect(november.estimatedRemainder).toBe(22000);
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });
});
