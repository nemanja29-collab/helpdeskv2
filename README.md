# Helpdesk — AI-powered customer support

A self-hosted customer support ticketing system where customers submit tickets via email. Built with Node.js, React, SQLite, and Claude AI.

## Architecture

```
Customer email
      │
      ▼
  IMAP inbox  ──poll every 30s──▶  Backend (Node.js + Express)
                                         │
                              ┌──────────┼──────────┐
                              ▼          ▼          ▼
                           SQLite     Claude     SMTP
                           (tickets)  (AI reply) (send reply)
                              │
                              ▼
                       Frontend (React)
                    served at localhost:3000
```

## Quick start

**1. Clone and configure**
```bash
cp .env.example .env
# Edit .env with your API keys and email credentials
```

**2. Start**
```bash
docker compose up --build
```

App is at **http://localhost:3000**

## Email setup (Gmail)

1. Enable 2-factor authentication on your Google account
2. Go to https://myaccount.google.com/apppasswords
3. Generate an App Password for "Mail"
4. Use that password as both `IMAP_PASS` and `SMTP_PASS`
5. Enable IMAP in Gmail Settings → Forwarding and POP/IMAP

## How tickets work

| Action | What happens |
|--------|-------------|
| Customer emails your inbox | IMAP polling picks it up → new ticket created |
| Customer replies to a ticket email | Subject `[TK-XXXXX]` is matched → message appended |
| Agent clicks "Send reply" | Reply stored + sent via SMTP to customer |
| New ticket arrives | Claude auto-triages priority + category |
| Agent clicks AI draft | Claude generates a contextual reply suggestion |

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tickets` | List tickets (filter: status, search) |
| POST | `/api/tickets` | Create ticket manually |
| GET | `/api/tickets/:id` | Ticket + messages |
| PATCH | `/api/tickets/:id` | Update status/priority |
| POST | `/api/tickets/:id/reply` | Send agent reply |
| GET | `/api/tickets/:id/ai-reply` | Generate AI reply |
| POST | `/api/tickets/:id/triage` | Re-run AI triage |
| GET | `/api/ai/queue-summary` | AI summary of open queue |
| GET | `/api/stats` | Ticket counts |

## Environment variables

See `.env.example` for the full list and Gmail/Outlook examples.

## Data

Tickets and messages are stored in SQLite at a Docker volume (`helpdesk-data`). To back up:
```bash
docker compose cp backend:/app/data/helpdesk.db ./backup.db
```
