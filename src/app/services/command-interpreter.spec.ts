import { interpretCommand } from './command-interpreter';

describe('interpretCommand', () => {
  it('interprets a contextual advance follow-up', () => {
    expect(interpretCommand('He gave me another ₹500.', 'Reddy sir')).toEqual({
      intent: { kind: 'record', household: 'Reddy sir', amount: 500, type: 'advance' }
    });
  });

  it('rejects a follow-up without current household context', () => {
    const result = interpretCommand('He gave me another ₹500.', null);

    expect(result).toEqual({
      error: 'Please specify the household. A follow-up needs one current household.'
    });
  });

  it('rejects unsupported or ambiguous pronouns without guessing', () => {
    expect(interpretCommand('They gave me ₹500.', 'Reddy sir')).toEqual({
      error: 'Please specify the household. A follow-up needs one current household.'
    });
    expect(interpretCommand('She paid me ₹2,000.', null)).toEqual({
      error: 'Please specify the household. A follow-up needs one current household.'
    });
  });

  it('supports explicit household switching and read-only history queries', () => {
    expect(interpretCommand('Sharma aunty paid me ₹2,000.', 'Reddy sir')).toEqual({
      intent: { kind: 'record', household: 'Sharma aunty', amount: 2000, type: 'payment' }
    });
    expect(interpretCommand('Show my recent transactions.', 'Reddy sir')).toEqual({
      intent: { kind: 'history' }
    });
    expect(interpretCommand('Ram gave me ₹300 payment.', null)).toEqual({
      intent: { kind: 'record', household: 'Ram', amount: 300, type: 'payment' }
    });
  });

  it('rejects invalid amounts and missing household names', () => {
    expect(interpretCommand('He gave me ₹0.', 'Reddy sir')).toEqual({
      error: 'Please provide a valid positive amount.'
    });
    expect(interpretCommand('gave me ₹500.', 'Reddy sir')).toEqual({
      error: 'Please specify the household. A follow-up needs one current household.'
    });
    expect(interpretCommand('Reddy sir gave me ₹1,50.', null)).toEqual({
      error: 'The amount format is unclear. Please re-enter it, for example ₹1,500.'
    });
    expect(interpretCommand('Reddy sir gave me -₹500.', null)).toEqual({
      error: 'Please provide a valid positive amount.'
    });
    expect(interpretCommand('Reddy sir gave me ₹500 and ₹200.', null)).toEqual({
      error: 'I found more than one amount. Please enter one amount to review.'
    });
  });

  it('supports explainable calculation and current-month received queries', () => {
    expect(interpretCommand('Show the calculation.', 'Reddy sir')).toEqual({
      intent: { kind: 'calculation', household: 'Reddy sir' }
    });
    expect(interpretCommand('How much have I received this month?', 'Reddy sir')).toEqual({
      intent: { kind: 'receivedThisMonth' }
    });
  });

  it('routes natural-language ledger questions to a read-only query intent', () => {
    expect(interpretCommand(
      'What is the total amount of money I have received from, borrowed from, or given to Reddy Sir?',
      null
    )).toEqual({
      intent: { kind: 'ledgerQuery', query: 'associated', household: 'Reddy Sir' }
    });
    expect(interpretCommand('How much money have I given to Reddy Sir?', null)).toEqual({
      intent: { kind: 'ledgerQuery', query: 'given', household: 'Reddy Sir' }
    });
    expect(interpretCommand('Show all transactions involving Reddy Sir.', null)).toEqual({
      intent: { kind: 'ledgerQuery', query: 'history', household: 'Reddy Sir' }
    });
  });

  it('does not require an amount for an informational query', () => {
    expect(interpretCommand('How much money have I received from Reddy Sir?', null)).toEqual({
      intent: { kind: 'ledgerQuery', query: 'received', household: 'Reddy Sir' }
    });
  });

  it('requires context for a salary calculation query', () => {
    expect(interpretCommand('Why is my estimated balance?', null)).toEqual({
      error: 'Please specify the household or select one before showing the calculation.'
    });
  });

  it('does not guess a transaction type from an unspecified money sentence', () => {
    expect(interpretCommand('Reddy sir gave me ₹500.', null)).toEqual({
      error: 'Please say whether this was an advance or a payment.'
    });
  });

  it('supports automatic household creation input with an explicit rupees payment phrase', () => {
    expect(interpretCommand('Raj Sir gave 10000 rupees.', null)).toEqual({
      intent: { kind: 'record', household: 'Raj Sir', amount: 10000, type: 'payment' }
    });
  });

});
