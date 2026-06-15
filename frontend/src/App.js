import { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';
import { logout } from './Login';

const API = process.env.REACT_APP_API_URL || '/api';

const AVATAR_COLORS = [
  ['#dbeafe','#1d4ed8'],['#fce7f3','#9d174d'],['#dcfce7','#166534'],
  ['#fef3c7','#92400e'],['#ede9fe','#6d28d9'],['#ffedd5','#9a3412'],
];

function avatarColor(name = '') {
  const i = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[i];
}

function initials(name = '') {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ── Icons ──────────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const Icons = {
  inbox: 'M22 12h-6l-2 3H10l-2-3H2M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  alert: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  check: 'M22 11.08V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
  plus: 'M12 5v14M5 12h14',
  search: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',
  sparkles: 'M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3zM19 15l.75 2.25L22 18l-2.25.75L19 21l-.75-2.25L16 18l2.25-.75L19 15zM5 3l.75 2.25L8 6 5.75 6.75 5 9l-.75-2.25L2 6l2.25-.75L5 3z',
  mail: 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  x: 'M18 6L6 18M6 6l12 12',
  headset: 'M3 18v-6a9 9 0 0118 0v6M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z',
};

// ── API helpers ────────────────────────────────────────────────────────────────
const api = {
  get: (path) => fetch(`${API}${path}`).then(r => r.json()),
  post: (path, body) => fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
  patch: (path, body) => fetch(`${API}${path}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
};

// ── New Ticket Modal ───────────────────────────────────────────────────────────
function NewTicketModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ subject: '', customer_name: '', customer_email: '', body: '' });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!form.subject || !form.customer_email || !form.body) return;
    setLoading(true);
    const ticket = await api.post('/tickets', form);
    setLoading(false);
    if (ticket.id) { onCreated(ticket); onClose(); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>New support ticket</h2>
        <div className="form-group">
          <label>Customer name</label>
          <input placeholder="Jane Smith" value={form.customer_name} onChange={e => setForm(f => ({ ...f, customer_name: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>Customer email *</label>
          <input placeholder="customer@example.com" value={form.customer_email} onChange={e => setForm(f => ({ ...f, customer_email: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>Subject *</label>
          <input placeholder="Issue summary" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>Message *</label>
          <textarea placeholder="Describe the issue…" value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} />
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={submit} disabled={loading}>
            {loading ? <Icon d={Icons.refresh} /> : <Icon d={Icons.plus} />}
            {loading ? 'Creating…' : 'Create ticket'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────────
export default function App() {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({ open: 0, urgent: 0, resolved: 0, pending: 0 });
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [aiDraft, setAiDraft] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const messagesEndRef = useRef(null);

  const fetchTickets = useCallback(async () => {
    const params = new URLSearchParams();
    if (filter !== 'all') params.set('status', filter);
    if (search) params.set('search', search);
    const data = await api.get(`/tickets?${params}`);
    if (Array.isArray(data)) { setTickets(data); setLoadingTickets(false); }
  }, [filter, search]);

  const fetchStats = useCallback(async () => {
    const data = await api.get('/stats');
    if (data.open !== undefined) setStats(data);
  }, []);

  useEffect(() => { fetchTickets(); fetchStats(); }, [fetchTickets, fetchStats]);
  useEffect(() => { const id = setInterval(() => { fetchTickets(); fetchStats(); }, 30000); return () => clearInterval(id); }, [fetchTickets, fetchStats]);

  const selectTicket = async (ticket) => {
    setSelected(ticket.id);
    const data = await api.get(`/tickets/${ticket.id}`);
    setDetail(data);
    setAiDraft('');
    setReplyText('');
    loadAiDraft(ticket.id);
  };

  const loadAiDraft = async (ticketId) => {
    setAiLoading(true);
    setAiDraft('');
    try {
      const data = await api.get(`/tickets/${ticketId}/ai-reply`);
      setAiDraft(data.reply || '');
    } catch {
      setAiDraft('Could not generate suggestion.');
    }
    setAiLoading(false);
  };

  const sendReply = async () => {
    if (!replyText.trim() || !detail) return;
    setSendingReply(true);
    await api.post(`/tickets/${detail.id}/reply`, { body: replyText });
    setReplyText('');
    const updated = await api.get(`/tickets/${detail.id}`);
    setDetail(updated);
    fetchTickets();
    fetchStats();
    setSendingReply(false);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const updateStatus = async (status) => {
    if (!detail) return;
    await api.patch(`/tickets/${detail.id}`, { status });
    const updated = await api.get(`/tickets/${detail.id}`);
    setDetail(updated);
    fetchTickets();
    fetchStats();
  };

  const navItems = [
    { id: 'all', label: 'All tickets', icon: Icons.inbox, count: stats.open + stats.pending, countClass: 'blue' },
    { id: 'open', label: 'Open', icon: Icons.mail, count: stats.open, countClass: 'blue' },
    { id: 'pending', label: 'Pending', icon: Icons.clock, count: stats.pending, countClass: 'blue' },
    { id: 'urgent', label: 'Urgent', icon: Icons.alert, count: stats.urgent, countClass: 'red' },
    { id: 'resolved', label: 'Resolved', icon: Icons.check, count: stats.resolved, countClass: '' },
  ];

  return (
    <div className="app">
      {showModal && (
        <NewTicketModal
          onClose={() => setShowModal(false)}
          onCreated={(t) => { fetchTickets(); fetchStats(); selectTicket(t); }}
        />
      )}

      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-icon"><Icon d={Icons.headset} size={16} /></div>
          <span>Support Desk</span>
        </div>
        <div className="nav-section">
          <div className="nav-label">Queue</div>
          {navItems.map(item => (
            <div
              key={item.id}
              className={`nav-item ${filter === item.id ? 'active' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              <Icon d={item.icon} size={15} />
              {item.label}
              {item.count > 0 && (
                <span className={`count ${item.countClass}`}>{item.count}</span>
              )}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button className="new-ticket-btn" onClick={() => setShowModal(true)}>
            <Icon d={Icons.plus} size={14} /> New ticket
          </button>
          <button onClick={logout} style={{ marginTop: 6, width: '100%', padding: '7px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.1)', background: 'transparent', color: 'var(--text-muted)', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer' }}>
            Sign out
          </button>
        </div>
      </div>

      {/* Main panel */}
      <div className="main-panel">
        {/* Stats */}
        <div className="stats-bar">
          <div className="stat-card"><div className="label">Open</div><div className="value">{stats.open}</div></div>
          <div className="stat-card urgent"><div className="label">Urgent</div><div className="value">{stats.urgent}</div></div>
          <div className="stat-card"><div className="label">Pending</div><div className="value">{stats.pending}</div></div>
          <div className="stat-card"><div className="label">Resolved</div><div className="value">{stats.resolved}</div></div>
        </div>

        {/* Toolbar */}
        <div className="toolbar">
          <div className="search-wrap">
            <Icon d={Icons.search} size={14} />
            <input
              placeholder="Search tickets…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select className="filter" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">All status</option>
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="resolved">Resolved</option>
          </select>
          <button className="btn" onClick={fetchTickets}><Icon d={Icons.refresh} size={14} /></button>
        </div>

        {/* Ticket list */}
        <div className="ticket-list">
          {loadingTickets ? (
            <div className="empty" style={{ marginTop: 60 }}>
              <Icon d={Icons.refresh} size={32} />
              <p>Loading tickets…</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="empty" style={{ marginTop: 60 }}>
              <Icon d={Icons.inbox} size={40} />
              <p>No tickets found</p>
            </div>
          ) : tickets.map(t => {
            const [bg, fg] = avatarColor(t.customer_name || t.customer_email);
            return (
              <div
                key={t.id}
                className={`ticket-row ${selected === t.id ? 'selected' : ''}`}
                onClick={() => selectTicket(t)}
              >
                <div className="avatar" style={{ background: bg, color: fg }}>
                  {initials(t.customer_name || t.customer_email)}
                </div>
                <div className="ticket-info">
                  <div className="ticket-subject">{t.subject}</div>
                  <div className="ticket-sub">{t.customer_name || t.customer_email} · {t.id}</div>
                </div>
                <div className="ticket-aside">
                  <span className="ticket-time">{timeAgo(t.updated_at)}</span>
                  <span className={`badge ${t.priority === 'urgent' ? 'urgent' : t.status}`}>
                    {t.priority === 'urgent' ? 'urgent' : t.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail panel */}
      <div className="detail-panel">
        {!detail ? (
          <div className="empty">
            <Icon d={Icons.mail} size={40} />
            <p>Select a ticket to view</p>
          </div>
        ) : (
          <>
            <div className="detail-header">
              <h3>{detail.subject}</h3>
              <div className="detail-meta">
                <span className={`badge ${detail.priority === 'urgent' ? 'urgent' : detail.status}`}>
                  {detail.status}
                </span>
                <span className={`badge ${detail.priority}`}>{detail.priority}</span>
                <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>{detail.category}</span>
                <span style={{ fontSize: 11, color: 'var(--text-faint)', marginLeft: 'auto' }}>{detail.id}</span>
              </div>
              <div className="detail-actions">
                {detail.status !== 'resolved' && (
                  <button className="btn" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => updateStatus('resolved')}>
                    <Icon d={Icons.check} size={13} /> Resolve
                  </button>
                )}
                {detail.status === 'resolved' && (
                  <button className="btn" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => updateStatus('open')}>
                    Reopen
                  </button>
                )}
                <button className="btn" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => loadAiDraft(detail.id)}>
                  <Icon d={Icons.sparkles} size={13} /> Re-triage
                </button>
              </div>
            </div>

            <div className="detail-messages">
              {(detail.messages || []).map(m => (
                <div key={m.id} className={`msg ${m.role}`}>
                  <div className="msg-sender">
                    {m.sender_name}
                    {m.is_ai_generated ? ' · AI draft' : ''}
                    <span style={{ marginLeft: 6, opacity: 0.6 }}>{timeAgo(m.created_at)}</span>
                  </div>
                  <div className="msg-bubble">{m.body}</div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="ai-panel">
              <div className="ai-panel-header">
                <Icon d={Icons.sparkles} size={13} />
                AI suggested reply
                {aiLoading && <Icon d={Icons.refresh} size={12} style={{ marginLeft: 4 }} />}
              </div>
              <div
                className={`ai-draft ${aiLoading ? 'loading' : ''}`}
                onClick={() => !aiLoading && setReplyText(aiDraft)}
                title="Click to use this draft"
              >
                {aiLoading ? 'Generating reply…' : aiDraft || 'No suggestion yet.'}
              </div>
              <div className="reply-row">
                <textarea
                  placeholder="Write a reply… (or click the AI draft above)"
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) sendReply(); }}
                />
                <div className="reply-btns">
                  <button className="icon-btn send" onClick={sendReply} disabled={sendingReply} title="Send reply (⌘+Enter)">
                    {sendingReply
                      ? <Icon d={Icons.refresh} size={14} />
                      : <Icon d={Icons.send} size={14} />}
                  </button>
                  <button className="icon-btn" onClick={() => loadAiDraft(detail.id)} title="Regenerate AI draft">
                    <Icon d={Icons.refresh} size={14} />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
