const Anthropic = require('@anthropic-ai/sdk');
const { all, get } = require('./db');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function getTicketContext(ticketId) {
  const ticket = await get('SELECT * FROM tickets WHERE id = ?', [ticketId]);
  const messages = await all(
    'SELECT * FROM messages WHERE ticket_id = ? ORDER BY created_at ASC',
    [ticketId]
  );
  return { ticket, messages };
}

async function generateReply(ticketId) {
  const { ticket, messages } = await getTicketContext(ticketId);
  if (!ticket) throw new Error('Ticket not found');

  const conversation = messages.map(m => ({
    role: m.role === 'customer' ? 'user' : 'assistant',
    content: `[${m.sender_name}]: ${m.body}`
  }));

  const system = `You are a helpful customer support agent for a software company. 
Your job is to reply to customer support tickets professionally, empathetically, and concisely.

Ticket info:
- ID: ${ticket.id}
- Subject: ${ticket.subject}
- Customer: ${ticket.customer_name} <${ticket.customer_email}>
- Status: ${ticket.status}
- Priority: ${ticket.priority}
- Category: ${ticket.category}

Guidelines:
- Be warm but professional
- Address the customer by first name
- Be specific and actionable
- Keep replies under 200 words
- Do NOT use phrases like "I hope this email finds you well"
- End with a clear next step or offer to help further`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 500,
    system,
    messages: conversation.length > 0 ? conversation : [
      { role: 'user', content: `New ticket: ${ticket.subject}` }
    ]
  });

  return response.content[0].text;
}

async function triageTicket(ticketId) {
  const { ticket, messages } = await getTicketContext(ticketId);
  if (!ticket || messages.length === 0) return null;

  const firstMessage = messages[0].body;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 150,
    messages: [{
      role: 'user',
      content: `Analyze this support ticket and respond ONLY with JSON (no markdown):
Subject: ${ticket.subject}
Message: ${firstMessage}

Return: {"priority": "urgent|high|normal|low", "category": "billing|technical|feature-request|account|general", "summary": "one sentence"}`
    }]
  });

  try {
    const text = response.content[0].text.replace(/```json|```/g, '').trim();
    return JSON.parse(text);
  } catch {
    return { priority: 'normal', category: 'general', summary: ticket.subject };
  }
}

async function summarizeQueue(tickets) {
  if (!tickets || tickets.length === 0) return 'No open tickets.';

  const list = tickets.map(t =>
    `[${t.id}] ${t.subject} — ${t.customer_email} (${t.status}, ${t.priority})`
  ).join('\n');

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 300,
    messages: [{
      role: 'user',
      content: `Summarize this support ticket queue in 3-4 sentences. Highlight urgent issues and any patterns:\n\n${list}`
    }]
  });

  return response.content[0].text;
}

module.exports = { generateReply, triageTicket, summarizeQueue };
