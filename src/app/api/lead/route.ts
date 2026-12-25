import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { Resend } from 'resend';
import { formatLeadSource } from '@/lib/attribution';
import { LEAD_FROM, LEAD_RECIPIENTS } from '@/lib/leads';
import { TRAINING_LEAD_TYPE } from '@/lib/truck-training/request';
import { receiveTrainingLead } from './training';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d\s\-()]{6,20}$/;

export async function POST(request: NextRequest) {
  // Rate limit: 5 submissions per 10 minutes per IP
  const ip = getClientIp(request);
  if (!await rateLimit(`lead:${ip}`, 5, 600_000)) {
    return NextResponse.json({ error: 'För många försök. Försök igen senare.' }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: 'Ogiltig förfrågan' }, { status: 400 });

    // Quote requests for truck training (/truckutbildning) have their own fields.
    if (body.type === TRAINING_LEAD_TYPE) return await receiveTrainingLead(body);

    const { name, company, email, phone, machines, message, interest, product, source } = body;
    const wantsTrial = interest === 'testperiod';
    const wantsTools = product === 'verktyg';

    if (!name || !company || !email || !phone) {
      return NextResponse.json({ error: 'Obligatoriska fält saknas' }, { status: 400 });
    }

    // Validate formats
    if (!EMAIL_RE.test(String(email))) {
      return NextResponse.json({ error: 'Ogiltig e-postadress' }, { status: 400 });
    }
    if (!PHONE_RE.test(String(phone))) {
      return NextResponse.json({ error: 'Ogiltigt telefonnummer' }, { status: 400 });
    }

    // Sanitize string lengths
    const sanitized = {
      name:     String(name).slice(0, 120),
      company:  String(company).slice(0, 200),
      email:    String(email).slice(0, 200).toLowerCase(),
      phone:    String(phone).slice(0, 30),
      machines: machines ? String(machines).slice(0, 500) : '',
      // The leads table has no columns for them, so product and trial are noted first in the
      // message, and where the lead came from last ("Källa: …", see lib/attribution).
      message:  [
        wantsTools ? 'Produkt: FleetOS Verktyg (verktygshantering)' : null,
        wantsTrial ? 'Önskar: testperiod' : null,
        message ? String(message).slice(0, 2000) : null,
        formatLeadSource(source) || null,
      ].filter(Boolean).join('\n\n'),
    };

    const admin = createAdminClient();
    const { error } = await admin.from('leads').insert(sanitized);

    if (error) {
      return NextResponse.json({ error: 'Kunde inte spara förfrågan' }, { status: 500 });
    }

    // Lead is saved regardless of whether the notification email goes out.
    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      const resend = new Resend(apiKey);
      const { error: emailError } = await resend.emails.send({
        from: LEAD_FROM,
        to: LEAD_RECIPIENTS,
        replyTo: sanitized.email,
        subject: `Ny lead${wantsTools ? ' (verktyg)' : ''}${wantsTrial ? ' (testperiod)' : ''}: ${sanitized.company} (${sanitized.name})`,
        text: [
          `Namn: ${sanitized.name}`,
          `Företag: ${sanitized.company}`,
          `E-post: ${sanitized.email}`,
          `Telefon: ${sanitized.phone}`,
          sanitized.machines ? `${wantsTools ? 'Antal verktyg' : 'Antal maskiner'}: ${sanitized.machines}` : null,
          '',
          sanitized.message || '(inget meddelande)',
        ].filter((line) => line !== null).join('\n'),
      }).catch((e) => ({ error: e }));
      if (emailError) console.error('[lead] Failed to send notification email:', emailError);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Något gick fel' }, { status: 500 });
  }
}
