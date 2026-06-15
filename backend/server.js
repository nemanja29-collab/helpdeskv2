require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const { run, get, all } = require('./db');
const { startEmailPolling, sendReplyEmail } = require('./email');
const { generateReply, triageTicket, summarizeQueue } = require('./ai');

const app = express();
const PORT = process.env.PORT || 3001;

// Ensure data dir exists
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

app.use(cors());
app.use(express.json());

// ── Tickets ────────────────────────────────────────────────────────────────────

app.get('/api/tickets', async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    let sql = 'SELECT * FROM tickets WHERE 1=1';
    const params = [];
    if (status && status !== 'all') { sql += ' AND status = ?'; params.push(status); }
    if (priority) { sql += ' AND priority = ?'; params.push(priority); }
    if (search) { sql += ' AND (subject LIKE ? OR customer_email LIKE ? OR customer_name LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    sql += ' ORDER BY updated_at DESC';
    const tickets = await all(sql, params);
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/tickets/:id', async (req, res) => {
  try {
    const ticket = await get('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) return res.status(404).json({ error: 'Not found' });
    const messages = await all('SELECT * FROM messages WHERE ticket_id = ? ORDER BY created_at ASC', [req.params.id]);
    res.json({ ...ticket, messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tickets', async (req, res) => {
  try {
    const { subject, customer_name, customer_email, body } = req.body;
    if (!subject || !customer_email || !body) return res.status(400).json({ error: 'subject, customer_email, body required' });

    const num = Math.random().toString(36).substr(2, 5).toUpperCase();
    const ticketId = `TK-${num}`;

    await run(
      'INSERT INTO tickets (id, subject, customer_name, customer_email) VALUES (?, ?, ?, ?)',
      [ticketId, subject, customer_name || customer_email, customer_email]
    );
    await run(
      'INSERT INTO messages (id, ticket_id, role, sender_name, sender_email, body) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), ticketId, 'customer', customer_name || customer_email, customer_email, body]
    );

    // Auto-triage
    const triage = await triageTicket(ticketId);
    if (triage) {
      await run(
        'UPDATE tickets SET priority = ?, category = ? WHERE id = ?',
        [triage.priority, triage.category, ticketId]
      );
    }

    const ticket = await get('SELECT * FROM tickets WHERE id = ?', [ticketId]);
    res.status(201).json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/tickets/:id', async (req, res) => {
  try {
    const { status, priority, category } = req.body;
    const fields = [];
    const params = [];
    if (status) { fields.push('status = ?'); params.push(status); }
    if (priority) { fields.push('priority = ?'); params.push(priority); }
    if (category) { fields.push('category = ?'); params.push(category); }
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(req.params.id);
    await run(`UPDATE tickets SET ${fields.join(', ')} WHERE id = ?`, params);
    const ticket = await get('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages & Replies ─────────────────────────────────────────────────────────

app.post('/api/tickets/:id/reply', async (req, res) => {
  try {
    const { body, send_email = true } = req.body;
    if (!body) return res.status(400).json({ error: 'body required' });

    const ticket = await get('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) return res.status(404).json({ error: 'Not found' });

    const msgId = uuidv4();
    await run(
      'INSERT INTO messages (id, ticket_id, role, sender_name, sender_email, body) VALUES (?, ?, ?, ?, ?, ?)',
      [msgId, req.params.id, 'agent', 'Support Team', process.env.SMTP_USER || 'support@example.com', body]
    );
    await run(
      'UPDATE tickets SET updated_at = CURRENT_TIMESTAMP, status = ? WHERE id = ?',
      ['pending', req.params.id]
    );

    if (send_email && process.env.SMTP_HOST) {
      await sendReplyEmail(req.params.id, ticket.customer_email, ticket.customer_name, body);
    }

    const msg = await get('SELECT * FROM messages WHERE id = ?', [msgId]);
    res.status(201).json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── AI Endpoints ───────────────────────────────────────────────────────────────

app.get('/api/tickets/:id/ai-reply', async (req, res) => {
  try {
    const reply = await generateReply(req.params.id);
    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tickets/:id/triage', async (req, res) => {
  try {
    const result = await triageTicket(req.params.id);
    if (result) {
      await run(
        'UPDATE tickets SET priority = ?, category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [result.priority, result.category, req.params.id]
      );
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/queue-summary', async (req, res) => {
  try {
    const tickets = await all("SELECT * FROM tickets WHERE status != 'resolved' ORDER BY updated_at DESC LIMIT 20");
    const summary = await summarizeQueue(tickets);
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Stats ──────────────────────────────────────────────────────────────────────

app.get('/api/stats', async (req, res) => {
  try {
    const [open, urgent, resolved, pending] = await Promise.all([
      get("SELECT COUNT(*) as c FROM tickets WHERE status = 'open'"),
      get("SELECT COUNT(*) as c FROM tickets WHERE priority = 'urgent'"),
      get("SELECT COUNT(*) as c FROM tickets WHERE status = 'resolved'"),
      get("SELECT COUNT(*) as c FROM tickets WHERE status = 'pending'"),
    ]);
    res.json({ open: open.c, urgent: urgent.c, resolved: resolved.c, pending: pending.c });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Health ─────────────────────────────────────────────────────────────────────

app.get('/health', (_, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── Start ──────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[server] Listening on :${PORT}`);
  startEmailPolling((ticketId) => {
    console.log(`[server] New email ticket created: ${ticketId}`);
  });
});
