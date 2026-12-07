// Transactional email through Resend (https://resend.com). Without RESEND_API_KEY the email is
// printed to the server log instead, so local testing works with no account.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function sendMail({ to, subject, html }) {
  if (!to) return;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'YearInDiff <sponsors@gitwrapped.site>';
  if (!key) {
    console.log(`[mail] (no RESEND_API_KEY) to=${to} subject="${subject}"`);
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html: layout(html) }),
    });
    if (!res.ok) console.error('[mail] Resend error', res.status, await res.text());
  } catch (e) {
    console.error('[mail] failed', e.message); // never block a payment on email
  }
}

function layout(body) {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111">
  <p style="margin:0 0 20px;font-weight:800;font-size:18px"><span style="display:inline-block;background:#39D353;color:#000;border-radius:6px;padding:2px 7px;font-family:monospace;font-size:13px">&lt;/&gt;</span> YearInDiff</p>
  ${body}
  <p style="margin-top:32px;font-size:12px;color:#64635C">YearInDiff sponsorships · one payment covers the whole season.</p>
</div>`;
}

export const button = (href, label, bg = '#111', fg = '#39D353') =>
  `<a href="${esc(href)}" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 20px;border-radius:999px;background:${bg};color:${fg};font-weight:800;text-decoration:none">${esc(label)}</a>`;

export const cardPreview = (s) => `
  <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:#111;color:#F5F5F2;margin:14px 0">
    <span style="font:700 10px monospace;letter-spacing:.1em;opacity:.6">PRESENTED BY</span>
    ${s.logo ? `<img src="${esc(s.logo)}" alt="" height="22" style="border-radius:4px">` : ''}
    <b>${esc(s.name)}</b>
    ${s.tagline ? `<span style="opacity:.7;font-size:13px">${esc(s.tagline)}</span>` : ''}
  </div>`;

export { esc };
