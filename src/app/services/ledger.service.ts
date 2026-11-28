
import { Injectable } from '@angular/core';
import { LedgerTransaction } from '../models/transaction.model';
import { HouseholdAccount } from '../models/household.model';
import { HouseholdService } from './household.service';

export interface HouseholdBalance {
  household: string;
  monthlySalary: number;
  advances: number;
  payments: number;
  received: number;
  estimatedRemainder: number;
  hasSalary: boolean;
}

export function indiaMonthKey(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit'
  }).formatToParts(date);
  return `${parts.find(part => part.type === 'year')?.value ?? '0000'}-${parts.find(part => part.type === 'month')?.value ?? '01'}`;
}

export interface LedgerReport {
  household?: string;
  transactions: LedgerTransaction[];
  advances: number;
  payments: number;
  received: number;
  ambiguous: boolean;
  candidates: HouseholdAccount[];
}

@Injectable({
  providedIn: 'root'
})
export class LedgerService {
  private readonly storageKey = 'hisaab-didi-transactions';
  private readonly salaryStorageKey = 'hisaab-didi-salaries';
  private readonly salaryHistoryStorageKey = 'hisaab-didi-salary-history';
  lastStorageError: 'read' | 'write' | null = null;

  constructor(private households: HouseholdService = new HouseholdService()) {}

  private readSalaries(): Record<string, number> {
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(this.salaryStorageKey) || '{}'
      );

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }

      return Object.fromEntries(
        Object.entries(parsed).filter(([, amount]) =>
          typeof amount === 'number' && Number.isFinite(amount) && amount > 0
        )
      ) as Record<string, number>;
    } catch {
      this.lastStorageError = 'read';
      return {};
    }
  }

  private readSalaryHistory(): Record<string, number> {
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(this.salaryHistoryStorageKey) || '{}'
      );
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return Object.fromEntries(Object.entries(parsed).filter(([, amount]) =>
        typeof amount === 'number' && Number.isFinite(amount) && amount > 0
      )) as Record<string, number>;
    } catch {
      this.lastStorageError = 'read';
      return {};
    }
  }

  getMonthlySalary(household: string): number {
    const salaries = this.readSalaries();
    const normalized = household.trim().toLowerCase();
    const normalizedAlias = this.households.normalizeAlias(household);
    const account = this.households.getAccounts().find(candidate =>
      [candidate.displayName, ...candidate.aliases].some(alias =>
        this.households.normalizeAlias(alias) === normalizedAlias)
    );
    return (account && salaries[account.id]) || salaries[normalized] || 0;
  }

  getMonthlySalaryForMonth(household: string, monthKey: string): number {
    const account = this.households.getAccounts().find(candidate =>
      [candidate.displayName, ...candidate.aliases].some(alias =>
        this.households.normalizeAlias(alias) === this.households.normalizeAlias(household))
    );
    const history = this.readSalaryHistory();
    return (account && history[`${account.id}:${monthKey}`]) || this.getMonthlySalary(household);
  }

  setMonthlySalary(household: string, amount: number): void {
    this.lastStorageError = null;
    const account = this.households.ensure(household);
    const key = household.trim().toLowerCase();
    const previousSalary = localStorage.getItem(this.salaryStorageKey);
    const previousSalaryHistory = localStorage.getItem(this.salaryHistoryStorageKey);
    const salaries = this.readSalaries();
    const salaryHistory = this.readSalaryHistory();

    if (this.lastStorageError === 'read') {
      throw new Error('Salary storage could not be read.');
    }

    salaries[account.id] = amount;
    salaries[key] = amount;
    salaryHistory[`${account.id}:${indiaMonthKey(new Date())}`] = amount;

    try {
      localStorage.setItem(
        this.salaryStorageKey,
        JSON.stringify(salaries)
      );
      localStorage.setItem(
        this.salaryHistoryStorageKey,
        JSON.stringify(salaryHistory)
      );
    } catch (error) {
      this.restoreStorageValue(this.salaryStorageKey, previousSalary);
      this.restoreStorageValue(this.salaryHistoryStorageKey, previousSalaryHistory);
      this.lastStorageError = 'write';
      throw error;
    }
  }

  private readTransactions(): LedgerTransaction[] {
    try {
      const saved = localStorage.getItem(this.storageKey);
      const parsed: unknown = saved ? JSON.parse(saved) : [];

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.filter((transaction): transaction is LedgerTransaction =>
        this.isValidTransaction(transaction)
      );
    } catch {
      this.lastStorageError = 'read';
      return [];
    }
  }

  private isValidTransaction(value: unknown): value is LedgerTransaction {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const transaction = value as Partial<LedgerTransaction>;

    return typeof transaction.id === 'string' &&
      transaction.id.trim().length > 0 &&
      typeof transaction.household === 'string' &&
      transaction.household.trim().length > 0 &&
      typeof transaction.amount === 'number' &&
      Number.isFinite(transaction.amount) &&
      transaction.amount > 0 &&
      (transaction.type === 'advance' || transaction.type === 'payment') &&
      typeof transaction.createdAt === 'string' &&
      !Number.isNaN(new Date(transaction.createdAt).getTime()) &&
      (transaction.note === undefined || typeof transaction.note === 'string');
  }

  private saveTransactions(
    transactions: LedgerTransaction[]
  ): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(transactions)
      );
    } catch (error) {
      this.lastStorageError = 'write';
      throw error;
    }
  }

  hasHousehold(household: string): boolean {
    const key = household.trim().toLowerCase();

    if (!key) {
      return false;
    }

    const account = this.households.resolve(household).account;
    const salaries = this.readSalaries();
    const hasSalary = Object.prototype.hasOwnProperty.call(salaries, key) ||
      Boolean(account && Object.prototype.hasOwnProperty.call(salaries, account.id));
    const hasTransaction = this.readTransactions().some(transaction =>
      this.matchesHousehold(transaction, household)
    );

    return hasSalary || hasTransaction;
  }

  getTransactions(): LedgerTransaction[] {
    this.lastStorageError = null;
    return this.readTransactions().sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }

  getLedgerReport(household?: string): LedgerReport {
    const allTransactions = this.getTransactions();
    if (!household) {
      return this.buildLedgerReport(allTransactions);
    }

    const match = this.households.resolve(household);
    if (match.status === 'ambiguous') {
      return {
        household,
        transactions: [],
        advances: 0,
        payments: 0,
        received: 0,
        ambiguous: true,
        candidates: match.candidates
      };
    }

    const transactions = allTransactions.filter(transaction =>
      this.matchesHousehold(transaction, household)
    );
    return this.buildLedgerReport(transactions, household);
  }

  private buildLedgerReport(transactions: LedgerTransaction[], household?: string): LedgerReport {
    const advances = transactions
      .filter(transaction => transaction.type === 'advance')
      .reduce((total, transaction) => total + transaction.amount, 0);
    const payments = transactions
      .filter(transaction => transaction.type === 'payment')
      .reduce((total, transaction) => total + transaction.amount, 0);

    return {
      household,
      transactions,
      advances,
      payments,
      received: advances + payments,
      ambiguous: false,
      candidates: []
    };
  }

  addTransaction(
    transaction: Omit<LedgerTransaction, 'id' | 'createdAt'>
  ): void {
    this.lastStorageError = null;
    try {
      const transactions = this.readTransactions();

      if (this.lastStorageError === 'read') {
        throw new Error('Ledger storage could not be read.');
      }

      const account = this.households.ensure(transaction.household);
      transactions.push({
        ...transaction,
        householdId: account.id,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString()
      });

      this.saveTransactions(transactions);
    } catch (error) {
      if (this.lastStorageError !== 'read') this.lastStorageError = 'write';
      throw error;
    }
  }

  getBalance(household: string): number {
    return this.getHouseholdBalance(household).estimatedRemainder;
  }

  getHouseholdBalance(household: string, now = new Date()): HouseholdBalance {
    return this.getHouseholdBalanceForMonth(household, indiaMonthKey(now));
  }

  getHouseholdBalanceForMonth(household: string, monthKey: string): HouseholdBalance {
    const monthlySalary = this.getMonthlySalaryForMonth(household, monthKey);
    const records = this.readTransactions().filter(transaction => {
      return this.matchesHousehold(transaction, household) &&
        indiaMonthKey(transaction.createdAt) === monthKey;
    });
    const advances = records
      .filter(transaction => transaction.type === 'advance')
      .reduce((total, transaction) => total + transaction.amount, 0);
    const payments = records
      .filter(transaction => transaction.type === 'payment')
      .reduce((total, transaction) => total + transaction.amount, 0);
    const received = advances + payments;

    return {
      household: household.trim(),
      monthlySalary,
      advances,
      payments,
      received,
      estimatedRemainder: monthlySalary - received,
      hasSalary: monthlySalary > 0
    };
  }

deleteTransaction(id: string): void {
  this.lastStorageError = null;
  const transactions = this.readTransactions().filter(
    transaction => transaction.id !== id
  );

  if (this.lastStorageError === 'read') {
    throw new Error('Ledger storage could not be read.');
  }

  this.saveTransactions(transactions);
}

  getHouseholdAccounts(): HouseholdAccount[] {
    return this.households.getActiveAccounts();
  }

  resolveHousehold(name: string) {
    return this.households.resolve(name);
  }

  removeHouseholdFromProfile(accountId: string): void {
    this.households.archiveAccount(accountId);
  }

  mergeHouseholds(primaryId: string, secondaryId: string, preferredDisplayName: string): void {
    const rawTransactions = localStorage.getItem(this.storageKey);
    const rawSalaries = localStorage.getItem(this.salaryStorageKey);
    const rawSalaryHistory = localStorage.getItem(this.salaryHistoryStorageKey);
    const rawHouseholds = localStorage.getItem(this.households.storageKey);
    const backup = JSON.stringify({ createdAt: new Date().toISOString(), keys: {
      [this.storageKey]: rawTransactions,
      [this.salaryStorageKey]: rawSalaries,
      [this.salaryHistoryStorageKey]: rawSalaryHistory,
      [this.households.storageKey]: rawHouseholds
    }});

    localStorage.setItem(this.households.backupKey, backup);

    const accounts = this.households.getAccounts();
    const primary = accounts.find(account => account.id === primaryId);
    const secondary = accounts.find(account => account.id === secondaryId);
    if (!primary || !secondary || primaryId === secondaryId) {
      throw new Error('Choose two different valid households to merge.');
    }

    const transactions = this.readTransactions();
    const ids = new Set<string>();
    for (const transaction of transactions) {
      if (ids.has(transaction.id)) throw new Error('The ledger contains duplicate transaction IDs. Merge was stopped safely.');
      ids.add(transaction.id);
    }

    const mergedTransactions = transactions.map(transaction =>
      transaction.householdId === secondaryId || this.matchesAccount(transaction, secondary)
        ? { ...transaction, householdId: primaryId }
        : transaction
    );
    const mergedAccounts = this.households.mergeAccountData(accounts, primaryId, secondaryId, preferredDisplayName);
    const salaries = this.readSalaries();
    if (salaries[secondaryId] !== undefined && salaries[primaryId] === undefined) {
      salaries[primaryId] = salaries[secondaryId];
    }
    delete salaries[secondaryId];
    const salaryHistory = this.readSalaryHistory();
    for (const [key, amount] of Object.entries(salaryHistory)) {
      if (key.startsWith(`${secondaryId}:`)) {
        const monthKey = key.slice(`${secondaryId}:`.length);
        if (salaryHistory[`${primaryId}:${monthKey}`] === undefined) {
          salaryHistory[`${primaryId}:${monthKey}`] = amount;
        }
        delete salaryHistory[key];
      }
    }

    try {
      this.saveTransactions(mergedTransactions);
      localStorage.setItem(this.salaryStorageKey, JSON.stringify(salaries));
      localStorage.setItem(this.salaryHistoryStorageKey, JSON.stringify(salaryHistory));
      this.households.saveAccounts(mergedAccounts);
    } catch (error) {
      this.restoreStorageValue(this.storageKey, rawTransactions);
      this.restoreStorageValue(this.salaryStorageKey, rawSalaries);
      this.restoreStorageValue(this.salaryHistoryStorageKey, rawSalaryHistory);
      this.restoreStorageValue(this.households.storageKey, rawHouseholds);
      this.lastStorageError = 'write';
      throw error;
    }
  }

  restoreLastMergeBackup(): void {
    const rawBackup = localStorage.getItem(this.households.backupKey);
    if (!rawBackup) throw new Error('No household merge backup is available.');
    const backup = JSON.parse(rawBackup) as { keys?: Record<string, string | null> };
    const keys = backup.keys;
    if (!keys || !(this.storageKey in keys) || !(this.salaryStorageKey in keys) || !(this.households.storageKey in keys)) {
      throw new Error('The household merge backup is incomplete.');
    }

    this.restoreStorageValue(this.storageKey, keys[this.storageKey]);
    this.restoreStorageValue(this.salaryStorageKey, keys[this.salaryStorageKey]);
    if (this.salaryHistoryStorageKey in keys) {
      this.restoreStorageValue(this.salaryHistoryStorageKey, keys[this.salaryHistoryStorageKey]);
    }
    this.restoreStorageValue(this.households.storageKey, keys[this.households.storageKey]);
  }

  clearAll(): void {
    localStorage.removeItem(this.storageKey);
  }

  private matchesHousehold(transaction: LedgerTransaction, household: string): boolean {
    const account = this.households.resolve(household).account;
    if (account && transaction.householdId) return transaction.householdId === account.id;
    return transaction.household.trim().toLowerCase() === household.trim().toLowerCase() ||
      Boolean(account && this.matchesAccount(transaction, account));
  }

  private matchesAccount(transaction: LedgerTransaction, account: HouseholdAccount): boolean {
    return this.households.resolve(transaction.household).account?.id === account.id;
  }

  private restoreStorageValue(key: string, value: string | null): void {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  }
}
