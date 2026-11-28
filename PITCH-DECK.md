# Hisaab Didi pitch deck outline

## 1. Problem and users

Domestic workers and other workers managing several households may need a simple way to remember advances and payments without navigating accounting forms.

## 2. Solution

Hisaab Didi is a voice-first local ledger: speak or type a supported command, review the interpretation, then confirm before saving.

## 3. Why voice-first

Speaking can be faster and more accessible than typing a complete ledger entry. The typed fallback keeps the product usable when a microphone or browser speech service is unavailable.

## 4. Core workflow

Speak/type → deterministic intent parsing → household context → validation → review/correction → explicit confirmation → local ledger → readable/spoken result.

## 5. Differentiation and trust safeguards

- No automatic save after recognition.
- Clear unsaved review panel.
- Correction and cancellation before write.
- Read-only balance/history questions.
- Delete confirmation.
- Local-only storage and no API key requirement.
- Narrow supported patterns instead of pretending to understand arbitrary speech.

## 6. Architecture and technology

Angular standalone components, TypeScript, Vitest, browser Web Speech APIs, English copy, and localStorage. See [ARCHITECTURE.md](./ARCHITECTURE.md).

## 7. Dependencies, costs, and risks

The project has no paid runtime service, backend, authentication, or external AI dependency. Speech recognition availability, locale coverage, permission, pronunciation, and browser connectivity remain device-dependent risks.

## 8. Limitations

English parsing is limited to documented sentence patterns. There is no universal natural-language understanding, leave deduction, work-record model, cloud sync, multi-device account, or end-to-end browser test suite.

## 9. Launch plan and next steps

- Perform manual browser checks on target mobile browsers.
- Collect consent-based usability evidence with real users.
- Expand command patterns only with tests and safe clarification behavior.
- Consider optional work records and sync only after a clear privacy and schema design.

## 10. Evidence

The current repository test suite and production build are the verified evidence. User adoption, market size, and impact statistics are unverified and should not be presented as facts.
