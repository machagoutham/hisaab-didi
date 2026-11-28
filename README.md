# Hisaab Didi

**Your work. Your money. Just talk.**

Hisaab Didi is a voice-first local financial ledger for domestic workers and other workers who manage income across multiple households. A user can speak or type a supported command, review the interpreted transaction, correct it, and explicitly confirm before it is saved.

## Implemented features

- English-only interface and command parser.
- Browser Web Speech recognition and speech synthesis using `en-IN`.
- Typed-command fallback whenever speech is unavailable.
- Household context for limited English follow-ups.
- Confirmation-first transaction recording, correction, cancellation, and deletion confirmation.
- Local transaction history with household search and advance/payment filters.
- All-time totals and separate current-calendar-month summaries.
- Salary-based estimated remainder explanation.
- Device-local profile editing and soft household removal that preserves financial history.
- Month navigation for the current month and all months represented by stored transactions.
- UTF-8 CSV export of the stored transaction ledger.
- Accessible status, error, review, and deletion panels with targeted scrolling.
- No backend, account, API key, paid service, analytics, or external data transfer.

## Supported commands

Parsing is intentionally limited and English-only; follow-ups are narrower than general conversation.

English examples:

- `Reddy sir gave me ₹1,000 advance.`
- `Reddy sir paid me ₹2,000.`
- `How much is pending from Reddy sir?`
- `He gave me another ₹500.` when exactly one current household is selected.
- `Show my recent transactions.`
- `How much have I received this month?`
- `Show the calculation.` when a household is selected.

These are documented patterns, not universal language understanding. Unsupported, ambiguous, missing-household, and invalid-amount commands fail without changing the ledger.

## Calculation rule

For a selected household and the user’s local calendar month:

`estimated remainder = configured monthly salary − current-month advances − current-month payments`

The UI and explanation keep configured salary, advances, payments, and the estimated remainder separate. A negative remainder is reported as an overage to verify; leave, absence, and salary-deduction rules are not implemented.

## Monthly history

Monthly summaries use an explicit India-time (`Asia/Kolkata`) `YYYY-MM` key and only transactions in the selected month. The configured salary applies to each month. When salary is saved, a month snapshot is also kept in `hisaab-didi-salary-history`; changing the month never rewrites transactions. Older records from the pre-history schema use the current configured salary because no historical salary snapshot exists for them.

The profile is device-local because this repository has no authentication or backend. Removing a household archives its profile association; it does not delete transactions, salaries, or balances.

## Architecture and data flow

1. `App` presents the voice-first UI and typed fallback.
2. `command-interpreter.ts` converts only supported English patterns into typed intents.
3. Financial write intents populate a pending review; only explicit confirmation calls `LedgerService.addTransaction`.
4. `LedgerService` validates compatible localStorage records, sorts the ledger newest first, and calculates household summaries.
5. Household context is stored as a small validated preference; financial records are unchanged by UI copy.
6. Speech recognition and synthesis use `en-IN`.

## Technology

- Angular `^22.2.0` / Angular CLI `^22.2.5`
- TypeScript `~6.0.2`
- Vitest `^5.0.0` through Angular’s unit-test builder
- Browser Web Speech API where supported
- Browser `localStorage`

## Prerequisites and setup

Install a Node.js/npm version supported by the Angular CLI, then from the repository root:

```bash
npm install
npm start
```

Open `http://localhost:4200/`. No private key or backend is required.
Docker Engine with the Compose plugin is only required for the container workflow below.

## Verification commands

```bash
npm test -- --watch=false
npm run build
```

There is no configured end-to-end test runner in this repository. The unit suite covers the English parser, ledger calculations, storage safety, confirmation flows, CSV escaping, and scroll-trigger behavior.

## Docker Compose

The production container builds the Angular app with the project npm build command, then serves only the generated static files with Nginx. Nginx falls back to `index.html` for client-side routes and exposes a health endpoint used by the Compose health check. The development server is not included in the runtime image.

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose config
docker compose up --build -d
docker compose ps
```

Open `http://localhost:8080/`. To stop the service, run:

```powershell
docker compose down
```

The host port defaults to `8080`. Change `APP_PORT` in the local `.env` file to use another host port. Compose publishes that port to Nginx's container port 80. The container has no database, backend, or persistent volume; financial data remains in the browser's localStorage, so bringing the container down does not clear it.

## Environment configuration and secrets

The Angular application currently needs no environment variables, API keys, or backend secrets. `.env.example` contains only the Compose host-port setting; `.env` and other local environment files are ignored by Git and excluded from the Docker build context. These values configure Docker Compose only and are not injected into browser JavaScript. Do not place secrets in Angular environment files.

## Microphone and deployment limitations

Voice capture depends on browser speech-recognition support and a user-granted microphone permission; support varies by browser and device. Deployed websites generally need HTTPS (or another browser-supported secure context) for microphone access. Docker serves ordinary HTTP by default and does not provide HTTPS; terminate TLS at an HTTPS-capable reverse proxy or hosting platform when deploying publicly.

Wispr Flow remains an external dictation tool. This application has no verified direct Wispr Flow integration. Docker only serves the same static application and does not improve speech-recognition latency.

## Privacy and browser limitations

Transactions, salaries, and selected household stay in this browser’s localStorage. Records are not sent to Hisaab Didi servers because there is no server integration. Browser speech recognition may require internet access, permission, and browser-specific support. If speech recognition or a matching synthesis voice is unavailable, the typed fallback and readable text results remain available.

## Manual checklist

1. Start the app and confirm the English interface and `en-IN` speech locale on a fresh storage state.
3. Type or speak a supported transaction, review it, correct it, then confirm or cancel.
4. Select a household and try an English follow-up and a balance/calculation question.
5. Set a salary, switch between available months, and verify each month uses only that month's records.
6. Edit the profile, open a household ledger, and remove a household; verify its records remain.
7. Search/filter history, export CSV, and test delete confirmation/cancellation.
7. Test the app with speech permission denied and with reduced motion enabled.

See [ARCHITECTURE.md](./ARCHITECTURE.md), [DEMO-SCRIPT.md](./DEMO-SCRIPT.md), and [PITCH-DECK.md](./PITCH-DECK.md) for submission materials.

## Household identity and aliases

New records use a stable household ID stored in `hisaab-didi-households`. The displayed name remains separate from that ID, so changing the preferred display name does not create a second account. Legacy transactions without an ID remain readable and are matched through the household registry.

Household matching is English-only: names are trimmed, normalized for Unicode, collapsed for repeated whitespace, and compared case-insensitively. Similar-looking names are not merged automatically. If more than one account matches, the app leaves the choice to the user.

To merge existing duplicates, choose the primary and secondary accounts in the Household identity section, choose the preferred display name, select **Review merge**, and then explicitly confirm. The app validates transaction IDs, preserves valid transaction IDs and fields, reassigns the secondary household ID, combines aliases, and writes a backup at `hisaab-didi-merge-backup` before changing the records. If a write fails, the original storage values are restored. Keep that backup until the merged history has been checked.

## Static deployment

This is a client-side Angular application. It has no Node server, server-side rendering, backend API, external AI service, or required API key. Browser speech services may themselves require browser permission or network access, but deployment does not require credentials.

The verified production command and output directory are:

```bash
npm run build
# publish dist/hisaab-didi
```

Netlify is the simplest option. Import the repository, set **Build command** to `npm run build`, set **Publish directory** to `dist/hisaab-didi`, and deploy. The checked-in `netlify.toml` contains those settings and an SPA fallback to `index.html`.

Vercel is also supported. Import the repository, use the Angular/other static framework option if prompted, set the build command to `npm run build`, and set the output directory to `dist/hisaab-didi`. The checked-in `vercel.json` provides the SPA rewrite for direct navigation and refreshes.

Deploying this app does not synchronize localStorage. Records stay in the browser profile and device where they were entered; clearing browser data can remove them. There is no cloud backup, authentication, or shared multi-user ledger. A future cloud sync feature would require a separately designed backend and security model.

## Submission limitations

- Speech recognition and installed synthesis voices vary by browser and device; typed commands remain available.
- The parser supports documented English patterns only, not arbitrary conversation or code-switching.
- Household aliases are intentionally conservative and ambiguous matches require user selection.
- No deployment, public repository, PDF, or demo video is created by local build commands. Those require the owner's hosting/GitHub accounts and explicit upload action.
