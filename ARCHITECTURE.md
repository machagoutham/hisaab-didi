# Hisaab Didi architecture

## Runtime flow

The standalone Angular `App` component is the primary screen. It exposes a prominent microphone button and a typed textarea fallback. A speech result becomes the same command string used by the typed flow.

`command-interpreter.ts` performs deterministic, regex-based interpretation. It returns typed intents for records, balance questions, calculation explanations, current-month received totals, and recent history. It supports documented English patterns only. It never writes data.

Record intents are validated and placed in `pendingTransaction`. The review panel shows household, amount, type, and the unsaved state. Only the explicit Confirm and save action calls `LedgerService.addTransaction`. Edit updates the pending object only; Cancel discards it.

## Household context

`currentHousehold` is conversation/UI context, separate from ledger records. It is set by household selection or a reliably parsed explicit household. English `he`, `she`, `him`, and `her` follow-ups use it only when one current household is known. The selected name is stored under `hisaab-didi-current-household` and validated against salary or transaction records when restored.

## English speech

Speech recognition uses `en-IN` immediately before `start()`. Recognition errors, permission denial, unavailable browsers, and empty transcripts leave the typed command path available. Speech synthesis cancels an older utterance, uses `en-IN`, and still leaves the readable result in the UI. A missing matching voice is not treated as a fatal error.

## Ledger and storage

`LedgerService` stores compatible `LedgerTransaction` records under `hisaab-didi-transactions` and salary values under `hisaab-didi-salaries`. Invalid records are ignored without rewriting the original stored value. Read/write failures are surfaced through `lastStorageError` and user-facing status messages.

## Calculation

For one household in the user’s local calendar month:

`estimated remainder = configured monthly salary − current-month advances − current-month payments`

All-time advances/payments and current-month advances/payments are shown separately. A missing salary is reported instead of treated as a meaningful salary-based result. No leave or absence deductions exist.

## Trust and accessibility

Delete requires a second explicit action. Confirmation is guarded against repeated saves while a write is in progress. Important panels have headings, `tabindex="-1"`, status/error roles, and targeted scrolling. Angular `afterNextRender` is used through the component injector so conditional panels exist before scrolling. Smooth scrolling changes to auto when reduced motion is requested.

## Household identity and merge safety

`HouseholdService` owns the local household registry. Each account has a stable ID, a display name, explicit aliases, an identity key, and a creation time. `LedgerTransaction.householdId` is optional for backward compatibility; new records carry it, while old rows remain readable through conservative English name resolution. Names are normalized for Unicode, whitespace, and case; cross-script names are not automatically merged.

The merge flow is separate from command parsing. The user selects a primary and secondary account, reviews their names and record counts, chooses a display name, and confirms. The ledger validates IDs, backs up the affected transaction, salary, and household registry strings, preserves transaction IDs and fields, reassigns the secondary ID, merges aliases, and restores the original strings if a write fails. The backup key is `hisaab-didi-merge-backup`.

## Static deployment

The Angular browser build is static and outputs to `dist/hisaab-didi`. `netlify.toml` configures Netlify with `npm run build`, the publish directory, and an SPA fallback. `vercel.json` configures the equivalent Vercel build and rewrite. No API key or backend is required. LocalStorage remains device/browser-profile-local after deployment.
