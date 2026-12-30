import { NextResponse, type NextRequest } from 'next/server';
import { Resend } from 'resend';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d\s\-()]{6,20}$/;
const RECIPIENTS = ['david@fleetos.se', 'elias@fleetos.se'];
// Roles the careers page advertises; anything else is refused rather than mailed.
const ROLES = ['Account Manager'];
// Vercel caps a function's request body at 4.5 MB, so the CV must fit under that with the fields.
const MAX_CV_BYTES = 4 * 1024 * 1024;
// Checked against the file's first bytes, so a renamed file of another kind is turned away.
const CV_TYPES = [
  { ext: 'pdf', magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { ext: 'docx', magic: [0x50, 0x4b, 0x03, 0x04] }, // zip container
  { ext: 'doc', magic: [0xd0, 0xcf, 0x11, 0xe0] }, // OLE container
];
const FAILED = 'Ansökan kunde inte skickas. Försök igen, eller mejla den till david@fleetos.se.';

const field = (v: FormDataEntryValue | null, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Applications go straight to the inbox (with the CV attached) and are not stored in the database.
export async function POST(request: NextRequest) {
  if (!(await rateLimit(`apply:${getClientIp(request)}`, 3, 600_000))) {
    return bad('För många försök. Vänta en stund och försök igen.', 429);
  }

  const form = await request.formData().catch(() => null);
  if (!form) return bad('Ogiltig förfrågan');

  // Honeypot: people never see this field, bots fill it in. Answer as if it worked.
  if (field(form.get('website'), 200)) return NextResponse.json({ ok: true });

  const a = {
    role: field(form.get('role'), 60),
    name: field(form.get('name'), 120),
    email: field(form.get('email'), 200).toLowerCase(),
    phone: field(form.get('phone'), 30),
    linkedin: field(form.get('linkedin'), 300),
    message: field(form.get('message'), 4000),
  };
  if (!ROLES.includes(a.role)) return bad('Okänd tjänst');
  if (!a.name || !a.email || !a.phone || !a.message) return bad('Fyll i alla obligatoriska fält');
  if (!EMAIL_RE.test(a.email)) return bad('Ogiltig e-postadress');
  if (!PHONE_RE.test(a.phone)) return bad('Ogiltigt telefonnummer');

  let cv: { filename: string; content: Buffer } | undefined;
  const file = form.get('cv');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_CV_BYTES) return bad('CV:t får vara högst 4 MB');
    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const type = CV_TYPES.find((t) => t.ext === ext);
    if (!type || !type.magic.every((b, i) => bytes[i] === b)) return bad('CV:t måste vara en PDF- eller Word-fil');
    const safeName = a.name.replace(/[^\p{L}\p{N} .-]/gu, '').trim() || 'sökande';
    cv = { filename: `CV ${safeName}.${ext}`, content: bytes };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('[ansokan] RESEND_API_KEY missing, application not sent');
    return bad(FAILED, 500);
  }
  const { error } = await new Resend(apiKey).emails.send({
    from: 'FleetOS Karriär <leads@fleetos.se>',
    to: RECIPIENTS,
    replyTo: a.email,
    subject: `Ansökan ${a.role.toLowerCase()}: ${a.name}`,
    text: [
      `Ny ansökan till tjänsten som ${a.role.toLowerCase()}.`,
      '',
      `Namn: ${a.name}`,
      `E-post: ${a.email}`,
      `Telefon: ${a.phone}`,
      a.linkedin ? `LinkedIn: ${a.linkedin}` : null,
      `CV: ${cv ? 'bifogat' : 'inget bifogat'}`,
      '',
      'Om sig själv:',
      a.message,
      '',
      'Svara på det här mejlet så går svaret direkt till den sökande.',
    ].filter((line) => line !== null).join('\n'),
    attachments: cv ? [cv] : undefined,
  }).catch((e) => ({ error: e }));
  if (error) {
    console.error('[ansokan] Failed to send application email:', error);
    return bad(FAILED, 500);
  }

  return NextResponse.json({ ok: true });
}
