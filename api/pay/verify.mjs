// POST /api/pay/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }  →  { ok: true }
// Checks Razorpay's HMAC-SHA256 signature so a payment can't be faked from the browser.

import { createHmac, timingSafeEqual } from 'node:crypto';

export default function handler(req, res) {
  // the Android / iOS app calls this from its own origin
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(501).json({ error: 'Online payments are not configured yet' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: sig } = b;
  if (!o || !p || !sig) return res.status(400).json({ error: 'Missing fields' });

  const expected = createHmac('sha256', secret).update(`${o}|${p}`).digest('hex');
  const ok = expected.length === String(sig).length && timingSafeEqual(Buffer.from(expected), Buffer.from(String(sig)));
  if (!ok) return res.status(400).json({ error: 'Signature mismatch' });
  res.status(200).json({ ok: true });
}
