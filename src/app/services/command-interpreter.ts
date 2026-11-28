import { TransactionType } from '../models/transaction.model';

export type CommandIntent =
  | { kind: 'record'; household: string; amount: number; type: TransactionType }
  | { kind: 'balance'; household: string }
  | { kind: 'calculation'; household: string }
  | { kind: 'receivedThisMonth'; household?: string }
  | { kind: 'ledgerQuery'; household?: string; query: 'received' | 'given' | 'borrowed' | 'associated' | 'history' }
  | { kind: 'history' };

export type Interpretation =
  | { intent: CommandIntent }
  | { error: string };

const pronouns = new Set(['he', 'she', 'him', 'her']);
const unsupportedPronouns = new Set(['they', 'them', 'it', 'this', 'that']);

export function interpretCommand(
  command: string,
  currentHousehold: string | null
): Interpretation {
  const text = command.trim();

  if (!text) {
    return { error: 'Please speak or type a command.' };
  }

  if (/^(?:show\s+)?(?:my\s+)?(?:recent\s+)?transactions\.?$/i.test(text) ||
      /^show\s+(?:my\s+)?(?:recent\s+)?history\.?$/i.test(text)) {
    return { intent: { kind: 'history' } };
  }

  if (/^(?:show\s+)?(?:the\s+)?calculation\.?$/i.test(text) ||
      /why\s+is\s+my\s+(?:estimated\s+)?balance/i.test(text)) {
    const household = resolveQueryHousehold(text, currentHousehold);
    return household
      ? { intent: { kind: 'calculation', household } }
      : { error: 'Please specify the household or select one before showing the calculation.' };
  }

  if (/how\s+much\s+have\s+i\s+received\s+this\s+month/i.test(text)) {
    const household = resolveOptionalHousehold(text, currentHousehold);
    return { intent: { kind: 'receivedThisMonth', ...(household ? { household } : {}) } };
  }

  const ledgerQuery = interpretLedgerQuery(text, currentHousehold);
  if (ledgerQuery) {
    return ledgerQuery;
  }

  if (/\b(?:pending|balance|how much)\b/i.test(text)) {
    const household = resolveQueryHousehold(text, currentHousehold);

    if (!household) {
      return { error: 'Please specify the household for this balance question.' };
    }

    return { intent: { kind: 'balance', household } };
  }

  const amountMatches = [...text.matchAll(
    /(?:\u20B9|INR|Rs\.?)?\s*-?\s*\d[\d,]*(?:\.\d+)?/gi
  )];

  if (amountMatches.length === 0) {
    return { error: 'Please include a positive amount and the household.' };
  }

  if (amountMatches.length > 1) {
    return { error: 'I found more than one amount. Please enter one amount to review.' };
  }

  const amountMatch = amountMatches[0];
  const textBeforeAmount = text.slice(0, amountMatch.index);

  if (/-\s*$/.test(textBeforeAmount) || /-/.test(amountMatch[0])) {
    return { error: 'Please provide a valid positive amount.' };
  }

  const normalizedAmount = amountMatch[0]
    .replace(/^(?:\u20B9|INR|Rs\.?)\s*/i, '')
    .replace(/\s/g, '');
  const validAmount = /^-?(?:\d+(?:\.\d{1,2})?|\d+(?:,\d{3})+(?:\.\d{1,2})?)$/;

  if (!validAmount.test(normalizedAmount)) {
    return { error: 'The amount format is unclear. Please re-enter it, for example ₹1,500.' };
  }

  const amount = Number(normalizedAmount.replace(/,/g, ''));

  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Please provide a valid positive amount.' };
  }

  const contextualSubject = text.match(
    /^(he|she|him|her)\s+(?:(?:gave|paid)(?:\s+me)?|received)\b/i
  );
  const explicitSubject = text.match(
    /^(.+?)\s+(?:gave|paid)\s+(?:me\s+)?(?=(?:\u20B9|INR|Rs\.?)?\s*-?\s*\d)/i
  );
  const fromSubject = text.match(
    /\b(?:from|by|for)\s+(.+?)(?=\s+(?:gave|paid|received|advance|salary)\b|[?.!,]|$)/i
  );
  const explicitHousehold = explicitSubject?.[1].trim();
  const subject = contextualSubject
    ? resolveHousehold(contextualSubject[1], currentHousehold)
    : explicitHousehold && !unsupportedPronouns.has(explicitHousehold.toLowerCase())
      ? explicitHousehold
      : fromSubject?.[1];

  if (!subject) {
    return {
      error: 'Please specify the household. A follow-up needs one current household.'
    };
  }

  const plainGavePayment = /\bgave\s+(?:me\s+)?(?:\u20B9|INR|Rs\.?)?\s*-?\s*\d[\d,]*(?:\.\d+)?\s+rupees?\b/i.test(text);
  const isPayment = /\b(?:paid|payment|salary|received\s+salary)\b/i.test(text) || plainGavePayment;
  const isAdvance = /\b(?:advance|another)\b/i.test(text);

  if (!isPayment && !isAdvance) {
    return { error: 'Please say whether this was an advance or a payment.' };
  }

  const type: TransactionType = isPayment ? 'payment' : 'advance';

  return { intent: { kind: 'record', household: subject.trim(), amount, type } };
}

function interpretLedgerQuery(
  text: string,
  currentHousehold: string | null
): Interpretation | null {
  const asksAboutLedger = /\b(?:what|how|show|tell|total|amount|money)\b/i.test(text) &&
    /\b(?:received|given|borrowed|associated|involving|transactions?|history)\b/i.test(text);
  if (!asksAboutLedger) return null;

  const query = /\btransactions?\s+(?:involving|with)\b/i.test(text)
    ? 'history'
    : /\bassociated\s+with\b/i.test(text) ||
        /\breceived\s+from\b.*\b(?:borrowed\s+from|given\s+to)\b/i.test(text)
      ? 'associated'
      : /\bborrowed\s+from\b/i.test(text)
      ? 'borrowed'
      : /\bgiven\s+to\b/i.test(text)
        ? 'given'
        : 'received';

  const household = resolveLedgerQueryHousehold(text, currentHousehold);
  const requiresHousehold = query !== 'history' || /\b(?:involving|with)\b/i.test(text);
  if (requiresHousehold && !household) {
    return { error: 'Please specify the household for this question.' };
  }

  return { intent: { kind: 'ledgerQuery', query, ...(household ? { household } : {}) } };
}

function resolveLedgerQueryHousehold(text: string, currentHousehold: string | null): string | null {
  const relationMatches = [...text.matchAll(/\b(?:from|to|with|involving)\s+/gi)];
  const relation = relationMatches.at(-1);
  if (relation?.index !== undefined) {
    const candidate = text.slice(relation.index + relation[0].length)
      .replace(/[?.!,]+$/g, '')
      .trim();
    return resolveHousehold(candidate, currentHousehold);
  }

  return currentHousehold?.trim() || null;
}

function resolveQueryHousehold(text: string, currentHousehold: string | null): string | null {
  const match = text.match(/\b(?:from|for|of)\s+(.+?)(?:[?.!,]|$)/i);
  return match ? resolveHousehold(match[1], currentHousehold) : currentHousehold;
}

function resolveOptionalHousehold(text: string, currentHousehold: string | null): string | null {
  const match = text.match(/\b(?:from|for)\s+(.+?)(?:[?.!,]|$)/i);
  return match ? resolveHousehold(match[1], currentHousehold) : null;
}

function resolveHousehold(
  value: string,
  currentHousehold: string | null
): string | null {
  const candidate = value.trim();

  if (pronouns.has(candidate.toLowerCase())) {
    return currentHousehold?.trim() || null;
  }

  if (unsupportedPronouns.has(candidate.toLowerCase())) {
    return null;
  }

  return candidate || null;
}
