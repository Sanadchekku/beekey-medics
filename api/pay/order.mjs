// POST /api/pay/order  { amount (rupees), receipt }  →  Razorpay order { id, amount, currency }
// Used only when config.js payments.mode is 'razorpay'. The Key Secret stays on the server:
// set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET as environment variables (Vercel → Settings →
// Environment Variables, or the systemd unit / .env on your own Ubuntu server).
// Plain Node (no dependencies), so it runs on Vercel functions or any Node 18+ server.

export default async function handler(req, res) {
  // the Android / iOS app calls this from its own origin
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!id || !secret) return res.status(501).json({ error: 'Online payments are not configured yet' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const amount = Math.round(Number(body.amount) * 100); // rupees → paise
  if (!(amount >= 100 && amount <= 5_000_000)) return res.status(400).json({ error: 'Invalid amount' });
  // TODO before launch: recompute the amount on the server from the cart / booking instead of trusting the browser.

  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64') },
    body: JSON.stringify({ amount, currency: 'INR', receipt: String(body.receipt || '').slice(0, 40) }),
  });
  const data = await r.json();
  if (!r.ok) return res.status(502).json({ error: data.error?.description || 'Razorpay error' });
  res.status(200).json({ id: data.id, amount: data.amount, currency: data.currency });
}
