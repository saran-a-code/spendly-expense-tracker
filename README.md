# 💰 Spendly: Expense Tracker

A personal finance web app to track income and expenses, see where your money goes, and export your data. It shows full CRUD (create, read, update, delete), data visualisation and saving data in the browser.

**Live demo:** https://saran-a-code.github.io/spendly-expense-tracker/

## Features

- Add, **edit** and delete transactions, with **Undo** after deleting
- Summary cards: balance, total income, total expenses and savings rate
- Doughnut chart of spending by category, drawn with the Canvas API (no chart library)
- Filter by month, by type (income or expense) and by search text
- Transactions grouped by date ("Today", "Yesterday", ...)
- **Export to CSV**, which opens in Excel or Google Sheets
- Multi-currency display (USD, EUR, GBP, INR) using `Intl.NumberFormat`
- **Dark mode** that follows the system setting and is remembered
- All data saved in `localStorage`
- User input is escaped to prevent XSS
- "Load sample data" button to try the app quickly

## Built with

- HTML5, CSS3 (CSS variables for theming, Grid, responsive layout)
- Vanilla JavaScript (Canvas API, Intl API, Blob downloads, localStorage)

## How to run

Open `index.html` in any browser. Nothing needs to be installed.

## Ideas to extend

- Monthly budgets with alerts
- User accounts and cloud sync (Firebase or Supabase)
- Recurring transactions
