# Three-minute demo script

Use demonstration records clearly labelled as demo data. Do not imply these are real user records.

## 0:00–0:20 — The problem

“Workers managing several homes often remember advances and payments in scattered conversations. A missed entry can make it hard to know what is still pending.”

## 0:20–0:35 — Hisaab Didi

Show the Hisaab Didi landing screen and tagline: “Your work. Your money. Just talk.” Point out that it is local, confirmation-first, and has a typed fallback.

## 0:35–1:15 — Record and confirm

Type or speak: `Reddy sir gave me ₹1,000 advance.` Show the review panel. Emphasize: “This transaction has not been saved yet.” Confirm it and show the new history row and success message.

## 1:15–1:45 — Household context and follow-up

Select Reddy sir as the current household. Type: `He gave me another ₹500.` Show that the context resolves the household but still requires confirmation. Then ask: `How much is pending from Reddy sir?` and show the read-only result.

## 1:45–2:15 — Correction and safe failure

Create a second demo transaction, choose Edit details, change the amount or type, and show that the ledger does not change while editing. Cancel it. Demonstrate an invalid amount or missing household and show the actionable error without a new record.

## 2:15–2:40 — Explain the calculation

Configure a demo monthly salary. Select the household and say `Show the calculation.` Explain that the screen separates configured salary, current-month advances, current-month payments, and the estimated remainder using the documented formula.

## 2:40–3:00 — Value and impact

Close with: “Hisaab Didi turns a spoken memory into a reviewable, private record.” The interface is intentionally English-only in this release, with a typed fallback when speech is unavailable.
