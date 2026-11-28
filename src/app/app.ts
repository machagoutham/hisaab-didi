import { CommonModule } from '@angular/common';
import { afterNextRender, Component, ElementRef, Injector, OnInit, runInInjectionContext, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { LedgerTransaction, TransactionType } from './models/transaction.model';
import { interpretCommand, CommandIntent } from './services/command-interpreter';
import { LedgerService } from './services/ledger.service';
import { indiaMonthKey } from './services/ledger.service';
import { ProfileService } from './services/profile.service';
import { HouseholdAccount } from './models/household.model';
import { UserProfile } from './models/profile.model';
import { HouseholdAmbiguousError } from './services/household.service';

const englishCopy: Record<string, string> = {
  appTitle: 'Hisaab Didi', tagline: 'Your work. Your money. Just talk.', privateLedger: 'Private ledger', eyebrow: 'YOUR MONEY, YOUR RECORDS',
  heroTitle: 'No forms. No confusion. Just talk.', heroDescription: 'Record advances and salary payments in your own words.', listening: 'Listening...', speakClearly: 'Speak clearly now', recognizedTranscript: 'Recognized transcript', tapMicrophone: 'Tap the microphone to speak', typeCommand: 'Or type what you want to say', commandPlaceholder: 'Reddy sir gave me ₹1,000 advance', understand: 'Understand my words →', trySaying: 'Try saying:', recordAdvance: 'Record an advance', checkBalance: 'Check a balance',
  currentHousehold: 'CURRENT HOUSEHOLD', followUpHint: 'Follow-up commands like “He gave me another ₹500” will use this household.', clearHousehold: 'Clear current household', noHousehold: 'No household selected. Specify one before using a pronoun follow-up.', changeHousehold: 'Change household', chooseHousehold: 'Choose a household', householdSettings: 'HOUSEHOLD SETTINGS', setMonthlySalary: 'Set monthly salary', salaryDescription: 'Enter the household name and its agreed monthly salary.', householdName: 'Household name', salaryAmount: 'Monthly salary (₹)', saveSalary: 'Save monthly salary', useHousehold: 'Use this household for follow-ups', currentEstimatedBalance: 'Current estimated balance', salaryNotConfigured: 'Salary not configured',
  pleaseConfirm: 'PLEASE CONFIRM', reviewBeforeSaving: 'Review before saving', notSaved: 'This transaction has not been saved yet. Check every detail before confirming.', household: 'Household', amount: 'Amount (₹)', transactionType: 'Transaction type', advanceReceived: 'Advance received', paymentReceived: 'Salary payment received', note: 'Note', confirmSave: 'Confirm and save', saving: 'Saving...', editDetails: 'Edit details', cancel: 'Cancel', reviewCorrection: 'Review correction', keepOriginal: 'Keep original', deleteRecordQuestion: 'DELETE RECORD?', removeTransaction: 'Remove this transaction?', deleteWarning: 'This removes the record from this device’s stored ledger. It cannot be undone from this screen.', keepRecord: 'Keep record',
  yourRecords: 'YOUR RECORDS', recentTransactions: 'Recent transactions', exportTransactions: 'Export transactions', totalRecords: 'Total records', totalAdvances: 'Total advances', totalPayments: 'Total payments', currentMonth: 'Current month', advances: 'Advances', payments: 'Payments', salaryFormula: 'Estimated remainder = configured salary − current-month advances − current-month payments', searchHousehold: 'Search household', searchPlaceholder: 'e.g. Reddy sir', filterByType: 'Filter by type', allTransactions: 'All transactions', ledgerStarts: 'Your ledger starts here', recordFirst: 'Record your first transaction by speaking or typing above.', noMatches: 'No matching transactions', tryDifferent: 'Try a different household name or transaction type.', showingRecords: 'Showing {shown} of {total} records', footerPrivate: 'Your records stay in this browser on this device.',
  voiceUnavailable: 'Voice recognition is unavailable in this browser. Please type your command.', microphoneDenied: 'Microphone access was denied. Allow microphone access or type the command.', noSpeech: 'No speech was detected. Please try again or type the command.', speechFailed: 'Voice recognition failed. Please try again or type the command.', microphoneStartFailed: 'Could not start the microphone. Please try again.', noUsableSpeech: 'No usable speech was heard. Please try again or type the command.', emptyCommand: 'Please speak or type a command.', householdRequired: 'Please specify the household. A follow-up needs one current household.', amountRequired: 'Please include a positive amount and the household.', amountPositive: 'Please provide a valid positive amount.', typeRequired: 'Choose either advance or payment before confirming.', transactionCancelled: 'Transaction cancelled. Nothing was saved.', reviewUpdated: 'Review updated. Nothing has been saved yet.', salarySaved: 'Monthly salary of {amount} saved for {household}.', transactionRecorded: '{amount} recorded for {household}.', exported: 'Exported {count} transaction(s).', noTransactionsExport: 'There are no transactions to export yet.', deleteCancelled: 'Deletion cancelled. Nothing was removed.', deleted: 'Transaction deleted from this device’s stored ledger.', storageReadFailed: 'Could not read the stored ledger on this device.', storageWriteFailed: 'Could not save changes to this device. Check browser storage and try again.', salaryMissing: 'The monthly salary for {household} is not set yet. Configure it before using a salary-based estimate.', balanceExplanation: 'Configured monthly salary: {salary}. Current-month advances: {advances}. Current-month payments: {payments}. Estimated remainder: {remainder}. This is an estimate using salary minus current-month advances and payments.', negativeBalance: 'Estimated remainder is negative by {amount}; please verify the records.', receivedThisMonth: 'Received this month{scope}: {total} (advances {advances}; payments {payments}).', historyShown: 'Showing your recent transactions.', calculationMissingHousehold: 'Please specify the household or select one before showing the calculation.', unknownCommand: 'I could not understand that command. Please try a supported transaction or question.'
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  household = '';
  amount: number | null = null;
  type: TransactionType = 'advance';
  command = '';
  monthlySalary: number | null = null;
  searchTerm = '';
  transactionTypeFilter: 'all' | TransactionType = 'all';
  currentHousehold: string | null = null;
  selectedMonthKey = indiaMonthKey(new Date());
  profile: UserProfile = { fullName: '', email: '', profession: '' };
  profileMessage = '';
  profileError = '';
  pendingHouseholdRemoval: HouseholdAccount | null = null;
  profileOpen = false;
  profileEditing = false;
  profileDraft: UserProfile = { fullName: '', email: '', profession: '' };
  isRemovingHousehold = false;
  activeSection: 'dashboard' | 'record' | 'transactions' | 'households' | 'salary' = 'dashboard';

  transactions: LedgerTransaction[] = [];
  pendingTransaction: {
    household: string;
    amount: number;
    type: TransactionType;
    note?: string;
  } | null = null;
  pendingEditHousehold = '';
  pendingEditAmount: number | null = null;
  pendingEditType: TransactionType = 'advance';
  isEditingPending = false;
  isSaving = false;
  pendingDeleteId: string | null = null;
  message = '';
  error = '';
  isListening = false;
  interimTranscript = '';
  finalTranscript = '';
  voiceState: 'idle' | 'listening' | 'processing' | 'confirm' | 'saving' | 'completed' | 'error' = 'idle';
  lastVoiceTimings: { recognitionToFirstInterimMs?: number; recognitionToFinalMs?: number; processingMs?: number; completionMs?: number } | null = null;
  mergePrimaryId = '';
  mergeSecondaryId = '';
  mergePreferredDisplayName = '';
  pendingMerge: { primary: HouseholdAccount; secondary: HouseholdAccount } | null = null;
  @ViewChild('confirmationPanel') confirmationPanel?: ElementRef<HTMLElement>;
  @ViewChild('deletePanel') deletePanel?: ElementRef<HTMLElement>;
  @ViewChild('resultPanel') resultPanel?: ElementRef<HTMLElement>;
  @ViewChild('statusMessage') statusMessage?: ElementRef<HTMLElement>;
  @ViewChild('errorMessage') errorMessage?: ElementRef<HTMLElement>;

  private readonly contextStorageKey = 'hisaab-didi-current-household';
  private recognition: any;
  private recognitionRunning = false;
  private speechSessionHadError = false;
  private speechStartedAt = 0;
  private firstInterimAt = 0;
  private finalTranscriptAt = 0;
  private processingStartedAt = 0;
  private processingFromSpeech = false;
  private finalSpeechSegments = new Map<number, string>();
  private interimSpeechSegments = new Map<number, string>();

  constructor(private ledger: LedgerService, private profileService: ProfileService, private injector: Injector) {}

  ngOnInit(): void {
    this.clearObsoleteUiPreference();
    this.profile = this.profileService.getProfile();
    this.refreshTransactions();
    this.restoreCurrentHousehold();
    this.setupSpeechRecognition();
  }

  private clearObsoleteUiPreference(): void {
    try {
      localStorage.removeItem('hisaab-didi-language');
    } catch {
      // An unavailable storage area must not prevent the English UI from loading.
    }
  }

  t(key: string, params: Record<string, string | number> = {}): string {
    return (englishCopy[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  }

  get balance(): number {
    return this.currentHousehold
      ? this.ledger.getBalance(this.currentHousehold)
      : 0;
  }

  get totalTransactions(): number {
    return this.transactions.length;
  }

  get displayedTransactions(): LedgerTransaction[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.selectedMonthTransactions.filter(transaction => {
      const matchesHousehold = !search ||
        transaction.household.toLowerCase().includes(search);
      const matchesType = this.transactionTypeFilter === 'all' ||
        transaction.type === this.transactionTypeFilter;

      return matchesHousehold && matchesType;
    });
  }

  get totalAdvances(): number {
    return this.sumTransactions('advance');
  }

  get totalPayments(): number {
    return this.sumTransactions('payment');
  }

  get currentMonthTransactions(): LedgerTransaction[] {
    const currentKey = indiaMonthKey(new Date());
    return this.transactions.filter(transaction => indiaMonthKey(transaction.createdAt) === currentKey);
  }

  get selectedMonthTransactions(): LedgerTransaction[] {
    return this.transactions.filter(transaction => indiaMonthKey(transaction.createdAt) === this.selectedMonthKey);
  }

  get availableMonthKeys(): string[] {
    const keys = new Set(this.transactions.map(transaction => indiaMonthKey(transaction.createdAt)));
    keys.add(indiaMonthKey(new Date()));
    return [...keys].sort((a, b) => b.localeCompare(a));
  }

  monthLabel(monthKey: string): string {
    const [year, month] = monthKey.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric'
    }).format(new Date(Date.UTC(year, month - 1, 15)));
  }

  get selectedMonthSalary(): number {
    return this.currentHousehold ? this.ledger.getMonthlySalary(this.currentHousehold) : 0;
  }

  get selectedMonthBalanceDetails() {
    return this.currentHousehold
      ? this.ledger.getHouseholdBalanceForMonth(this.currentHousehold, this.selectedMonthKey)
      : null;
  }

  selectMonth(monthKey: string): void {
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      this.selectedMonthKey = monthKey;
      this.searchTerm = '';
      this.transactionTypeFilter = 'all';
      this.scrollTo('result');
    }
  }

  get currentMonthAdvances(): number {
    return this.sumTransactions('advance', this.currentMonthTransactions);
  }

  get currentMonthPayments(): number {
    return this.sumTransactions('payment', this.currentMonthTransactions);
  }

  get currentMonthReceived(): number {
    return this.currentMonthAdvances + this.currentMonthPayments;
  }

  get selectedMonthReceived(): number {
    return this.sumTransactions('advance', this.selectedMonthTransactions) +
      this.sumTransactions('payment', this.selectedMonthTransactions);
  }

  sumTransactionsForView(type: TransactionType): number {
    return this.sumTransactions(type, this.selectedMonthTransactions);
  }

  get householdBalanceDetails() {
    return this.currentHousehold
      ? this.ledger.getHouseholdBalance(this.currentHousehold)
      : null;
  }

  get householdOptions(): string[] {
    const names = new Map<string, string>();

    for (const account of this.ledger.getHouseholdAccounts()) {
      names.set(account.displayName.trim().toLowerCase(), account.displayName);
    }

    for (const transaction of this.transactions) {
      names.set(transaction.household.trim().toLowerCase(), transaction.household.trim());
    }

    if (this.currentHousehold) {
      names.set(this.currentHousehold.trim().toLowerCase(), this.currentHousehold);
    }

    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }

  get profileHouseholds(): HouseholdAccount[] {
    return this.ledger.getHouseholdAccounts();
  }

  profileHouseholdTransactionCount(account: HouseholdAccount): number {
    return this.transactions.filter(transaction =>
      transaction.householdId === account.id ||
      this.ledger.resolveHousehold(transaction.household).account?.id === account.id
    ).length;
  }

  saveProfile(): void {
    this.profileMessage = '';
    this.profileError = '';
    try {
      this.profileService.saveProfile(this.profile);
      this.profileMessage = 'Profile saved on this device.';
    } catch {
      this.profileError = 'Could not save the profile on this device.';
    }
  }

  openProfile(): void {
    this.profileDraft = { ...this.profile };
    this.profileMessage = '';
    this.profileError = '';
    this.profileEditing = false;
    this.profileOpen = true;
  }

  closeProfile(): void {
    if (this.isRemovingHousehold) return;
    this.profileOpen = false;
    this.profileEditing = false;
    this.profileError = '';
  }

  beginProfileEdit(): void {
    this.profileDraft = { ...this.profile };
    this.profileMessage = '';
    this.profileError = '';
    this.profileEditing = true;
  }

  cancelProfileEdit(): void {
    this.profileDraft = { ...this.profile };
    this.profileEditing = false;
    this.profileError = '';
  }

  saveProfileEdit(): void {
    try {
      this.profileService.saveProfile(this.profileDraft);
      this.profile = {
        ...this.profileDraft,
        fullName: this.profileDraft.fullName.trim(),
        email: this.profileDraft.email.trim(),
        profession: this.profileDraft.profession.trim()
      };
      this.profileDraft = { ...this.profile };
      this.profileEditing = false;
      this.profileError = '';
      this.profileMessage = 'Profile saved on this device.';
    } catch {
      this.profileError = 'Could not save the profile on this device.';
    }
  }

  navigateTo(section: 'dashboard' | 'record' | 'transactions' | 'households' | 'salary'): void {
    this.activeSection = section;
    const target = document.getElementById(`${section}-section`);
    target?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  requestHouseholdRemoval(account: HouseholdAccount): void {
    this.pendingHouseholdRemoval = account;
    this.profileMessage = '';
    this.profileError = '';
    this.profileOpen = true;
  }

  cancelHouseholdRemoval(): void {
    this.pendingHouseholdRemoval = null;
    this.profileMessage = 'Household removal cancelled. Financial history was not changed.';
  }

  confirmHouseholdRemoval(): void {
    const account = this.pendingHouseholdRemoval;
    if (!account || this.isRemovingHousehold) return;
    this.isRemovingHousehold = true;
    try {
      this.ledger.removeHouseholdFromProfile(account.id);
      if (this.currentHousehold === account.displayName) this.clearCurrentHousehold();
      this.pendingHouseholdRemoval = null;
      this.profileMessage = `${account.displayName} was removed from this profile. Its financial history was preserved.`;
      this.refreshTransactions();
    } catch {
      this.profileError = 'Could not remove the household from this profile. No financial records were deleted.';
    } finally {
      this.isRemovingHousehold = false;
    }
  }

  openHouseholdLedger(account: HouseholdAccount): void {
    this.selectHousehold(account.displayName);
    this.searchTerm = account.displayName;
    this.transactionTypeFilter = 'all';
    this.profileOpen = false;
    this.scrollTo('result');
  }

  get pendingDeleteTransaction(): LedgerTransaction | null {
    return this.pendingDeleteId
      ? this.transactions.find(transaction => transaction.id === this.pendingDeleteId) ?? null
      : null;
  }

  private sumTransactions(
    type: TransactionType,
    source = this.transactions
  ): number {
    return source
      .filter(transaction => transaction.type === type)
      .reduce((total, transaction) => total + transaction.amount, 0);
  }

  refreshTransactions(): void {
    this.transactions = this.ledger.getTransactions();

    if (this.ledger.lastStorageError === 'read') {
      this.error = this.t('storageReadFailed');
    }

    if (this.currentHousehold && !this.ledger.hasHousehold(this.currentHousehold)) {
      this.clearCurrentHousehold();
    }
  }

  selectHousehold(value: string): void {
    const requestedName = value.trim();
    const match = this.ledger.resolveHousehold(requestedName);

    if (match.status === 'ambiguous') {
      this.error = 'More than one household matches that name. Choose a household from the list.';
      this.message = '';
      return;
    }

    const name = match.account?.displayName ?? requestedName;

    if (!name) {
      this.clearCurrentHousehold();
      return;
    }

    this.currentHousehold = name;
    this.household = name;
    let contextSaved = true;

    try {
      localStorage.setItem(this.contextStorageKey, name);
    } catch {
      contextSaved = false;
      this.error = 'Could not save the selected household on this device.';
    }

    if (contextSaved) {
      this.error = '';
      this.message = `Current household: ${name}.`;
    }
  }

  clearCurrentHousehold(): void {
    this.currentHousehold = null;
    this.household = '';
    try {
      localStorage.removeItem(this.contextStorageKey);
    } catch {
      this.error = 'Could not clear the selected household on this device.';
    }
  }

  private restoreCurrentHousehold(): void {
    let stored = '';

    try {
      stored = localStorage.getItem(this.contextStorageKey)?.trim() ?? '';
    } catch {
      this.error = 'Could not read the selected household from this device.';
      return;
    }

    if (!stored || !this.ledger.hasHousehold(stored)) {
      try {
        localStorage.removeItem(this.contextStorageKey);
      } catch {
        this.error = 'Could not clear invalid household context from this device.';
      }
      return;
    }

    const resolved = this.ledger.resolveHousehold(stored).account;
    const restoredName = resolved?.displayName ?? stored;
    this.currentHousehold = restoredName;
    this.household = restoredName;
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount);
  }

  exportTransactions(): void {
    const records = this.ledger.getTransactions();

    if (records.length === 0) {
      this.error = this.t('noTransactionsExport');
      this.message = '';
      return;
    }

    const csv = buildTransactionsCsv(records);
    const date = new Date().toISOString().slice(0, 10);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `hisaab-didi-transactions-${date}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    this.error = '';
    this.message = this.t('exported', { count: records.length });
  }

  prepareTransaction(): void {
    this.error = '';
    this.message = '';
    const name = this.household.trim();

    if (!name) {
      this.error = 'Please enter a household name.';
      return;
    }

    if (this.amount === null || !Number.isFinite(this.amount) || this.amount <= 0) {
      this.error = this.t('amountPositive');
      return;
    }

    this.pendingTransaction = { household: name, amount: this.amount, type: this.type };
    this.pendingEditHousehold = name;
    this.pendingEditAmount = this.amount;
    this.pendingEditType = this.type;
    this.isEditingPending = false;
    this.voiceState = 'confirm';
    this.scrollTo('confirmation');
  }

  confirmTransaction(): void {
    if (!this.pendingTransaction || this.isEditingPending || this.isSaving) {
      return;
    }

    this.isSaving = true;
    this.voiceState = 'saving';

    try {
      this.ledger.addTransaction(this.pendingTransaction);
      const { household, amount } = this.pendingTransaction;

      this.message = this.t('transactionRecorded', { amount: this.formatCurrency(amount), household });
      this.pendingTransaction = null;
      this.amount = null;
      this.isEditingPending = false;
      this.refreshTransactions();
      this.speak(this.message);
      this.voiceState = 'completed';
      this.lastVoiceTimings = {
        ...this.lastVoiceTimings,
        completionMs: this.processingFromSpeech ? this.now() - this.speechStartedAt : undefined
      };
      this.processingFromSpeech = false;
      this.scrollTo('status');
    } catch (error) {
      this.voiceState = 'error';
      this.error = error instanceof HouseholdAmbiguousError
        ? 'More than one household matches that name. Choose the correct household before saving.'
        : this.ledger.lastStorageError === 'write'
        ? this.t('storageWriteFailed')
        : this.t('storageWriteFailed');
    } finally {
      this.isSaving = false;
    }
  }

  cancelTransaction(): void {
    this.pendingTransaction = null;
    this.isEditingPending = false;
    this.message = this.t('transactionCancelled');
    this.voiceState = 'completed';
    this.scrollTo('status');
  }

  beginPendingEdit(): void {
    if (!this.pendingTransaction) {
      return;
    }

    this.pendingEditHousehold = this.pendingTransaction.household;
    this.pendingEditAmount = this.pendingTransaction.amount;
    this.pendingEditType = this.pendingTransaction.type;
    this.isEditingPending = true;
    this.error = '';
    this.message = '';
  }

  cancelPendingEdit(): void {
    this.isEditingPending = false;
    this.error = '';
  }

  savePendingEdit(): void {
    if (!this.pendingTransaction) {
      return;
    }

    const household = this.pendingEditHousehold.trim();
    const amount = this.pendingEditAmount;

    if (!household) {
      this.error = 'Please enter a household name.';
      return;
    }

    if (amount === null || !Number.isFinite(amount) || amount <= 0) {
      this.error = this.t('amountPositive');
      return;
    }

    if (this.pendingEditType !== 'advance' && this.pendingEditType !== 'payment') {
      this.error = this.t('typeRequired');
      return;
    }

    this.pendingTransaction = {
      ...this.pendingTransaction,
      household,
      amount,
      type: this.pendingEditType
    };
    this.selectHousehold(household);
    this.isEditingPending = false;
    this.error = '';
    this.message = this.t('reviewUpdated');
    this.scrollTo('confirmation');
  }

  processCommand(fromSpeech = false): void {
    this.processingFromSpeech = fromSpeech;
    this.voiceState = 'processing';
    this.processingStartedAt = this.now();
    const interpretation = interpretCommand(this.command, this.currentHousehold);
    this.error = '';
    this.message = '';

    if ('error' in interpretation) {
      this.error = this.localizeParserError(interpretation.error);
      this.voiceState = 'error';
      if (fromSpeech) {
        this.lastVoiceTimings = {
          ...this.lastVoiceTimings,
          processingMs: this.now() - this.processingStartedAt
        };
      }
      this.scrollTo('status');
      return;
    }

    const intent: CommandIntent = interpretation.intent;
    if (fromSpeech) {
      this.lastVoiceTimings = {
        ...this.lastVoiceTimings,
        processingMs: this.now() - this.processingStartedAt
      };
    }

    if (intent.kind === 'history') {
      this.searchTerm = '';
      this.transactionTypeFilter = 'all';
      this.message = this.t('historyShown');
      this.voiceState = 'completed';
      this.scrollTo('result');
      return;
    }

    if (intent.kind === 'receivedThisMonth') {
      const records = intent.household
        ? this.currentMonthTransactions.filter(transaction =>
          transaction.household.trim().toLowerCase() === intent.household!.trim().toLowerCase())
        : this.currentMonthTransactions;
      const advances = this.sumTransactions('advance', records);
      const payments = this.sumTransactions('payment', records);
      const scope = intent.household ? ` from ${intent.household}` : ' across all households';
      this.message = this.t('receivedThisMonth', { scope, total: this.formatCurrency(advances + payments), advances: this.formatCurrency(advances), payments: this.formatCurrency(payments) });
      this.speak(this.message);
      this.voiceState = 'completed';
      this.scrollTo('result');
      return;
    }

    if (intent.kind === 'ledgerQuery') {
      this.handleLedgerQuery(intent);
      return;
    }

    this.selectHousehold(intent.household);

    if (intent.kind === 'balance') {
      const monthlySalary = this.ledger.getMonthlySalary(intent.household);

      if (monthlySalary <= 0) {
        this.message = this.t('salaryMissing', { household: intent.household });
        this.voiceState = 'completed';
        this.speak(this.message);
        this.scrollTo('result');
        return;
      }

      const details = this.ledger.getHouseholdBalance(intent.household);
      const balance = details.estimatedRemainder;
      this.message = balance >= 0
        ? `${intent.household} has ₹${balance.toLocaleString('en-IN')} remaining from the configured monthly salary after recorded advances and payments.`
        : `Recorded advances and payments exceed the configured monthly salary by ₹${Math.abs(balance).toLocaleString('en-IN')}. Please verify the records.`;
      this.message = balance >= 0
        ? this.t('balanceExplanation', {
          salary: this.formatCurrency(details.monthlySalary), advances: this.formatCurrency(details.advances),
          payments: this.formatCurrency(details.payments), remainder: this.formatCurrency(balance)
        })
        : this.t('negativeBalance', { amount: this.formatCurrency(Math.abs(balance)) });
      this.speak(this.message);
      this.voiceState = 'completed';
      this.scrollTo('result');
      return;
    }

    if (intent.kind === 'calculation') {
      const details = this.ledger.getHouseholdBalance(intent.household);
      this.message = details.hasSalary
        ? this.buildCalculationMessage(details)
        : this.t('salaryMissing', { household: intent.household });
      this.speak(this.message);
      this.voiceState = 'completed';
      this.scrollTo('result');
      return;
    }

    this.amount = intent.amount;
    this.type = intent.type;
    this.prepareTransaction();
  }

  private handleLedgerQuery(intent: Extract<CommandIntent, { kind: 'ledgerQuery' }>): void {
    const report = this.ledger.getLedgerReport(intent.household);
    if (report.ambiguous) {
      this.voiceState = 'error';
      this.error = `More than one household matches “${intent.household}”. Choose the correct household from the list.`;
      this.scrollTo('status');
      return;
    }

    if (intent.query === 'history') {
      this.searchTerm = intent.household || '';
      this.transactionTypeFilter = 'all';
      this.message = intent.household
        ? `Showing transactions involving ${intent.household}.`
        : this.t('historyShown');
      this.voiceState = 'completed';
      this.scrollTo('result');
      return;
    }

    if (report.transactions.length === 0) {
      this.message = intent.household
        ? `No recorded transactions found for ${intent.household}.`
        : 'No recorded transactions found.';
      this.voiceState = 'completed';
      this.speak(this.message);
      this.scrollTo('result');
      return;
    }

    const scope = intent.household ? ` for ${intent.household}` : '';
    const breakdown = `Advances: ${this.formatCurrency(report.advances)}; payments: ${this.formatCurrency(report.payments)}.`;
    if (intent.query === 'given' || intent.query === 'borrowed') {
      const direction = intent.query === 'given' ? 'given to' : 'borrowed from';
      this.message = `The ledger does not record money ${direction} separately. For${scope}, it records ${this.formatCurrency(report.received)} as received (${breakdown})`;
    } else if (intent.query === 'received') {
      this.message = `Received${scope}: ${this.formatCurrency(report.received)}. ${breakdown}`;
    } else {
      this.message = `Total recorded${scope}: ${this.formatCurrency(report.received)}. ${breakdown} This total uses the stored advance and payment records without counting any record twice.`;
    }
    this.voiceState = 'completed';
    this.speak(this.message);
    this.scrollTo('result');
  }

  private buildCalculationMessage(details: ReturnType<LedgerService['getHouseholdBalance']>): string {
    const remainder = details.estimatedRemainder;
    return remainder >= 0
      ? this.t('balanceExplanation', {
        salary: this.formatCurrency(details.monthlySalary), advances: this.formatCurrency(details.advances),
        payments: this.formatCurrency(details.payments), remainder: this.formatCurrency(remainder)
      })
      : this.t('negativeBalance', { amount: this.formatCurrency(Math.abs(remainder)) });
  }

  private localizeParserError(error: string): string {
    if (error === 'Please speak or type a command.') return this.t('emptyCommand');
    if (error.includes('one current household')) return this.t('householdRequired');
    if (error.includes('positive amount and the household')) return this.t('amountRequired');
    if (error.includes('valid positive amount')) return this.t('amountPositive');
    if (error.includes('advance or a payment')) return this.t('typeRequired');
    if (error.includes('specify the household or select one')) return this.t('calculationMissingHousehold');
    if (error.includes('more than one amount')) return 'I found more than one amount. Please enter one amount to review.';
    if (error.includes('format is unclear')) return 'The amount format is unclear. Please re-enter it, for example ₹1,500.';
    return this.t('unknownCommand');
  }

  private setupSpeechRecognition(): void {
    const browser = window as any;
    const SpeechRecognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'en-IN';
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
    this.recognition.onstart = () => {
      this.isListening = true;
      this.recognitionRunning = true;
      this.voiceState = 'listening';
    };
    this.recognition.onresult = (event: any) => {
      this.captureSpeechResult(event);
    };
    this.recognition.onerror = (event: any) => {
      this.isListening = false;
      this.recognitionRunning = false;
      this.speechSessionHadError = true;
      this.voiceState = 'error';
      this.error = event?.error === 'not-allowed' || event?.error === 'service-not-allowed'
        ? this.t('microphoneDenied')
        : event?.error === 'no-speech'
          ? this.t('noSpeech')
          : this.t('speechFailed');
    };
    this.recognition.onend = () => {
      this.isListening = false;
      this.recognitionRunning = false;
      if (this.speechSessionHadError || this.finalTranscriptAt) return;

      this.finalTranscriptAt = this.now();
      this.interimTranscript = '';
      this.command = this.finalTranscript;
      this.lastVoiceTimings = {
        recognitionToFirstInterimMs: this.firstInterimAt ? this.firstInterimAt - this.speechStartedAt : undefined,
        recognitionToFinalMs: this.finalTranscriptAt - this.speechStartedAt
      };

      if (!this.finalTranscript) {
        this.voiceState = 'error';
        this.error = this.t('noUsableSpeech');
        return;
      }

      this.voiceState = 'processing';
      this.processingStartedAt = this.now();
      this.processCommand(true);
    };
  }

  startListening(): void {
    this.error = '';

    if (this.isListening || this.recognitionRunning) {
      return;
    }

    if (!this.recognition) {
      this.error = this.t('voiceUnavailable');
      return;
    }

    try {
      this.finalSpeechSegments.clear();
      this.interimSpeechSegments.clear();
      this.interimTranscript = '';
      this.finalTranscript = '';
      this.command = '';
      this.speechSessionHadError = false;
      this.speechStartedAt = this.now();
      this.firstInterimAt = 0;
      this.finalTranscriptAt = 0;
      this.recognition.lang = 'en-IN';
      this.isListening = true;
      this.recognitionRunning = true;
      this.voiceState = 'listening';
      this.recognition.start();
    } catch {
      this.isListening = false;
      this.recognitionRunning = false;
      this.voiceState = 'error';
      this.error = this.t('microphoneStartFailed');
    }
  }

  private captureSpeechResult(event: any): void {
    const results = event?.results;
    if (!results) return;

    const startIndex = Number.isInteger(event.resultIndex) ? event.resultIndex : 0;
    for (let index = startIndex; index < results.length; index++) {
      const transcript = results[index]?.[0]?.transcript?.trim();
      if (!transcript) continue;

      if (results[index].isFinal) {
        this.finalSpeechSegments.set(index, transcript);
        this.interimSpeechSegments.delete(index);
      } else {
        this.interimSpeechSegments.set(index, transcript);
        if (!this.firstInterimAt) this.firstInterimAt = this.now();
      }
    }

    this.finalTranscript = [...this.finalSpeechSegments.entries()]
      .sort(([left], [right]) => left - right)
      .map(([, text]) => text)
      .join(' ')
      .trim();
    this.interimTranscript = [...this.interimSpeechSegments.entries()]
      .sort(([left], [right]) => left - right)
      .map(([, text]) => text)
      .join(' ')
      .trim();
    this.command = [this.finalTranscript, this.interimTranscript].filter(Boolean).join(' ');
    this.voiceState = 'listening';
  }

  private now(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  get voiceStateLabel(): string {
    return {
      idle: 'Ready',
      listening: 'Listening',
      processing: 'Processing',
      confirm: 'Confirm details',
      saving: 'Saving',
      completed: 'Completed',
      error: 'Error'
    }[this.voiceState];
  }

  speak(text: string): void {
    if (!('speechSynthesis' in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    const matchingVoice = window.speechSynthesis.getVoices().find(
      voice => voice.lang.toLowerCase() === 'en-in'
    );

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  clearMessage(): void {
    this.message = '';
    this.error = '';
  }

  saveMonthlySalary(): void {
    this.error = '';
    this.message = '';
    const name = this.household.trim();

    if (!name) {
      this.error = this.t('householdName');
      return;
    }

    if (this.monthlySalary === null || !Number.isFinite(this.monthlySalary) || this.monthlySalary <= 0) {
      this.error = this.t('amountPositive');
      return;
    }

    try {
      this.ledger.setMonthlySalary(name, this.monthlySalary);
      this.selectHousehold(name);
      this.message = this.t('salarySaved', { amount: this.formatCurrency(this.monthlySalary), household: name });
      this.monthlySalary = null;
      this.scrollTo('status');
    } catch {
      this.error = 'Could not save the monthly salary. Please try again.';
      this.scrollTo('status');
    }
  }

  reviewHouseholdMerge(): void {
    const accounts = this.ledger.getHouseholdAccounts();
    const primary = accounts.find(account => account.id === this.mergePrimaryId);
    const secondary = accounts.find(account => account.id === this.mergeSecondaryId);
    if (!primary || !secondary || primary.id === secondary.id) {
      this.error = 'Choose two different households to merge.';
      return;
    }

    this.pendingMerge = { primary, secondary };
    this.mergePreferredDisplayName = this.mergePreferredDisplayName.trim() || primary.displayName;
    this.error = '';
    this.message = '';
    this.scrollTo('status');
  }

  cancelHouseholdMerge(): void {
    this.pendingMerge = null;
    this.message = 'Household merge cancelled. No records were changed.';
  }

  confirmHouseholdMerge(): void {
    if (!this.pendingMerge) return;
    const secondaryName = this.pendingMerge.secondary.displayName;
    try {
      this.ledger.mergeHouseholds(
        this.pendingMerge.primary.id,
        this.pendingMerge.secondary.id,
        this.mergePreferredDisplayName
      );
      const mergedName = this.mergePreferredDisplayName.trim();
      this.pendingMerge = null;
      this.mergePrimaryId = '';
      this.mergeSecondaryId = '';
      this.mergePreferredDisplayName = '';
      this.refreshTransactions();
      if (this.currentHousehold === secondaryName) {
        this.selectHousehold(mergedName);
      }
      this.message = `Households merged into ${mergedName}. A backup was kept on this device. `;
      this.scrollTo('status');
    } catch {
      this.error = 'The households could not be merged. Your original records were preserved.';
    }
  }

  householdTransactionCount(accountId: string): number {
    return this.transactions.filter(transaction =>
      transaction.householdId === accountId ||
      this.ledger.resolveHousehold(transaction.household).account?.id === accountId
    ).length;
  }

  get hasMergeBackup(): boolean {
    try {
      return Boolean(localStorage.getItem('hisaab-didi-merge-backup'));
    } catch {
      return false;
    }
  }

  restoreLastMergeBackup(): void {
    try {
      this.ledger.restoreLastMergeBackup();
      this.pendingMerge = null;
      this.refreshTransactions();
      this.message = 'The last household merge backup was restored. No new records were created.';
      this.error = '';
      this.scrollTo('status');
    } catch {
      this.error = 'The household merge backup could not be restored.';
    }
  }

  requestDelete(id: string): void {
    if (this.transactions.some(transaction => transaction.id === id)) {
      this.pendingDeleteId = id;
      this.error = '';
      this.message = '';
      this.scrollTo('delete');
    }
  }

  cancelDelete(): void {
    this.pendingDeleteId = null;
    this.message = this.t('deleteCancelled');
  }

  confirmDelete(): void {
    if (!this.pendingDeleteId) {
      return;
    }

    const id = this.pendingDeleteId;

    try {
      this.ledger.deleteTransaction(id);
      this.pendingDeleteId = null;
      this.refreshTransactions();
      this.message = this.t('deleted');
      this.error = '';
      this.scrollTo('status');
    } catch {
      this.error = this.ledger.lastStorageError === 'write'
        ? this.t('storageWriteFailed')
        : this.t('storageWriteFailed');
    }
  }

  deleteTransaction(id: string): void {
    this.requestDelete(id);
  }

  private scrollTo(target: 'confirmation' | 'delete' | 'result' | 'status'): void {
    runInInjectionContext(this.injector, () => afterNextRender(() => {
      const element = target === 'confirmation'
        ? this.confirmationPanel?.nativeElement
        : target === 'delete'
          ? this.deletePanel?.nativeElement
          : target === 'result'
            ? this.resultPanel?.nativeElement
            : (this.statusMessage?.nativeElement ?? this.errorMessage?.nativeElement);
      if (!element) {
        return;
      }

      element.focus({ preventScroll: true });
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }));
  }
}

export function buildTransactionsCsv(transactions: LedgerTransaction[]): string {
  const headers = ['household', 'amount', 'transaction type', 'timestamp', 'note'];
  const rows = transactions.map(transaction => [
    transaction.household,
    String(transaction.amount),
    transaction.type,
    transaction.createdAt,
    transaction.note ?? ''
  ]);

  return '\uFEFF' + [headers, ...rows]
    .map(row => row.map(csvEscape).join(','))
    .join('\r\n') + '\r\n';
}

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value)
    ? `"${value.replace(/"/g, '""')}"`
    : value;
}
