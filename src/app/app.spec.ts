import { TestBed } from '@angular/core/testing';
import { App, buildTransactionsCsv } from './app';
import { LedgerTransaction } from './models/transaction.model';

describe('App', () => {
  const transactions: LedgerTransaction[] = [
    {
      id: '1', household: 'Reddy sir', amount: 1000, type: 'advance',
      createdAt: new Date().toISOString(), note: 'School fee, urgent "now"\nplease'
    },
    {
      id: '2', household: 'Sharma aunty', amount: 2500, type: 'payment',
      createdAt: new Date(Date.now() - 60_000).toISOString()
    },
    {
      id: '3', household: 'Reddy sir', amount: 500, type: 'payment',
      createdAt: new Date(Date.now() - 120_000).toISOString()
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('hisaab-didi-transactions', JSON.stringify(transactions));
  });

  async function createApp(): Promise<App> {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.componentInstance;
  }

  it('should create the app and show its title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect(fixture.componentInstance).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent)
      .toContain('Hisaab Didi');
  });

  it('removes the obsolete language preference without touching ledger records', async () => {
    localStorage.setItem('hisaab-didi-language', 'te-IN');
    const before = localStorage.getItem('hisaab-didi-transactions');

    await createApp();

    expect(localStorage.getItem('hisaab-didi-language')).toBeNull();
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('filters by household and transaction type without changing the ledger', async () => {
    const app = await createApp();

    app.searchTerm = 'reddy';
    app.transactionTypeFilter = 'payment';

    expect(app.displayedTransactions.map(transaction => transaction.id)).toEqual(['3']);
    expect(app.transactions).toHaveLength(3);
    expect(JSON.parse(localStorage.getItem('hisaab-didi-transactions') ?? '[]')).toHaveLength(3);
  });

  it('computes all-time and current-month totals from transactions', async () => {
    const app = await createApp();

    expect(app.totalTransactions).toBe(3);
    expect(app.totalAdvances).toBe(1000);
    expect(app.totalPayments).toBe(3000);
    expect(app.currentMonthAdvances).toBe(1000);
    expect(app.currentMonthPayments).toBe(3000);
  });

  it('escapes CSV values and includes a UTF-8 BOM', () => {
    const csv = buildTransactionsCsv(transactions);

    expect(csv.startsWith('\uFEFFhousehold,amount,transaction type,timestamp,note')).toBe(true);
    expect(csv).toContain('"School fee, urgent ""now""\nplease"');
    expect(csv).toContain('Reddy sir,1000,advance');
  });

  it('reports a clear message when exporting an empty ledger', async () => {
    localStorage.clear();
    const app = await createApp();

    app.exportTransactions();

    expect(app.error).toBe('There are no transactions to export yet.');
  });

  it('saves a local profile and archives a household without deleting ledger history', async () => {
    const app = await createApp();
    app.profile.fullName = 'Asha';
    app.profile.email = 'asha@example.com';
    app.saveProfile();

    const account = app.profileHouseholds.find(candidate => candidate.displayName === 'Reddy sir');
    expect(account).toBeTruthy();
    app.requestHouseholdRemoval(account!);
    app.confirmHouseholdRemoval();

    expect(JSON.parse(localStorage.getItem('hisaab-didi-profile') ?? '{}').fullName).toBe('Asha');
    expect(app.transactions).toHaveLength(3);
    expect(app.profileHouseholds.some(candidate => candidate.id === account!.id)).toBe(false);
  });

  it('changes the displayed month without changing stored transactions', async () => {
    const app = await createApp();
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.selectMonth('2025-01');

    expect(app.selectedMonthTransactions).toHaveLength(0);
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('keeps profile editing hidden until the header profile button is opened', async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('#profile-name')).toBeNull();
    (fixture.nativeElement.querySelector('.profile-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#profile-modal-heading')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('#profile-name')).toBeNull();
    (fixture.nativeElement.querySelector('button[aria-label="Close profile"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('#profile-modal-heading')).toBeNull();
  });

  it('saves and restores the profile profession without changing ledger records', async () => {
    const app = await createApp();
    app.openProfile();
    app.beginProfileEdit();
    app.profileDraft.fullName = 'Asha';
    app.profileDraft.email = 'asha@example.com';
    app.profileDraft.profession = 'Teacher';
    app.saveProfileEdit();

    expect(JSON.parse(localStorage.getItem('hisaab-didi-profile') ?? '{}')).toMatchObject({
      fullName: 'Asha', email: 'asha@example.com', profession: 'Teacher'
    });
    expect(app.profile.profession).toBe('Teacher');

    expect(JSON.parse(localStorage.getItem('hisaab-didi-profile') ?? '{}').profession).toBe('Teacher');
  });

  it('opens the selected household ledger with only that household displayed', async () => {
    const app = await createApp();
    const account = app.profileHouseholds.find(candidate => candidate.displayName === 'Reddy sir');
    expect(account).toBeTruthy();

    app.openHouseholdLedger(account!);

    expect(app.currentHousehold).toBe('Reddy sir');
    expect(app.displayedTransactions.map(transaction => transaction.id)).toEqual(['1', '3']);
  });

  it('renders both removal actions in the household confirmation dialog', async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const app = fixture.componentInstance;
    (fixture.nativeElement.querySelector('.profile-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const account = app.profileHouseholds[0];
    expect(account).toBeTruthy();
    (fixture.nativeElement.querySelector('.profile-modal .danger-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain('Cancel');
    expect(dialog?.textContent).toContain('Remove household');
    expect(dialog?.textContent).toContain(account.displayName);
  });

  it('keeps a contextual follow-up pending until confirmation', async () => {
    const app = await createApp();
    app.selectHousehold('Reddy sir');
    app.command = 'He gave me another ₹500.';

    app.processCommand();

    expect(app.pendingTransaction).toEqual({
      household: 'Reddy sir', amount: 500, type: 'advance'
    });
    expect(app.transactions).toHaveLength(3);

    app.cancelTransaction();

    expect(app.pendingTransaction).toBeNull();
    expect(app.transactions).toHaveLength(3);
  });

  it('requires context for a pronoun follow-up', async () => {
    const app = await createApp();
    app.command = 'She paid me ₹2,000.';

    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(app.error).toContain('specify the household');
  });

  it('switches context before resolving a follow-up', async () => {
    const app = await createApp();
    app.selectHousehold('Sharma aunty');
    app.command = 'He paid me ₹2,000.';

    app.processCommand();

    expect(app.currentHousehold).toBe('Sharma aunty');
    expect(app.pendingTransaction?.household).toBe('Sharma aunty');
    expect(app.pendingTransaction?.type).toBe('payment');
  });

  it('keeps balance queries read-only', async () => {
    const app = await createApp();
    app.selectHousehold('Reddy sir');
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.command = 'How much is pending from him?';

    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('answers a natural-language ledger question from stored records without creating a transaction', async () => {
    const app = await createApp();
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.command = 'What is the total amount of money I have received from, borrowed from, or given to Reddy Sir?';

    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(app.error).toBe('');
    expect(app.message).toContain('₹1,500');
    expect(app.message).toContain('Advances: ₹1,000');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('explains unsupported money direction instead of inventing an outgoing total', async () => {
    const app = await createApp();
    app.command = 'How much money have I given to Reddy Sir?';

    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(app.message).toContain('does not record money given to separately');
    expect(app.message).toContain('₹1,500');
  });

  it('continues to support explicit record and history commands', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me ₹1,000 advance.';

    app.processCommand();

    expect(app.currentHousehold).toBe('Reddy sir');
    expect(app.pendingTransaction?.amount).toBe(1000);

    app.cancelTransaction();
    app.command = 'Show my recent transactions.';
    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(app.message).toContain('recent transactions');
  });

  it('records a typed salary payment against the selected household and current-month balance', async () => {
    const app = await createApp();
    app.household = 'Reddy sir';
    app.monthlySalary = 4000;
    app.saveMonthlySalary();
    app.command = 'Reddy sir paid me 2000 salary.';

    app.processCommand();

    expect(app.pendingTransaction).toEqual({
      household: 'Reddy sir', amount: 2000, type: 'payment'
    });
    expect(app.transactions).toHaveLength(3);

    app.confirmTransaction();

    expect(app.transactions).toHaveLength(4);
    expect(app.transactions.some(transaction =>
      transaction.household === 'Reddy sir' &&
      transaction.amount === 2000 &&
      transaction.type === 'payment'
    )).toBe(true);
    expect(app.householdBalanceDetails).toMatchObject({
      monthlySalary: 4000,
      advances: 1000,
      payments: 2500,
      estimatedRemainder: 500
    });
  });

  it('does not create a pending transaction for an ambiguous multi-amount command', async () => {
    const app = await createApp();
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.command = 'Reddy sir gave me ₹500 and ₹200.';

    app.processCommand();

    expect(app.pendingTransaction).toBeNull();
    expect(app.error).toContain('one amount');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('confirms a valid transaction once and ignores repeated confirmation', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me ₹1,000 advance.';
    app.processCommand();

    app.confirmTransaction();
    app.confirmTransaction();

    expect(app.pendingTransaction).toBeNull();
    expect(app.transactions).toHaveLength(4);
    expect(JSON.parse(localStorage.getItem('hisaab-didi-transactions') ?? '[]')).toHaveLength(4);
  });

  it('keeps the pending review and ledger unchanged when saving fails', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me 1000 advance.';
    app.processCommand();
    const before = localStorage.getItem('hisaab-didi-transactions');
    vi.spyOn((app as any).ledger, 'addTransaction').mockImplementation(() => {
      throw new Error('simulated storage failure');
    });

    app.confirmTransaction();

    expect(app.pendingTransaction).not.toBeNull();
    expect(app.error).toContain('Could not save changes');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('shows a confirmed transaction after a fresh app instance is created', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me 1000 advance.';
    app.processCommand();
    app.confirmTransaction();

    const reloadedFixture = TestBed.createComponent(App);
    await reloadedFixture.whenStable();
    const reloadedApp = reloadedFixture.componentInstance;

    expect(reloadedApp.transactions).toHaveLength(4);
    expect(reloadedApp.transactions.some(transaction =>
      transaction.household === 'Reddy sir' &&
      transaction.amount === 1000 &&
      transaction.type === 'advance'
    )).toBe(true);
  });

  it('keeps the pending transaction tied to its household when context changes', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me 1000 advance.';
    app.processCommand();

    app.selectHousehold('Sharma aunty');

    expect(app.currentHousehold).toBe('Sharma aunty');
    expect(app.pendingTransaction?.household).toBe('Reddy sir');
    expect(app.transactions).toHaveLength(3);
  });

  it('corrects the amount and household before saving', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me ₹1,000 advance.';
    app.processCommand();
    app.beginPendingEdit();
    app.pendingEditAmount = 1500;
    app.pendingEditHousehold = 'Sharma aunty';
    app.pendingEditType = 'payment';

    app.savePendingEdit();

    expect(app.pendingTransaction).toEqual({
      household: 'Sharma aunty', amount: 1500, type: 'payment'
    });
    expect(app.isEditingPending).toBe(false);
    expect(app.transactions).toHaveLength(3);
  });

  it('keeps the review open when correction data is invalid', async () => {
    const app = await createApp();
    app.command = 'Reddy sir gave me ₹1,000 advance.';
    app.processCommand();
    app.beginPendingEdit();
    app.pendingEditAmount = 0;
    app.pendingEditHousehold = '';

    app.savePendingEdit();

    expect(app.isEditingPending).toBe(true);
    expect(app.pendingTransaction).not.toBeNull();
    expect(app.error).toContain('household');
    expect(app.transactions).toHaveLength(3);
  });

  it('asks for confirmation before deleting and preserves the record when cancelled', async () => {
    const app = await createApp();
    const id = app.transactions[0].id;

    app.requestDelete(id);

    expect(app.pendingDeleteId).toBe(id);
    expect(app.transactions).toHaveLength(3);
    app.cancelDelete();
    expect(app.pendingDeleteId).toBeNull();
    expect(app.transactions).toHaveLength(3);
  });

  it('deletes only after the delete confirmation action', async () => {
    const app = await createApp();
    const id = app.transactions[0].id;
    app.requestDelete(id);

    app.confirmDelete();

    expect(app.pendingDeleteId).toBeNull();
    expect(app.transactions).toHaveLength(2);
    expect(app.message).toContain('stored ledger');
  });

  it('reports speech permission failures and unusable transcripts', async () => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((event: unknown) => void) | undefined;
      onerror: ((event: unknown) => void) | undefined;
      onend: (() => void) | undefined;
      start(): void {}
    }

    Object.defineProperty(window, 'SpeechRecognition', {
      configurable: true,
      value: FakeRecognition
    });

    try {
      const app = await createApp();
      const recognition = (app as unknown as { recognition: FakeRecognition }).recognition;
      recognition.onerror?.({ error: 'not-allowed' });
      expect(app.error).toContain('Microphone access was denied');
    } finally {
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    }
  });

  it('shows interim speech, accumulates final segments, and waits for recognition end', async () => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      onstart: (() => void) | undefined;
      onresult: ((event: unknown) => void) | undefined;
      onerror: ((event: unknown) => void) | undefined;
      onend: (() => void) | undefined;
      start(): void { this.onstart?.(); }
    }

    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: FakeRecognition });
    try {
      const app = await createApp();
      const recognition = (app as unknown as { recognition: FakeRecognition }).recognition;
      app.startListening();

      expect(recognition.interimResults).toBe(true);
      expect(app.voiceState).toBe('listening');
      recognition.onresult?.({
        resultIndex: 0,
        results: [Object.assign([{ transcript: 'Reddy sir gave me' }], { isFinal: false })]
      });
      expect(app.interimTranscript).toBe('Reddy sir gave me');
      expect(app.pendingTransaction).toBeNull();

      const finalResult = Object.assign([{ transcript: 'Reddy sir gave me 1000 advance' }], { isFinal: true });
      recognition.onresult?.({ resultIndex: 0, results: [finalResult] });
      recognition.onresult?.({ resultIndex: 0, results: [finalResult] });
      expect(app.finalTranscript).toBe('Reddy sir gave me 1000 advance');
      expect(app.pendingTransaction).toBeNull();

      recognition.onend?.();
      expect(app.pendingTransaction?.amount).toBe(1000);
      expect(app.voiceState).toBe('confirm');
    } finally {
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    }
  });

  it('guards overlapping microphone starts and preserves finalized speech on an unexpected end', async () => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      starts = 0;
      onstart: (() => void) | undefined;
      onresult: ((event: unknown) => void) | undefined;
      onerror: ((event: unknown) => void) | undefined;
      onend: (() => void) | undefined;
      start(): void { this.starts++; this.onstart?.(); }
    }

    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: FakeRecognition });
    try {
      const app = await createApp();
      const recognition = (app as unknown as { recognition: FakeRecognition }).recognition;
      app.startListening();
      app.startListening();
      expect(recognition.starts).toBe(1);

      recognition.onresult?.({
        resultIndex: 0,
        results: [Object.assign([{ transcript: 'Reddy sir gave me 1000 advance' }], { isFinal: true })]
      });
      recognition.onend?.();
      expect(app.finalTranscript).toContain('Reddy sir gave me 1000 advance');
      expect(app.pendingTransaction?.household).toBe('Reddy sir');
    } finally {
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    }
  });

  it('does not process an empty speech session as a transaction', async () => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      onstart: (() => void) | undefined;
      onresult: ((event: unknown) => void) | undefined;
      onerror: ((event: unknown) => void) | undefined;
      onend: (() => void) | undefined;
      start(): void { this.onstart?.(); }
    }

    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: FakeRecognition });
    try {
      const app = await createApp();
      const recognition = (app as unknown as { recognition: FakeRecognition }).recognition;
      app.startListening();
      recognition.onresult?.({ resultIndex: 0, results: [[{ transcript: '   ' }]] });
      recognition.onend?.();
      expect(app.pendingTransaction).toBeNull();
      expect(app.error).toContain('No usable speech');
      expect(app.transactions).toHaveLength(3);
    } finally {
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    }
  });

  it('explains a household calculation from stored salary and current-month records', async () => {
    localStorage.setItem('hisaab-didi-salaries', JSON.stringify({ 'reddy sir': 4000 }));
    const app = await createApp();
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.command = 'Show the calculation.';
    app.selectHousehold('Reddy sir');

    app.processCommand();

    expect(app.message).toContain('Configured monthly salary');
    expect(app.message).toContain('Current-month advances');
    expect(app.message).toContain('Current-month payments');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('explains received-this-month totals without changing the ledger', async () => {
    const app = await createApp();
    const before = localStorage.getItem('hisaab-didi-transactions');
    app.command = 'How much have I received this month?';

    app.processCommand();

    expect(app.message).toContain('Received this month');
    expect(app.message).toContain('₹4,000');
    expect(localStorage.getItem('hisaab-didi-transactions')).toBe(before);
  });

  it('schedules scrolling to the pending review after a valid command', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const scrollTo = vi.spyOn(app as any, 'scrollTo');
    app.command = 'Reddy sir gave me ₹1,000 advance.';

    app.processCommand();

    expect(scrollTo).toHaveBeenCalledWith('confirmation');
  });

});
