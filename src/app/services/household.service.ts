import { Injectable } from '@angular/core';
import { HouseholdAccount, HouseholdMatch } from '../models/household.model';

export class HouseholdAmbiguousError extends Error {
  constructor(public readonly candidates: HouseholdAccount[]) {
    super('More than one household matches that name.');
  }
}

@Injectable({ providedIn: 'root' })
export class HouseholdService {
  readonly storageKey = 'hisaab-didi-households';
  readonly backupKey = 'hisaab-didi-merge-backup';

  normalizeDisplayName(name: string): string {
    return name.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  }

  normalizeAlias(name: string): string {
    return this.normalizeDisplayName(name).toLocaleLowerCase('en-IN');
  }

  identityKey(name: string): string {
    return this.normalizeAlias(name);
  }

  getAccounts(): HouseholdAccount[] {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((value): value is HouseholdAccount => this.isValidAccount(value));
        }
      }
    } catch {
      return [];
    }

    const derived = this.deriveLegacyAccounts();
    this.trySaveAccounts(derived);
    return derived;
  }

  getActiveAccounts(): HouseholdAccount[] {
    return this.getAccounts().filter(account => !account.archivedAt);
  }

  resolve(name: string): HouseholdMatch {
    const normalized = this.normalizeAlias(name);
    if (!normalized) {
      return { status: 'none', candidates: [] };
    }

    const accounts = this.getActiveAccounts();
    const candidates = accounts.filter(account =>
      [account.displayName, ...account.aliases].some(alias =>
        this.normalizeAlias(alias) === normalized ||
        this.identityKey(alias) === this.identityKey(name)
      )
    );

    if (candidates.length === 1) {
      return { status: 'exact', account: candidates[0], candidates };
    }

    return candidates.length > 1
      ? { status: 'ambiguous', candidates }
      : { status: 'none', candidates: [] };
  }

  ensure(name: string): HouseholdAccount {
    const displayName = this.normalizeDisplayName(name);
    const normalized = this.normalizeAlias(displayName);
    const archived = this.getAccounts().find(account => account.archivedAt &&
      [account.displayName, ...account.aliases].some(alias => this.normalizeAlias(alias) === normalized));
    if (archived) {
      const restored = { ...archived };
      delete restored.archivedAt;
      this.saveAccounts(this.getAccounts().map(account => account.id === restored.id ? restored : account));
      return restored;
    }
    const match = this.resolve(displayName);

    if (match.status === 'exact' && match.account) {
      return match.account;
    }

    if (match.status === 'ambiguous') {
      throw new HouseholdAmbiguousError(match.candidates);
    }

    const account: HouseholdAccount = {
      id: this.newId(),
      displayName,
      aliases: [displayName],
      identityKey: this.identityKey(displayName),
      createdAt: new Date().toISOString()
    };
    this.saveAccounts([...this.getAccounts(), account]);
    return account;
  }

  saveAccounts(accounts: HouseholdAccount[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(accounts));
  }

  archiveAccount(id: string): void {
    const accounts = this.getAccounts();
    if (!accounts.some(account => account.id === id)) {
      throw new Error('The household could not be found.');
    }
    this.saveAccounts(accounts.map(account => account.id === id
      ? { ...account, archivedAt: new Date().toISOString() }
      : account));
  }

  mergeAccountData(
    accounts: HouseholdAccount[],
    primaryId: string,
    secondaryId: string,
    preferredDisplayName: string
  ): HouseholdAccount[] {
    const primary = accounts.find(account => account.id === primaryId);
    const secondary = accounts.find(account => account.id === secondaryId);
    const displayName = this.normalizeDisplayName(preferredDisplayName);

    if (!primary || !secondary || primary.id === secondary.id || !displayName) {
      throw new Error('The selected households cannot be merged.');
    }

    const aliases = [...primary.aliases, primary.displayName, ...secondary.aliases, secondary.displayName]
      .map(alias => this.normalizeDisplayName(alias))
      .filter((alias, index, all) => all.findIndex(item => this.normalizeAlias(item) === this.normalizeAlias(alias)) === index);

    return accounts
      .filter(account => account.id !== secondaryId)
      .map(account => account.id === primaryId
        ? { ...account, displayName, aliases, identityKey: this.identityKey(displayName) }
        : account);
  }

  private deriveLegacyAccounts(): HouseholdAccount[] {
    const names = new Map<string, string[]>();
    const addName = (value: unknown) => {
      if (typeof value !== 'string' || !this.normalizeDisplayName(value)) return;
      const displayName = this.normalizeDisplayName(value);
      const key = this.identityKey(displayName);
      const existing = names.get(key) ?? [];
      if (!existing.some(item => this.normalizeAlias(item) === this.normalizeAlias(displayName))) {
        existing.push(displayName);
      }
      names.set(key, existing);
    };

    try {
      const parsed: unknown = JSON.parse(localStorage.getItem('hisaab-didi-transactions') || '[]');
      if (Array.isArray(parsed)) {
        parsed.forEach(value => addName((value as { household?: unknown })?.household));
      }
      const salaries: unknown = JSON.parse(localStorage.getItem('hisaab-didi-salaries') || '{}');
      if (salaries && typeof salaries === 'object' && !Array.isArray(salaries)) {
        Object.keys(salaries).forEach(addName);
      }
    } catch {
      return [];
    }

    return [...names.values()].map(aliases => ({
      id: this.newId(),
      displayName: aliases[0],
      aliases,
      identityKey: this.identityKey(aliases[0]),
      createdAt: new Date().toISOString()
    }));
  }

  private isValidAccount(value: unknown): value is HouseholdAccount {
    if (!value || typeof value !== 'object') return false;
    const account = value as Partial<HouseholdAccount>;
    return typeof account.id === 'string' && account.id.length > 0 &&
      typeof account.displayName === 'string' && account.displayName.trim().length > 0 &&
      Array.isArray(account.aliases) && account.aliases.every(alias => typeof alias === 'string') &&
      typeof account.identityKey === 'string' && account.identityKey.length > 0 &&
      typeof account.createdAt === 'string' && !Number.isNaN(new Date(account.createdAt).getTime()) &&
      (account.archivedAt === undefined ||
        (typeof account.archivedAt === 'string' && !Number.isNaN(new Date(account.archivedAt).getTime())));
  }

  private trySaveAccounts(accounts: HouseholdAccount[]): void {
    try { this.saveAccounts(accounts); } catch { /* Existing records remain readable if storage is unavailable. */ }
  }

  private newId(): string {
    return typeof crypto?.randomUUID === 'function'
      ? crypto.randomUUID()
      : `household-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
