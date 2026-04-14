# BizFlow — Business Finance Manager

BizFlow helps small and medium businesses in Uzbekistan track income and expenses via a Telegram bot with voice support, with a real-time web dashboard for financial oversight.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        USERS                                │
│   Business owner (Telegram)    Finance team (Browser)       │
└────────────┬───────────────────────────┬────────────────────┘
             │ voice/text messages       │ HTTP
             ▼                           ▼
┌────────────────────┐       ┌───────────────────────┐
│  Telegram Bot      │       │  Next.js 14 Frontend  │
│  Grammy framework  │       │  shadcn/ui + Tailwind  │
│  - Voice → Groq    │       │  - NextAuth v5         │
│  - Text → Claude   │       │  - React Query         │
│  - Multilingual    │       │  - Recharts            │
└────────┬───────────┘       └───────────┬───────────┘
         │ Prisma ORM                    │ REST API
         ▼                               ▼
┌─────────────────────────────────────────────────────────────┐
│              Fastify Backend (Node.js + TypeScript)          │
│  /api/v1/transactions  /api/v1/analytics  /api/v1/stream    │
│  /api/v1/categories    /api/v1/budget-limits  /api/v1/auth  │
└──────────────────────────────┬──────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              │        PostgreSQL 16             │
              │  Company · User · TelegramUser   │
              │  Transaction · Category          │
              │  BudgetLimit · BotSession        │
              └──────────────────────────────────┘

Voice Pipeline:
  OGG voice → Telegram API → Groq Whisper (STT) → Claude Sonnet (intent) → DB → SSE → Dashboard
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js 20, TypeScript, Fastify 4 |
| Database | PostgreSQL 16, Prisma ORM |
| Telegram Bot | Grammy v1 |
| Voice STT | Groq Whisper (whisper-large-v3) |
| AI / NLP | Anthropic Claude (claude-sonnet-4-6) |
| Frontend | Next.js 14 App Router, TypeScript |
| UI | shadcn/ui, Tailwind CSS |
| Charts | Recharts |
| Auth | NextAuth v5 + Google OAuth |
| Real-time | Server-Sent Events (SSE) |
| Deployment | Railway (backend + DB), Vercel (frontend) |

---

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- A Google Cloud project with OAuth credentials
- Telegram bot token (from @BotFather)
- Groq API key (free at console.groq.com)
- Anthropic API key (console.anthropic.com)

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Where to get |
|----------|-------------|--------------|
| `DATABASE_URL` | PostgreSQL connection string | Docker or Railway |
| `TELEGRAM_BOT_TOKEN` | Bot token from @BotFather | t.me/BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Random secret for webhook auth | Generate yourself |
| `BOT_WEBHOOK_URL` | Public URL for Telegram webhook | Railway deployment URL |
| `ANTHROPIC_API_KEY` | Claude API key | console.anthropic.com |
| `GROQ_API_KEY` | Groq API key (free tier) | console.groq.com |
| `JWT_SECRET` | 256-bit random secret | `openssl rand -hex 32` |
| `FRONTEND_URL` | Frontend URL for CORS | http://localhost:3000 |
| `PORT` | Server port | 4000 |

### Frontend (`frontend/.env.local`)

| Variable | Description | Where to get |
|----------|-------------|--------------|
| `NEXTAUTH_SECRET` | NextAuth random secret | `openssl rand -hex 32` |
| `NEXTAUTH_URL` | Deployed frontend URL | http://localhost:3000 |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret | Google Cloud Console |
| `NEXT_PUBLIC_API_URL` | Backend base URL | http://localhost:4000 |
| `NEXT_PUBLIC_APP_URL` | Frontend base URL | http://localhost:3000 |

---

## Local Setup

### 1. Clone and install

```bash
git clone <repo-url> && cd BFM

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
# Edit both files with your API keys
```

### 3. Start database and backend with Docker

```bash
docker-compose up -d postgres
```

### 4. Run database migrations

```bash
cd backend
DATABASE_URL=postgresql://bizflow:bizflow@localhost:5432/bizflow npx prisma migrate dev --name init
npx prisma generate
```

### 5. Start backend server

```bash
cd backend
npm run dev          # Fastify server on :4000
npm run dev:bot      # Telegram bot (long polling mode, in a separate terminal)
```

### 6. Start frontend

```bash
cd frontend
npm run dev          # Next.js on :3000
```

Open [http://localhost:3000](http://localhost:3000) — sign in with Google to begin onboarding.

---

## Connecting Telegram Bot to Dashboard

1. Go to **Settings** page in the dashboard
2. Copy the **Invite Code** shown in the Telegram Bot section
3. Open your Telegram bot and send `/start`
4. Paste the invite code when prompted
5. You're connected — send voice or text messages to log transactions

**Test voice pipeline:**
```
🎙️ "50 ming so'm tushum, sotuv" → Groq transcribes → Claude parses → saved → appears on dashboard
```

---

## Database Migrations

```bash
cd backend

# Create new migration
npx prisma migrate dev --name <migration_name>

# Apply migrations in production
npx prisma migrate deploy

# Open Prisma Studio
npm run db:studio
```

---

## Deployment Guide

### Railway (Backend + Database)

1. Create a Railway project
2. Add a **PostgreSQL** service — Railway provides `DATABASE_URL` automatically
3. Add a **Web Service** pointing to `./backend`
   - Build command: `npm install && npx prisma generate && npx prisma migrate deploy && npm run build`
   - Start command: `node dist/server.js`
   - Add all backend environment variables
4. Add a second service for the bot:
   - Start command: `node dist/bot/index.js`
   - Set `BOT_WEBHOOK_URL` to `https://<your-backend>.railway.app/api/v1/bot/webhook`

### Vercel (Frontend)

1. Connect your GitHub repo to Vercel
2. Set root directory to `frontend`
3. Add all frontend environment variables
4. Set `NEXT_PUBLIC_API_URL` to your Railway backend URL
5. Update Google OAuth authorized origins and redirect URIs

---

## Bot Commands Reference

| Command | Description |
|---------|-------------|
| `/start` | Onboard and link to company via invite code |
| `/report` | Current month summary (income, expense, net) |
| `/week` | This week's summary |
| `/today` | Today's transactions |
| `/undo` | Delete the last transaction logged from bot |
| `/categories` | List all income and expense categories |
| `/addcategory [name] [income\|expense]` | Create a new category |
| `/language [uz\|ru\|en]` | Change bot response language |
| `/help` | Full command reference |

**Natural language logging:**
```
"50 ming so'm tushum"           → Income 50,000 UZS (Uzbek)
"Логистика 200 000 расход"      → Expense 200,000 UZS (Russian)
"Sales 500,000 income"          → Income 500,000 UZS (English)
"Bu hafta qancha topdik?"       → Answers with weekly income summary
```

---

## Design Decisions

**Currency storage:** All amounts stored as `BIGINT` in tiyin (1/100 of UZS) to avoid floating-point errors. Display layer divides by 100.

**Language handling:** Each `TelegramUser` stores a language preference (`uz | ru | en`). Claude is instructed to respond in that language. Dashboard is English-only (B2B standard).

**Default categories:** Created automatically per company on signup — income (5) and expense (8) categories mapped to Uzbek/Russian/English names.

**Budget alerts:** Checked on every EXPENSE insert. Alerts sent at 80% and 100% thresholds via Telegram to all admin users of the company.

**SSE real-time sync:** One SSE channel per `companyId`. Bot transactions appear on dashboard within ~1 second via React Query cache invalidation.

---

## Known Limitations / TODO

- [ ] Webhook mode requires a public HTTPS URL — use ngrok for local development
- [ ] No OTP/email invite flow — team members sign in via Google and are linked to a company by invite code from the Telegram bot
- [ ] Budget alert deduplication (currently sends on every insert above threshold — production should track last-sent threshold)
- [ ] No subcategory support yet
- [ ] Mobile PWA manifest not added
- [ ] CSV import not implemented (export only)
- [ ] No soft-delete for audit trail (hard delete only)

---

## Product Brief

**Who is this for:** Finance teams and business owners of small/medium Uzbek businesses currently managing cash flow through WhatsApp voice notes and Excel.

**What problem it solves:** Eliminates the gap between "when the transaction happened" (in the field, via Telegram) and "when someone records it" (days later in a spreadsheet). Voice logging takes 5 seconds.

**What v2 looks like:** Multi-currency support with live UZS/USD rates, OCR receipt scanning via Telegram photo messages, accountant role with read-only API access, and automated monthly PDF reports sent to company email.
# bfm
