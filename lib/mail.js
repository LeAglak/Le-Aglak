/* Sends email through Resend's HTTP API (no extra package needed).
   Needs RESEND_API_KEY and MAIL_FROM in .env. Without a key nothing is sent:
   in development the message (with its link) is printed in the terminal; in production only a warning is printed. */
async function sendMail({ to, subject, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === 'production') console.error('MAIL NOT SENT: RESEND_API_KEY is missing (to ' + to + ')');
    else console.log('\n[DEV MAIL] to: ' + to + '\nsubject: ' + subject + '\n' + text + '\n');
    return false;
  }
  const r = await fetch(process.env.MAIL_API_URL || 'https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || "Le'Aglak <onboarding@resend.dev>", to: [to], subject, text })
  });
  if (!r.ok) throw new Error('Mail provider answered ' + r.status);
  return true;
}
module.exports = { sendMail };
