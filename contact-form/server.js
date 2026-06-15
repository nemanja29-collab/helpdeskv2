require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function generateTicketId() {
  return 'TK-' + Math.random().toString(36).substr(2, 5).toUpperCase();
}

function priorityLabel(p) {
  return { low: 'Niska', normal: 'Normalna', urgent: 'HITNO ⚡' }[p] || 'Normalna';
}

function categoryLabel(c) {
  return {
    technical: 'Tehnički problem',
    billing: 'Plaćanje i fakturisanje',
    account: 'Nalog i pristup',
    'feature-request': 'Zahtev za novu funkciju',
    general: 'Opšto pitanje',
  }[c] || c;
}

app.post('/send', upload.array('attachments', 5), async (req, res) => {
  const { ime, email, naslov, kategorija, hitnost, opis } = req.body;

  if (!ime || !email || !naslov || !opis) {
    return res.status(400).json({ error: 'Popunite sva obavezna polja.' });
  }

  const ticketId = generateTicketId();
  const files = req.files || [];

  // ── Email to support team ────────────────────────────────────────────────────
  const supportHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f0f0ee;font-family:-apple-system,'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0ee;padding:32px 16px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">

  <!-- Header -->
  <tr><td style="background:#1a1a18;padding:24px 28px;">
    <p style="margin:0 0 12px;font-size:13px;color:rgba(255,255,255,0.5);">Nova prijava problema</p>
    <h1 style="margin:0;font-size:20px;font-weight:600;color:#fff;">${naslov}</h1>
    <p style="margin:8px 0 0;font-size:13px;color:rgba(255,255,255,0.6);">
      ${hitnost === 'urgent' ? '⚡ HITNO &nbsp;·&nbsp; ' : ''}${categoryLabel(kategorija)} &nbsp;·&nbsp; ${ticketId}
    </p>
  </td></tr>

  <!-- Customer info -->
  <tr><td style="padding:20px 28px 0;">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td width="50%" style="vertical-align:top;padding-right:8px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Ime</p>
          <p style="margin:0;font-size:14px;color:#1a1a18;">${ime}</p>
        </td>
        <td width="50%" style="vertical-align:top;padding-left:8px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Email</p>
          <p style="margin:0;font-size:14px;"><a href="mailto:${email}" style="color:#2563eb;text-decoration:none;">${email}</a></p>
        </td>
      </tr>
      <tr>
        <td style="padding-top:14px;vertical-align:top;padding-right:8px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Kategorija</p>
          <p style="margin:0;font-size:14px;color:#1a1a18;">${categoryLabel(kategorija)}</p>
        </td>
        <td style="padding-top:14px;vertical-align:top;padding-left:8px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Hitnost</p>
          <p style="margin:0;font-size:14px;color:${hitnost === 'urgent' ? '#dc2626' : '#1a1a18'};">${priorityLabel(hitnost)}</p>
        </td>
      </tr>
    </table>
  </td></tr>

  <!-- Divider -->
  <tr><td style="padding:20px 28px 0;"><div style="height:1px;background:#f0f0ee;"></div></td></tr>

  <!-- Opis -->
  <tr><td style="padding:20px 28px;">
    <p style="margin:0 0 8px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Opis problema</p>
    <div style="background:#f8f8f7;border-radius:8px;padding:14px 16px;font-size:14px;color:#1a1a18;line-height:1.7;white-space:pre-wrap;">${opis}</div>
  </td></tr>

  ${files.length > 0 ? `
  <tr><td style="padding:0 28px 20px;">
    <p style="margin:0 0 8px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Prilozi (${files.length})</p>
    ${files.map(f => `<span style="display:inline-block;margin:0 6px 6px 0;padding:4px 10px;background:#f0f0ee;border-radius:99px;font-size:12px;color:#6b6b68;">📎 ${f.originalname}</span>`).join('')}
  </td></tr>` : ''}

  <!-- Reply CTA -->
  <tr><td style="background:#f8f8f7;padding:16px 28px;border-top:1px solid #f0f0ee;">
    <table cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#1a1a18;border-radius:7px;padding:10px 20px;">
          <a href="mailto:${email}?subject=Re: ${naslov} [${ticketId}]" style="font-size:13px;font-weight:600;color:#fff;text-decoration:none;">↩ Odgovori korisniku</a>
        </td>
        <td style="padding-left:12px;font-size:12px;color:#9b9b97;">
          Tiket: <strong style="color:#6b6b68;">${ticketId}</strong>
        </td>
      </tr>
    </table>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  // ── Confirmation email to customer ───────────────────────────────────────────
  const customerHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f0f0ee;font-family:-apple-system,'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0ee;padding:32px 16px;">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">

  <tr><td style="background:#1a1a18;padding:28px;">
    <p style="margin:0 0 4px;font-size:13px;color:rgba(255,255,255,0.5);">Support Desk</p>
    <h1 style="margin:0;font-size:20px;font-weight:600;color:#fff;">Prijava primljena ✓</h1>
  </td></tr>

  <tr><td style="padding:28px;">
    <p style="margin:0 0 18px;font-size:14px;color:#1a1a18;line-height:1.6;">
      Zdravo <strong>${ime}</strong>,<br/><br/>
      Vaša prijava je uspešno primljena. Odgovorićemo na ovaj email u roku od <strong>24 sata</strong>.
    </p>

    <!-- Ticket info box -->
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8f8f7;border:1px solid #ebebea;border-radius:9px;margin-bottom:20px;">
      <tr>
        <td style="padding:16px 18px;">
          <p style="margin:0 0 12px;font-size:11px;font-weight:600;color:#9b9b97;text-transform:uppercase;letter-spacing:0.04em;">Detalji prijave</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size:12px;color:#9b9b97;padding-bottom:6px;">Broj tiketa</td>
              <td align="right" style="font-size:12px;font-weight:600;color:#1a1a18;padding-bottom:6px;">${ticketId}</td>
            </tr>
            <tr>
              <td style="font-size:12px;color:#9b9b97;padding-bottom:6px;">Naslov</td>
              <td align="right" style="font-size:12px;color:#1a1a18;padding-bottom:6px;">${naslov}</td>
            </tr>
            <tr>
              <td style="font-size:12px;color:#9b9b97;padding-bottom:6px;">Kategorija</td>
              <td align="right" style="font-size:12px;color:#1a1a18;padding-bottom:6px;">${categoryLabel(kategorija)}</td>
            </tr>
            <tr>
              <td style="font-size:12px;color:#9b9b97;">Hitnost</td>
              <td align="right" style="font-size:12px;color:#1a1a18;">${priorityLabel(hitnost)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:13px;color:#9b9b97;line-height:1.6;">
      Da biste dodali informacije ili priložili fajl, samo odgovorite na ovaj email.<br/>
      Navedite broj tiketa <strong style="color:#6b6b68;">${ticketId}</strong> u svakoj komunikaciji.
    </p>
  </td></tr>

  <tr><td style="background:#f8f8f7;border-top:1px solid #f0f0ee;padding:14px 28px;">
    <p style="margin:0;font-size:12px;color:#b0b0ae;">
      ${process.env.SUPPORT_NAME || 'Support Team'} &nbsp;·&nbsp; ${process.env.SMTP_USER || 'support@vasafirma.rs'} &nbsp;·&nbsp; Pon–Pet 09–17h
    </p>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  try {
    const transport = createTransport();
    const attachments = files.map(f => ({
      filename: f.originalname,
      content: f.buffer,
      contentType: f.mimetype,
    }));

    // Send to support
    await transport.sendMail({
      from: `"${ime}" <${process.env.SMTP_USER}>`,
      replyTo: email,
      to: process.env.SUPPORT_EMAIL || process.env.SMTP_USER,
      subject: `[${ticketId}] ${naslov}`,
      html: supportHtml,
      attachments,
    });

    // Send confirmation to customer
    await transport.sendMail({
      from: `"${process.env.SUPPORT_NAME || 'Support Team'}" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `Prijava primljena [${ticketId}] — ${naslov}`,
      html: customerHtml,
    });

    res.json({ ok: true, ticketId });
  } catch (err) {
    console.error('[form] Send error:', err.message);
    res.status(500).json({ error: 'Slanje nije uspelo. Pokušajte ponovo.' });
  }
});

app.listen(PORT, () => console.log(`[form] Running on :${PORT}`));
