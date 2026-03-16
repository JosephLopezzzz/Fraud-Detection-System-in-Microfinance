# 🏦 Smart Microfinance Management & Fraud Detection System

Full-stack fintech dashboard for Philippine MFIs — **fully integrated**, single terminal, single port.

> **Thesis Capstone Project** · React + TypeScript + Express + Supabase

---

## 🚀 Quick Start (3 steps)

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment
```bash
cp .env.example .env
# Open .env and fill in your Supabase keys
```

### 3. Run
```bash
npm run dev
```

- **Dashboard UI** → http://localhost:5173  
- **API** → http://localhost:3001/api

---

## 📁 Project Structure

```
microfinance-fraud-system/
├── src/
│   ├── client/               # React frontend
│   │   ├── index.html
│   │   ├── main.tsx          # React entry point
│   │   └── src/
│   │       └── App.tsx       # Full dashboard (8 pages)
│   └── server/
│       └── index.ts          # Express API + fraud engine
├── schema.sql                # Run this in Supabase SQL Editor
├── package.json              # Single package.json for everything
├── vite.config.ts            # Vite (React bundler)
├── tsconfig.json             # TypeScript for frontend
├── tsconfig.server.json      # TypeScript for backend
├── .env.example              # Copy to .env
└── microfinance.code-workspace
```

---

## ⚙️ How it works

In **development** (`npm run dev`):
- Vite runs the React frontend on port **5173**
- Express runs the API on port **3001**
- Vite proxies `/api/*` requests to Express automatically
- Both start with a **single command** via `concurrently`

In **production** (`npm run build && npm start`):
- React builds into `dist/public/`
- Express serves the built React files
- Everything runs on **one port (3001)**

---

## 🛡️ Fraud Detection Rules

| Rule | Trigger | Risk Score | Auto-Action |
|------|---------|-----------|-------------|
| `DUPLICATE_TRANSACTION` | Same amount within 60s | 80 | Auto-freeze |
| `RAPID_TRANSACTIONS` | 5+ txns in 10 min | 60 | Alert |
| `LARGE_TRANSACTION` | > 3× monthly average | 50 | Alert |
| `OFF_HOURS_ACTIVITY` | 10PM–5AM | 30 | Log |
| `RAPID_LOAN_DISBURSEMENT` | Created+disbursed < 1hr, same officer | 70 | Alert |

---

## 🗄️ Database Setup (Supabase)

1. Go to [supabase.com](https://supabase.com) → New Project
2. Open **SQL Editor** → paste contents of `schema.sql` → Run
3. Go to **Settings → API** → copy your keys into `.env`

---

## 🔑 Environment Variables

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
JWT_SECRET=any-long-random-string
JWT_REFRESH_SECRET=another-long-random-string
PORT=3001
NODE_ENV=development
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|---------|-------------|
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET | `/api/clients` | List clients |
| POST | `/api/clients` | Register client |
| POST | `/api/loans` | Create loan |
| PUT | `/api/loans/:id/status` | Update loan status |
| POST | `/api/repayments` | Record payment |
| POST | `/api/transactions` | Record transaction |
| GET | `/api/fraud/alerts` | Get fraud alerts |
| PUT | `/api/fraud/alerts/:id/resolve` | Resolve alert |
| GET | `/api/reports/portfolio` | Portfolio summary |

---

## 🎨 Night Sky Theme

| Token | Hex |
|-------|-----|
| Background | `#0B1120` |
| Cards | `#111827` |
| Primary | `#3B82F6` |
| Secondary | `#8B5CF6` |
| Success | `#10B981` |
| Warning | `#F59E0B` |
| Danger | `#EF4444` |

---

MIT License · Thesis Capstone Project
