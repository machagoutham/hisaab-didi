# HisaabDidi 💚

### Your work. Your money. Just talk.

**HisaabDidi** is a voice-first household ledger that makes tracking advances, salary payments, and balances simple. Record transactions using natural language or text, manage household accounts, and review your financial history in one place.

🌐 **Live Demo:** [https://hisaab-did.netlify.app/](https://hisaab-did.netlify.app/)

---

## 📸 Screenshots

<img width="955" height="502" alt="Screenshot 2026-11-29 182631" src="https://github.com/user-attachments/assets/ce47d1bb-0307-4171-8abc-e9ba719e1a0e" />


<img width="959" height="497" alt="Screenshot 2026-11-29 182656" src="https://github.com/user-attachments/assets/acc5c4a0-49f5-4efe-a149-fade3b6b59da" />

---

## 🎯 The Problem

Tracking household advances, payments, and salary deductions manually can become confusing.

- Transaction details may be forgotten or recorded late.
- Repeated advances can make balances difficult to calculate.
- Different spellings or scripts of a household member's name can create duplicate records.
- Reviewing previous transactions and monthly totals can take time.
- Traditional ledger interfaces can be difficult for people who prefer speaking over typing.

## 💡 The Solution

HisaabDidi provides a simple way to maintain household financial records through voice or text.

Users can describe a transaction naturally, review the recognized words, and submit the command for processing. They can also manage household accounts, configure monthly salaries, and review transaction history and estimated balances.

The goal is to make everyday bookkeeping more accessible, understandable, and convenient.

## ✨ Key Features

### 🎙️ Voice-First Transaction Entry
- Record transactions by speaking naturally.
- Display recognized speech in the transaction interface.
- Use text entry when voice recognition is unavailable or inconvenient.
- Process supported natural-language commands for recording financial transactions.

### 💰 Household Ledger
- Track advances received and salary payments.
- Maintain transaction history for household accounts.
- Review recorded amounts and transaction dates.
- View estimated balances based on configured salary and recorded transactions.

### 🏠 Household Management
- Create and manage household accounts.
- Select a current household for follow-up commands.
- Review household identity matches.
- Review and merge duplicate household records when appropriate.

### 📊 Salary and Monthly Summary
- Configure monthly salary amounts.
- Review monthly advances and payments.
- View estimated remaining balances.
- Filter transaction records and review historical activity.

### 🔎 Transaction History
- Search and filter recorded transactions.
- Review individual transaction amounts and dates.
- Export transaction records where supported by the application.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Angular | Frontend application |
| TypeScript | Application logic |
| HTML and CSS | User interface and styling |
| Browser Web Speech API | Voice recognition in supported browsers |
| Browser Local Storage | Local persistence of ledger data |
| Netlify | Application deployment |

## ⚙️ How It Works

1. **Open HisaabDidi:** Visit the live application.
2. **Choose voice or text:** Speak a transaction or type it into the input field.
3. **Review the recognized text:** Check the command before processing it.
4. **Process the transaction:** Submit the command for interpretation and handling.
5. **Review your records:** Open the household ledger, salary settings, or transaction history to check the recorded information.

## 🚀 Run Locally

### Prerequisites

- [Node.js](https://nodejs.org/)
- npm, included with Node.js
- A modern browser; microphone access requires permission for voice input

### Installation

Clone the repository:

```bash
git clone https://github.com/machagoutham/hisaab-didi.git
```

Navigate to the project directory:

```bash
cd hisaab-didi
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm start
```

If the project does not define an `npm start` script, use the Angular CLI command instead:

```bash
npx ng serve
```

Open the local URL displayed in your terminal, commonly `http://localhost:4200/`.

### Build

```bash
npm run build
```

### Tests

```bash
npm test
```

*Note: Build and test commands depend on the scripts configured in `package.json`. If a command is unavailable, check the project's scripts and use the corresponding Angular CLI command.*

---

## 🌐 Deployment

HisaabDidi is deployed on Netlify.

**Live application:** [https://hisaab-did.netlify.app/](https://hisaab-did.netlify.app/)

The frontend can be deployed to a static hosting platform that supports Angular applications.

---

## ⚠️ Current Limitations

- **Local data storage:** Ledger data is stored in the browser's local storage. It is not automatically synchronized across different browsers or devices.
- **Voice recognition:** Recognition speed and accuracy depend on browser support, microphone permissions, language settings, and the browser's speech recognition service.
- **Browser compatibility:** Voice input may not work in every browser or environment. Text entry provides an alternative.
- **Financial accuracy:** Users should review recognized transaction details and balances before relying on them for financial decisions.

## 🔮 Future Improvements

Potential improvements include:

- Cloud backup and secure multi-device synchronization.
- Improved Telugu and English speech recognition.
- More responsive live transcription and clearer voice error messages.
- Better name matching across languages and scripts.
- Optional downloadable reports and additional monthly analytics.
- Progressive Web App support for improved mobile usability.

*These are potential future enhancements, not claims about currently implemented functionality.*

---

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and test them.
4. Submit a pull request describing your changes.

---

<p align="center">
  <strong>HisaabDidi — Your work. Your money. Just talk. 💚</strong>
</p>
