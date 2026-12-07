'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** "Claim this slide" button that opens a short form, then sends the sponsor to Dodo checkout. */
export default function SlotCheckout({ n, slide, price }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ name: '', url: 'https://', tagline: '', logo: '', email: '', contact: '', agree: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // Lock page scroll and close on Escape while the form is open.
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && !busy && setOpen(false);
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, busy]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/sponsor/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong.');
      window.minilytics?.('goal', 'checkout_opened', { slot: n, price: String(price).replace(/[^0-9.]/g, '') });
      location.href = data.url;
    } catch (e2) { setErr(e2.message); setBusy(false); }
  }

  return (
    <>
      <button type="button" className="spn-claim" data-ml-goal="checkout_click" data-ml-goal-slot={n} data-ml-goal-price={String(price).replace(/[^0-9.]/g, '')} onClick={() => setOpen(true)}><span>Buy now</span><b>{price} <small>+ tax</small> →</b></button>
      {open && createPortal(
        <div className="spn-modal" onClick={() => !busy && setOpen(false)}>
          <form className="spn-form" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="spn-fx" onClick={() => setOpen(false)} aria-label="Close" disabled={busy}>×</button>
            <p className="spn-eye"><i />Slide {String(n).padStart(2, '0')} · {slide}</p>
            <h3>Claim the next slide</h3>
            <p className="spn-fprice"><b>{price}</b> + tax · one-time · whole season</p>
            <label>Brand name<input required maxLength={40} value={f.name} onChange={set('name')} placeholder="Acme" /></label>
            <label>Website<input required type="url" value={f.url} onChange={set('url')} /></label>
            <label>Tagline<input required maxLength={60} value={f.tagline} onChange={set('tagline')} placeholder="Deploys in seconds" /></label>
            <label>Square logo link <small>(https:// PNG or SVG)</small><input required type="url" value={f.logo} onChange={set('logo')} placeholder="https://acme.com/logo.svg" /></label>
            <label>Email for the receipt<input required type="email" value={f.email} onChange={set('email')} /></label>
            <label>Best way to reach you <small>(work email, X, Discord or Telegram handle)</small><input required maxLength={120} value={f.contact} onChange={set('contact')} placeholder="@acme on X, or founder@acme.com" /></label>
            <div className="spn-policy">
              <b>Before you pay</b>
              <p>Any genuine product or brand is welcome. We don&apos;t accept <b>gambling, crypto schemes, adult content, or spammy or misleading links</b>. <b>Please message us on X before you pay</b> so we can confirm your product is a fit. <b>Payments are non-refundable</b>, so check with us first. <a href="https://x.com/abyvarghese2000" target="_blank" rel="noopener noreferrer">Ask on X →</a></p>
              <label className="spn-agree"><input type="checkbox" required checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} /> I&apos;ve confirmed with YearInDiff on X that my product is a fit, and I understand payments are non-refundable.</label>
            </div>
            <p className="spn-ferr" role="status">{err}</p>
            <button type="submit" className="spn-btn" data-ml-goal="pay_click" data-ml-goal-slot={n} data-ml-goal-price={String(price).replace(/[^0-9.]/g, '')} disabled={busy}>{busy ? 'Opening checkout…' : `Pay ${price} + tax`}</button>
            <p className="spn-fnote">Secure checkout by Dodo Payments. Prices exclude tax; any VAT, GST or sales tax for your country is added at checkout, and you get a tax invoice by email. First come, first served: you get the next open slide, held for 15 minutes while you pay.</p>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}
