// Story-slide sponsor slots: 8 per season, sold one-time through Dodo Payments.
//
// Life of a slot:
//   open → held (15 min at checkout) → review (paid) → live
//                                                    ↘ refunded (90%, 10% fee kept) → open
// Price starts at $99 and rises by $100 for every slot that is held, in review or live.
// A paid slot is approved automatically after 48 hours if nobody acts on it.
// Storage: Postgres when DATABASE_URL is set (tables sponsor_slots, payment_ledger, webhook_events;
// see lib/db.js). Otherwise Redis or memory (lib/kv.js), for local development.
import { cmd, getJson, setJson, withLock } from './kv.js';
import { hasDb, transaction, tx } from './db.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { button, cardPreview, esc, sendMail } from './mail.js';
import { siteUrl as site } from './guard.js';

export const SLOT_COUNT = 8;
export const SLIDES = ['The total', 'The breakdown', 'The grid', 'The streak', 'The rhythm', 'The peak', 'The languages', 'The repos'];
const BASE_CENTS = 9900;
const STEP_CENTS = 10000;
const HOLD_MS = 15 * 60 * 1000;
const REVIEW_MS = 48 * 60 * 60 * 1000;
export const FEE_RATE = 0.10; // kept on a rejected sponsorship

const g = globalThis.__wrappedSlots ??= { state: null };

export const season = () => new Date().getUTCFullYear();
export const dollars = (cents) => `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const pad = (n) => String(n).padStart(2, '0');
// What the sponsor was charged, as shown to people: our USD price plus tax. (Dodo's amounts can be
// in a settlement currency, so they are kept for the records but never displayed as dollars.)
const priceLabel = (slot) => `${dollars(slot.amount || 0)} + tax`;

export class SlotError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/* ---------- storage ---------- */

const blank = (s) => ({ season: s, slots: Array.from({ length: SLOT_COUNT }, (_, i) => ({ n: i + 1, status: 'open' })) });

// Always read fresh: another process may have changed the slots.
async function load() {
  const s = season();
  if (hasDb()) {
    const t = tx();
    await t`insert into sponsor_slots (season, n) select ${s}, generate_series(1, ${SLOT_COUNT}) on conflict do nothing`;
    // Inside a transaction, lock the season's rows so changes happen one at a time.
    const rows = await t`select n, status, payment_id, details from sponsor_slots where season = ${s} order by n for update`;
    g.state = { season: s, slots: rows.map((r) => ({ ...r.details, n: r.n, status: r.status, paymentId: r.payment_id ?? undefined })) };
    g.loaded = JSON.stringify(g.state);
    return g.state;
  }
  const saved = await getJson(`slots:${s}`);
  g.state = saved?.season === s ? saved : blank(s);
  return g.state;
}

const reopen = (slot) => {
  for (const k of Object.keys(slot)) if (k !== 'n') delete slot[k];
  slot.status = 'open';
};

async function save() {
  if (!hasDb()) return setJson(`slots:${g.state.season}`, g.state);
  const t = tx();
  for (const slot of g.state.slots) {
    const { n, status, paymentId, ...details } = slot;
    await t`update sponsor_slots set status = ${status}, payment_id = ${paymentId ?? null},
      details = ${t.json(details)}, updated_at = now() where season = ${g.state.season} and n = ${n}`;
  }
}

async function record(entry) {
  const at = new Date().toISOString();
  try {
    if (hasDb()) {
      const { type, slot = null, paymentId = null, cents = null, ...details } = entry;
      await tx()`insert into payment_ledger (season, type, slot, payment_id, cents, details)
        values (${season()}, ${type}, ${slot}, ${paymentId}, ${cents ?? details.refundCents ?? null}, ${tx().json(details)})`;
    } else {
      await cmd('RPUSH', `payments:${season()}`, JSON.stringify({ at, season: season(), ...entry }));
    }
  } catch (e) { console.error('Could not write payment ledger:', e.message, entry); }
}

// One change at a time across every process, so two buyers can never take the same slot.
// Postgres: a transaction holding row locks. Redis: a lock key.
const locked = (fn) => (hasDb() ? transaction(() => fn()) : withLock(`slots:${season()}`, fn));

/** True the first time this webhook id is seen (call inside locked). */
async function firstDelivery(id, type) {
  if (!id) return true;
  if (hasDb()) return (await tx()`insert into webhook_events (id, type) values (${id}, ${type}) on conflict do nothing returning id`).length > 0;
  return Boolean(await cmd('SET', `webhook:${id}`, '1', 'NX', 'PX', 30 * 24 * 3600 * 1000));
}

/** Release stale holds and auto-approve reviews older than 48 hours. Runs before every read. */
function sweep() {
  return locked(async () => {
    const st = await load();
    const now = Date.now();
    let changed = false;
    const approved = [];
    for (const slot of st.slots) {
      if (slot.status === 'held' && slot.holdUntil < now) { reopen(slot); changed = true; }
      // Underpaid or unverified payments are never approved automatically.
      if (slot.status === 'review' && slot.paidAt + REVIEW_MS < now && (slot.amountCheck || 'ok') === 'ok') {
        Object.assign(slot, { status: 'live', liveAt: now, autoApproved: true });
        approved.push({ ...slot });
        changed = true;
      }
    }
    if (changed) await save();
    for (const slot of approved) {
      await record({ type: 'approved', auto: true, slot: slot.n, paymentId: slot.paymentId });
      mailLive(slot);
    }
    return st;
  });
}

const takenCount = (st) => st.slots.filter((x) => x.status !== 'open').length;
export const priceFor = (taken) => BASE_CENTS + STEP_CENTS * taken;

/** Public view for the site, the story and the sponsor page. */
export async function publicSlots() {
  const st = await sweep();
  return {
    season: st.season,
    left: st.slots.filter((x) => x.status === 'open').length,
    nextPrice: priceFor(takenCount(st)),
    slots: st.slots.map((x) => ({
      n: x.n,
      slide: SLIDES[x.n - 1],
      // "review" is shown as sold; the card only appears in the story once it is live.
      status: x.status === 'review' || x.status === 'live' ? 'sold' : x.status,
      sponsor: x.status === 'live' ? x.sponsor : null,
    })),
  };
}

/* ---------- Dodo ---------- */

const dodoBase = () => (process.env.DODO_ENV === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com');

// Errors use 4xx statuses on purpose: Cloudflare replaces any 5xx from the app with its own page,
// which would hide the message. `detail` carries Dodo's own error text (shown only to the admin).
async function dodo(path, body, method = 'POST') {
  const res = await fetch(`${dodoBase()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.DODO_API_KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`Dodo ${method} ${path} failed`, res.status, data);
    const err = new SlotError('Payment provider error. Try again in a minute.', 424);
    err.detail = `Dodo said (${res.status}): ${data?.message || data?.error || data?.code || JSON.stringify(data).slice(0, 300)}`;
    throw err;
  }
  return data;
}

/** Reserve a slot and open a Dodo checkout at the current price. */
// First come, first served: the buyer always gets the lowest open slide.
export async function startCheckout({ sponsor, email, contact, origin, buyer, attribution = {} }) {
  if (!process.env.DODO_API_KEY || !process.env.DODO_PRODUCT_ID) throw new SlotError('Payments are not set up yet', 503);
  await sweep();
  return locked(async () => {
    const st = await load();
    // One active hold per buyer (IP or email), so nobody can keep every slide on hold.
    const mail = email.toLowerCase();
    if (st.slots.some((x) => x.status === 'held' && (x.buyer === buyer || x.email?.toLowerCase() === mail))) {
      throw new SlotError('You already have a checkout open. Finish it, or wait 15 minutes for it to expire.', 429);
    }
    const slot = st.slots.find((x) => x.status === 'open');
    if (!slot) throw new SlotError('All 8 slides are taken right now. A slot on hold may free up within 15 minutes.', 409);
    const n = slot.n;

    const amount = priceFor(takenCount(st));
    const body = await dodo('/checkouts', {
      product_cart: [{ product_id: process.env.DODO_PRODUCT_ID, quantity: 1, amount }],
      customer: { email, name: sponsor.name },
      return_url: `${origin}/sponsor?paid=${n}`,
      metadata: { season: st.season, slot: n, sponsor_name: sponsor.name, sponsor_url: sponsor.url, contact, ml_visitor_id: attribution.visitor ?? '', ml_session_id: attribution.session ?? '' },
    });
    if (!body.checkout_url) throw new SlotError('Could not open checkout. Try again in a minute.', 424);

    Object.assign(slot, { status: 'held', holdUntil: Date.now() + HOLD_MS, sessionId: body.session_id, sponsor, email, contact, amount, buyer });
    await save();
    return { url: body.checkout_url, amount, slot: n };
  });
}

/* ---------- webhooks ---------- */

/** Standard Webhooks signature check (what Dodo uses). */
export function verifyWebhook(raw, headers) {
  const secret = process.env.DODO_WEBHOOK_SECRET;
  if (!secret) throw new SlotError('Webhook secret missing', 500);
  const id = headers.get('webhook-id'), ts = headers.get('webhook-timestamp'), sig = headers.get('webhook-signature');
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 5 * 60) return false; // replay guard
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest();
  return sig.split(' ').some((part) => {
    const [v, b64] = part.split(',');
    if (v !== 'v1' || !b64) return false;
    const got = Buffer.from(b64, 'base64');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

// Dodo does not document where checkout metadata appears in payment events, so look in the likely places.
const meta = (d) => d?.metadata || d?.payment?.metadata || d?.checkout_session?.metadata || {};
function findSlot(st, d) {
  const md = meta(d);
  const sessionId = d?.checkout_session_id || d?.session_id;
  return st.slots.find((x) => sessionId && x.sessionId === sessionId)
    || st.slots.find((x) => d?.payment_id && x.paymentId === d.payment_id)
    || (Number(md.season) === st.season ? st.slots.find((x) => x.n === Number(md.slot)) : null);
}

export function handleEvent(event, eventId) {
  const d = event?.data || {};
  return locked(async () => {
    if (!(await firstDelivery(eventId, event?.type))) return; // Dodo retried something we already handled
    const st = await load();
    const slot = findSlot(st, d);

    switch (event?.type) {
      case 'payment.succeeded': {
        if (!slot) { console.error('Paid webhook did not match a slot', d.payment_id); await record({ type: 'unmatched_payment', paymentId: d.payment_id, cents: d.total_amount }); return; }
        if (slot.paymentId === d.payment_id && slot.status !== 'held' && slot.status !== 'open') return; // repeat delivery
        const md = meta(d);
        // Safety net: the checkout amount is set by our server and cannot be edited by the buyer,
        // but if a USD payment ever comes in below the price, flag it and skip auto-approval.
        // Other currencies (e.g. "Pay in INR") are conversions of the same price, so they pass.
        const currency = String(d.currency || '').toUpperCase();
        const preTax = Number(d.total_amount) - (Number(d.tax) || 0);
        const amountCheck = currency === 'USD' && Number.isFinite(preTax) && preTax + 1 < (slot.amount || 0) ? 'underpaid' : 'ok';
        Object.assign(slot, {
          amountCheck,
          paidCurrency: currency || null,
          status: 'review',
          holdUntil: null,
          paymentId: d.payment_id ?? null,
          paidCents: d.total_amount ?? slot.amount ?? null,
          paidAt: Date.now(),
          sponsor: slot.sponsor || { name: md.sponsor_name, url: md.sponsor_url },
          email: slot.email || d.customer?.email || null,
          contact: slot.contact || md.contact || null,
        });
        await save();
        await record({ type: 'paid', slot: slot.n, paymentId: slot.paymentId, cents: slot.paidCents, sponsor: slot.sponsor, email: slot.email, contact: slot.contact });
        mailPaid(slot);
        return;
      }
      case 'payment.failed':
      case 'payment.cancelled':
        if (slot?.status === 'held') { reopen(slot); await save(); }
        await record({ type: event.type, slot: slot?.n ?? null, paymentId: d.payment_id ?? null });
        return;
      case 'refund.succeeded': {
        // Covers refunds started here and ones made by hand in the Dodo dashboard.
        const s = st.slots.find((x) => x.paymentId && x.paymentId === d.payment_id);
        await record({ type: 'refunded', slot: s?.n ?? null, paymentId: d.payment_id ?? null, refundId: d.refund_id ?? null, cents: d.amount ?? null });
        if (s && s.status !== 'open') { reopen(s); await save(); }
        mailAdmin('Refund completed', `<p>Dodo refunded payment <code>${esc(d.payment_id)}</code>${s ? `; slide ${pad(s.n)} is open again` : ''}.</p>`);
        return;
      }
      case 'refund.failed':
        await record({ type: 'refund_failed', paymentId: d.payment_id ?? null, refundId: d.refund_id ?? null });
        mailAdmin('Refund failed', `<p>Dodo could not process refund <code>${esc(d.refund_id)}</code> for payment <code>${esc(d.payment_id)}</code>. Check the Dodo dashboard.</p>`);
        return;
      default:
    }
  });
}

/* ---------- review: signed links in the admin email ---------- */

function reviewSecret() {
  const s = process.env.REVIEW_SECRET || process.env.DODO_WEBHOOK_SECRET;
  if (!s) throw new SlotError('REVIEW_SECRET missing', 500);
  return s;
}
const sign = (slot, paymentId, action, exp) => createHmac('sha256', reviewSecret()).update(`${slot}|${paymentId}|${action}|${exp}`).digest('base64url');

export function reviewLink(slot, paymentId, action) {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const q = new URLSearchParams({ slot: String(slot), pay: paymentId, action, exp: String(exp), sig: sign(slot, paymentId, action, exp) });
  return `${site()}/api/sponsor/review?${q}`;
}

export function checkReviewLink(q) {
  const slot = Number(q.get('slot')), pay = q.get('pay'), action = q.get('action'), exp = Number(q.get('exp')), sig = q.get('sig') || '';
  if (!['approve', 'reject', 'reject_full'].includes(action) || !pay || !slot || !exp) return null;
  if (exp < Date.now()) return null;
  const want = Buffer.from(sign(slot, pay, action, exp)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { slot, pay, action };
}

/** Look up a slot for the review page. */
export async function reviewTarget(n, paymentId) {
  const st = await sweep();
  const slot = st.slots.find((x) => x.n === n);
  return slot && slot.paymentId === paymentId ? { ...slot, slide: SLIDES[n - 1] } : null;
}

export async function approve(n, paymentId) {
  await sweep();
  return locked(async () => {
    const slot = (await load()).slots.find((x) => x.n === n);
    if (!slot || slot.paymentId !== paymentId) throw new SlotError('This sponsorship no longer exists.', 404);
    if (slot.status === 'live') return 'already';
    if (slot.status !== 'review') throw new SlotError(`This slot is ${slot.status}, so it can't be approved.`, 409);
    Object.assign(slot, { status: 'live', liveAt: Date.now() });
    await save();
    await record({ type: 'approved', slot: n, paymentId });
    mailLive(slot);
    return 'done';
  });
}

/** Reject and refund: 90% (10% fee kept), or the full payment with { full: true }. */
export async function reject(n, paymentId, { full = false } = {}) {
  await sweep();
  return locked(async () => {
    const slot = (await load()).slots.find((x) => x.n === n);
    if (!slot || slot.paymentId !== paymentId) throw new SlotError('This sponsorship no longer exists.', 404);
    if (slot.status === 'open' || slot.status === 'held') return 'already';
    // The refund is 90% of the price we set at checkout (USD cents, before tax). Dodo adds the
    // matching tax itself ("refund amount including tax"), so the sponsor gets 90% of what they
    // paid and we keep 10%. Dodo's payment record is only used for the product id: its amounts can
    // be in a settlement currency, which made an earlier version ask for far too much.
    let payment = null;
    try { payment = await dodo(`/payments/${encodeURIComponent(paymentId)}`, null, 'GET'); } catch (e) { console.error('Could not read payment', e.detail); }
    const paid = slot.amount || 0; // pre-tax price in USD cents, saved when the checkout opened
    if (!paid) throw new SlotError('This sponsorship has no recorded price, so it cannot be refunded automatically. Refund it in the Dodo dashboard.', 409);
    const productId = payment?.product_cart?.[0]?.product_id || process.env.DODO_PRODUCT_ID;
    const refund = full ? paid : Math.round(paid * (1 - FEE_RATE));
    let r;
    try {
      // A full refund sends no items: Dodo returns the whole payment, tax included.
      r = await dodo('/refunds', full ? {
        payment_id: paymentId,
        reason: 'Sponsor not a fit for YearInDiff (full refund)',
        metadata: { season: String(season()), slot: String(n) },
      } : {
        payment_id: paymentId,
        reason: 'Sponsor not a fit for YearInDiff (10% processing fee kept)',
        items: [{ item_id: productId, amount: refund }],
        metadata: { season: String(season()), slot: String(n) },
      });
    } catch (e) {
      await record({ type: 'refund_error', slot: n, paymentId, details: { error: e.detail, full } });
      // Some payment methods (e.g. UPI, some wallets) only allow full refunds.
      if (!full && /partial refunds? (are|is) not allowed/i.test(e.detail || '')) {
        const err = new SlotError(`This payment method only allows a full refund, so the 10% fee can't be kept automatically. ${e.detail}`, 409);
        err.fullOnly = true;
        throw err;
      }
      throw new SlotError(`The refund wasn't accepted. ${e.detail || ''} You can refund ${dollars(refund)} + tax by hand in the Dodo dashboard (Payments → this payment → Refund); the slot reopens automatically when Dodo confirms it.`, 409);
    }
    const snapshot = { ...slot };
    reopen(slot);
    await save();
    await record({ type: 'rejected', slot: n, paymentId, refundCents: refund, feeCents: paid - refund, refundId: r.refund_id ?? null, refundStatus: r.status ?? null });
    mailRejected(snapshot, refund, paid - refund);
    return 'done';
  });
}

/* ---------- emails ---------- */

// Every admin email ends with a backup of all 8 slots, so the newest email can always restore Redis.
function backupBlock() {
  const st = g.state;
  if (!st) return '';
  const json = JSON.stringify(st);
  const rows = st.slots.map((x) => `<tr><td>${pad(x.n)}</td><td>${esc(x.status)}</td><td>${esc(x.sponsor?.name || '')}</td><td>${esc(x.email || '')}</td><td>${esc(x.contact || '')}</td><td>${x.amount ? priceLabel(x) : ''}</td><td><code>${esc(x.paymentId || '')}</code></td></tr>`).join('');
  return `
    <hr style="margin:28px 0 16px;border:0;border-top:1px solid #ddd">
    <p style="font-weight:800;margin:0 0 6px">Backup: all ${SLOT_COUNT} slots, ${st.season} season (${new Date().toISOString()})</p>
    <table style="font-size:12px;border-collapse:collapse" cellpadding="4">
      <tr style="text-align:left;color:#64635C"><th>#</th><th>Status</th><th>Sponsor</th><th>Email</th><th>Contact</th><th>Paid</th><th>Payment</th></tr>${rows}
    </table>
    <p style="font-size:12px;color:#64635C;margin:12px 0 4px">To restore if Redis is lost, run on the server:</p>
    <pre style="font-size:11px;background:#f4f2ec;padding:10px;border-radius:8px;white-space:pre-wrap;word-break:break-all">${esc(restoreCommand(st, json))}</pre>`;
}

// The data is base64 (A-Z a-z 0-9 + / =), so nothing a sponsor typed can be interpreted by the shell.
function restoreCommand(st, json) {
  const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
  if (!hasDb()) return `echo ${b64(json)} | base64 -d | redis-cli -x SET slots:${st.season}`;
  const lit = JSON.stringify(st.slots).replace(/'/g, "''");
  const sqlText = `update sponsor_slots s set status = x.status, payment_id = x.pid, details = x.d, updated_at = now() from (select (e->>'n')::int n, e->>'status' status, e->>'paymentId' pid, e - 'n' - 'status' - 'paymentId' d from jsonb_array_elements('${lit}'::jsonb) e) x where s.season = ${Number(st.season)} and s.n = x.n;`;
  return `echo ${b64(sqlText)} | base64 -d | psql "$DATABASE_URL"`;
}

function mailAdmin(subject, html) {
  return sendMail({ to: process.env.ADMIN_EMAIL, subject: `[YearInDiff] ${subject}`, html: html + backupBlock() });
}

function mailPaid(slot) {
  const s = slot.sponsor || {};
  const slide = `slide ${pad(slot.n)} (${SLIDES[slot.n - 1]})`;
  const flag = slot.amountCheck === 'underpaid'
    ? `<p style="padding:12px 14px;border-radius:10px;background:#FDECEA;color:#8A1C12"><b>⚠ Underpaid.</b> The price was ${priceLabel(slot)} but Dodo reports a lower amount (before tax). Check the payment in Dodo before approving. This sponsor will <b>not</b> go live automatically.</p>`
    : slot.amountCheck === 'unverified'
      ? `<p style="padding:12px 14px;border-radius:10px;background:#FFF4E0;color:#7A4B00"><b>Check the amount.</b> Paid in ${esc(slot.paidCurrency || 'an unknown currency')}, so it could not be compared with the USD price. Confirm it in Dodo before approving. This sponsor will <b>not</b> go live automatically.</p>`
      : '';
  mailAdmin(`${flag ? '⚠ CHECK AMOUNT · ' : ''}New sponsor: ${s.name} for ${slide}`, `
    <h2 style="margin:0 0 8px">New sponsor to review</h2>${flag}
    <p><b>${esc(s.name)}</b> paid <b>${priceLabel(slot)}</b> for ${slide}.</p>
    <p>Website: <a href="${esc(s.url)}">${esc(s.url)}</a><br>Receipt email: ${esc(slot.email)}<br>Contact: <b>${esc(slot.contact || '—')}</b><br>Tagline: ${esc(s.tagline || '—')}<br>Logo: ${s.logo ? `<a href="${esc(s.logo)}">${esc(s.logo)}</a>` : '—'}<br>Payment: <code>${esc(slot.paymentId)}</code></p>
    ${cardPreview(s)}
    <p>${button(reviewLink(slot.n, slot.paymentId, 'approve'), 'Approve')}${button(reviewLink(slot.n, slot.paymentId, 'reject'), `Reject & refund ${dollars(Math.round((slot.amount || 0) * (1 - FEE_RATE)))} + tax`, '#fff', '#C0362C')}</p>
    <p style="font-size:13px;color:#64635C">${flag ? 'Approve or reject by hand once you have checked the amount.' : 'If you do nothing, this sponsor goes live automatically in 48 hours.'}</p>`);
  sendMail({ to: slot.email, subject: 'Your YearInDiff sponsorship is reserved', html: `
    <h2 style="margin:0 0 8px">Thanks, ${esc(s.name)}!</h2>
    <p>We received your payment of <b>${priceLabel(slot)}</b> for ${slide} in the ${season()} season. The slot is reserved for you.</p>
    <p>We review every sponsor, and YearInDiff favours developer tools. We'll confirm within 48 hours. Here is how your card will look:</p>
    ${cardPreview(s)}
    <p style="font-size:13px;color:#64635C">If your brand isn't a fit, we refund your payment minus a 10% processing fee.</p>` });
}

function mailLive(slot) {
  const s = slot.sponsor || {};
  mailAdmin(`${s.name} is live on slide ${pad(slot.n)}${slot.autoApproved ? ' (auto-approved after 48h)' : ''}`, `<p><b>${esc(s.name)}</b> is now live on slide ${pad(slot.n)} (${SLIDES[slot.n - 1]}).</p>`);
  sendMail({ to: slot.email, subject: 'Your YearInDiff sponsorship is live', html: `
    <h2 style="margin:0 0 8px">You're live 🎉</h2>
    <p>${esc(s.name)} now appears on slide ${pad(slot.n)} (${SLIDES[slot.n - 1]}) of every ${season()} YearInDiff story.</p>
    ${cardPreview(s)}
    <p>${button(`${site()}/sponsor`, 'See the sponsor page')}</p>` });
}

function mailRejected(slot, refund, fee) {
  const s = slot.sponsor || {};
  sendMail({ to: slot.email, subject: 'About your YearInDiff sponsorship', html: `
    <h2 style="margin:0 0 8px">Thanks for your interest, ${esc(s.name)}</h2>
    <p>YearInDiff is built for developers, so we keep sponsor slots for developer tools and closely related products. After review, we decided this sponsorship isn't the right fit.</p>
    <p>${fee > 0
      ? `We've refunded <b>${dollars(refund)}</b> to your original payment method (90% of the ${dollars(refund + fee)} price, minus a ${dollars(fee)} processing fee), plus the matching share of any tax you paid.`
      : `We've refunded your <b>full payment</b> (${dollars(refund)} plus any tax you paid) to your original payment method.`} It usually arrives within 5–10 business days.</p>` });
  mailAdmin(`Rejected and refunded ${s.name}`, `<p>Slide ${pad(slot.n)} is open again. ${fee > 0 ? `Refunded ${dollars(refund)} + matching tax, kept ${dollars(fee)} + its tax.` : `Refunded in full (${dollars(refund)} + tax), no fee kept.`}</p>`);
}

/**
 * Approved (live) sponsors for the homepage grid, announcement bar and footer.
 * Cached per process for 30 seconds so page views do not each open a transaction.
 */
export function liveSponsors() {
  const now = Date.now();
  if (!g.live || now - g.live.at > 30_000) {
    g.live = {
      at: now,
      list: publicSlots()
        .then((p) => p.slots.filter((x) => x.sponsor).map((x) => ({ ...x.sponsor, n: x.n, slide: x.slide })))
        .catch((e) => { console.error('liveSponsors failed', e.message); g.live = null; return []; }),
    };
  }
  return g.live.list;
}
