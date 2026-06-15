const Imap = require('imap');
const { simpleParser } = require('mailparser');
const nodemailer = require('nodemailer');
const { v4: uuidv4 } = require('uuid');
const { run, get, all } = require('./db');

const POLL_INTERVAL_MS = parseInt(process.env.EMAIL_POLL_INTERVAL_MS || '30000');

function createImapClient() {
  return new Imap({
    user: process.env.IMAP_USER,
    password: process.env.IMAP_PASS,
    host: process.env.IMAP_HOST,
    port: parseInt(process.env.IMAP_PORT || '993'),
    tls: process.env.IMAP_TLS !== 'false',
    tlsOptions: { rejectUnauthorized: false }
  });
}

function createSmtpTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function processIncomingEmail(parsed) {
  const from = parsed.from?.value?.[0];
  const customerEmail = from?.address;
  const customerName = from?.name || customerEmail;
  const subject = parsed.subject || '(No subject)';
  const body = parsed.text || parsed.html || '';

  if (!customerEmail) return;

  const ticketRef = subject.match(/\[TK-([A-Z0-9]+)\]/);
  let ticketId;

  if (ticketRef) {
    const existing = await get('SELECT id FROM tickets WHERE id = ?', [`TK-${ticketRef[1]}`]);
    if (existing) {
      ticketId = existing.id;
      await run(
        'UPDATE tickets SET updated_at = CURRENT_TIMESTAMP, status = ? WHERE id = ?',
        ['open', ticketId]
      );
    }
  }

  if (!ticketId) {
    const num = Math.random().toString(36).substr(2, 5).toUpperCase();
    ticketId = `TK-${num}`;
    await run(
      `INSERT INTO tickets (id, subject, customer_name, customer_email) VALUES (?, ?, ?, ?)`,
      [ticketId, subject, customerName, customerEmail]
    );
  }

  const msgId = uuidv4();
  await run(
    `INSERT INTO messages (id, ticket_id, role, sender_name, sender_email, body) VALUES (?, ?, 'customer', ?, ?, ?)`,
    [msgId, ticketId, customerName, customerEmail, body.trim()]
  );

  await run(
    `INSERT INTO email_log (id, ticket_id, direction, from_addr, subject) VALUES (?, ?, 'inbound', ?, ?)`,
    [uuidv4(), ticketId, customerEmail, subject]
  );

  console.log(`[email] New message on ticket ${ticketId} from ${customerEmail}`);
  return ticketId;
}

function pollInbox(onNewTicket) {
  const imap = createImapClient();

  imap.once('ready', () => {
    imap.openBox('INBOX', false, (err, box) => {
      if (err) { imap.end(); return; }

      imap.search(['UNSEEN'], (err, results) => {
        if (err || !results || results.length === 0) { imap.end(); return; }

        const f = imap.fetch(results, { bodies: '' });
        const promises = [];

        f.on('message', (msg) => {
          promises.push(new Promise((resolve) => {
            let raw = '';
            msg.on('body', (stream) => {
              stream.on('data', (chunk) => { raw += chunk.toString(); });
              stream.once('end', () => resolve(raw));
            });
            msg.once('attributes', (attrs) => {
              imap.addFlags(attrs.uid, ['\\Seen'], () => {});
            });
          }));
        });

        f.once('end', async () => {
          for (const rawPromise of promises) {
            const raw = await rawPromise;
            const parsed = await simpleParser(raw);
            const ticketId = await processIncomingEmail(parsed);
            if (ticketId && onNewTicket) onNewTicket(ticketId);
          }
          imap.end();
        });
      });
    });
  });

  imap.once('error', (err) => {
    console.error('[imap] Connection error:', err.message);
  });

  imap.connect();
}

async function sendReplyEmail(ticketId, toEmail, toName, replyBody) {
  const ticket = await get('SELECT * FROM tickets WHERE id = ?', [ticketId]);
  if (!ticket) throw new Error('Ticket not found');

  const transport = createSmtpTransport();
  const subject = `Re: ${ticket.subject} [${ticketId}]`;

  await transport.sendMail({
    from: `"${process.env.SUPPORT_NAME || 'Support Team'}" <${process.env.SMTP_USER}>`,
    to: `"${toName}" <${toEmail}>`,
    subject,
    text: `${replyBody}\n\n---\nTicket ID: ${ticketId}\nReply to this email to continue the conversation.`
  });

  await run(
    `INSERT INTO email_log (id, ticket_id, direction, to_addr, subject) VALUES (?, ?, 'outbound', ?, ?)`,
    [uuidv4(), ticketId, toEmail, subject]
  );

  console.log(`[email] Reply sent for ${ticketId} to ${toEmail}`);
}

function startEmailPolling(onNewTicket) {
  const host = (process.env.IMAP_HOST || '').trim();
  const user = (process.env.IMAP_USER || '').trim();
  const pass = (process.env.IMAP_PASS || '').trim();

  console.log(`[email] IMAP config -> host="${host}" user="${user}" pass="${pass ? '***' : '(empty)'}"`);

  if (!host || !user || !pass) {
    const missing = [!host && 'IMAP_HOST', !user && 'IMAP_USER', !pass && 'IMAP_PASS'].filter(Boolean).join(', ');
    console.warn(`[email] IMAP not configured - missing: ${missing}`);
    return;
  }

  console.log(`[email] Polling inbox every ${POLL_INTERVAL_MS / 1000}s...`);
  pollInbox(onNewTicket);
  setInterval(() => pollInbox(onNewTicket), POLL_INTERVAL_MS);
}

module.exports = { startEmailPolling, sendReplyEmail };
