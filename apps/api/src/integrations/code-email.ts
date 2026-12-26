import { colors, t, type Locale } from '@pointme/shared';

export interface Letter { subject: string; text: string; html: string }

/** The sign-in email. Tables and inline styles, because mail apps ignore almost everything else. No pictures and no links: a code email never needs a click. */
export function codeEmail(locale: Locale, code: string): Letter {
  const w = (key: Parameters<typeof t>[1]) => t(locale, key, { code });
  const text = `${w('mailCodeTitle')}\n\n${code}\n\n${w('mailCodeExpires')}\n${w('mailCodeNever')}\n\n${w('mailCodeIgnore')}\n\nPointMe. ${w('tagline')}`;
  const p = (body: string, style = '') => `<p style="margin:0 0 12px;font-size:16px;line-height:24px;color:${colors.slate};${style}">${body}</p>`;
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${w('mailCodeTitle')}</title></head>
<body style="margin:0;padding:0;background:${colors.mist};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${w('mailCodeExpires')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:${colors.white};border-radius:20px"><tr><td style="padding:32px">
<p style="margin:0 0 28px;font-size:22px;font-weight:800;color:${colors.pine}">PointMe</p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:30px;color:${colors.ink}">${w('mailCodeTitle')}</h1>
<p style="margin:0 0 20px;padding:18px 0;background:${colors.hivisSoft};border-radius:14px;text-align:center;font-size:34px;line-height:40px;font-weight:800;letter-spacing:8px;color:${colors.pine}">${code}</p>
${p(w('mailCodeExpires'))}${p(w('mailCodeNever'))}${p(w('mailCodeIgnore'), 'font-size:14px;line-height:20px;margin-bottom:0')}
</td></tr></table>
<p style="margin:20px 0 0;font-size:13px;color:${colors.slate}">${w('tagline')}</p>
</td></tr></table></body></html>`;
  return { subject: w('mailCodeSubject'), text, html };
}
