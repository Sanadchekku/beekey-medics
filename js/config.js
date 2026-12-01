// Beekey Medics — deployment settings. This is the only file to change per environment.
//
// Database: paste your Supabase project's URL and anon (public) key from
//   Supabase dashboard → Project Settings → API.
// Leave them empty and the app runs in demo mode (data stays on each phone/browser).
// The anon key is designed to be public; never put the service_role key here.
//
// Moving to your own Ubuntu server later? Point supabaseUrl at your self-hosted Supabase.

export const CONFIG = {
  supabaseUrl: 'https://bzjfontqkwgkulceqsnu.supabase.co',
  supabaseAnonKey: 'sb_publishable_Mbnj12r2GqeQzgzs4vvcvQ_ZJNIzZdV',

  // Client-testing helpers: "▶ Simulate next step", "Reset demo data", demo OTP 1234 hints.
  // Set to false for the public launch (after real SMS OTP is connected).
  demoTools: true,

  // "Chat with us" on WhatsApp: country code + number, digits only (e.g. 919876543210).
  whatsapp: '919000000000',
  supportEmail: 'support@beekeymedics.com',

  // Shown on the policy pages. ⚠️ Replace with your registered company details and have
  // the policies reviewed by a lawyer before launch.
  company: {
    legalName: 'Beekey Medics (operator name to be confirmed)',
    address: 'Registered office address, Kerala, India',
    grievanceOfficer: 'Grievance Officer name',
    grievanceEmail: 'grievance@beekeymedics.com',
  },

  // Platform commission kept by Beekey (the rest is paid out to the partner).
  commission: {
    shop: 0.10,      // 10 % of medicine sales
    doctor: 0.15,    // 15 % of consultation fees
    lab: 0.15,       // 15 % of test bookings
  },
  // Delivery partners earn per completed delivery.
  riderPay: { base: 30, perKm: 5 },
  // Customers can request a return within this many days of delivery.
  returnDays: 7,

  // Payments: Cash on delivery + UPI + cards.
  //   mode 'demo'     — online payments are simulated inside the app, no Razorpay at all.
  //   mode 'razorpay' — Razorpay Checkout. The Key ID below is public (safe here). The Key Secret is set
  //                     ONLY as an environment variable on Vercel (RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET).
  //                     Never put the Key Secret in this file.
  //   rzp_test_… keys = Razorpay test mode (no real money). Swap for rzp_live_… after KYC to go live.
  payments: {
    mode: 'razorpay',
    razorpayKeyId: 'rzp_test_U6sRkHXk68bjKx',
  },
};
