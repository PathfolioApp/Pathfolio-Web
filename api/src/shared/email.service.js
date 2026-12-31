/**
 * Transactional email delivery via SMTP (nodemailer).
 *
 * Credentials come exclusively from environment variables; they are never
 * hardcoded and never sent to the frontend. When SMTP is not configured the
 * service reports `configured: false` so callers can degrade gracefully
 * (strict verification refuses to issue tokens instead of silently skipping).
 */
const path = require('node:path');
const fs = require('node:fs');
let transporter = null;
const BANNER_PATH = path.resolve(__dirname, '../../../frontend/public/email-banner.png');
const BANNER_CID = 'pathfolio-email-banner@pathfolio.potenfyr.in';

function bannerAttachment() {
  if (!fs.existsSync(BANNER_PATH)) return [];
  return [{
    filename: 'email-banner.png',
    path: BANNER_PATH,
    cid: BANNER_CID,
    contentDisposition: 'inline'
  }];
}

function resolvePublicOrigin(config) {
  const candidates = [config?.clientOrigin, ...(config?.clientOrigins || [])]
    .map(v => String(v || '').trim().replace(/\/$/, ''))
    .filter(v => v && !/sg1\.potenfyr\.in/i.test(v));
  return candidates.find(v => /pathfolio\.potenfyr\.in/i.test(v)) || candidates[0] || 'https://pathfolio.potenfyr.in';
}

function getTransporter(config) {
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.password }
    });
  }
  return transporter;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function renderEmailLayout({ eyebrow, title, greeting, bodyHtml, ctaLabel, ctaUrl, expiryNote, footerNote, bannerUrl }) {
  const safeHref = /^https?:\/\//i.test(String(ctaUrl || '').trim()) ? String(ctaUrl).trim() : '#';
  const safeUrl = escapeHtml(safeHref);
  const safeBanner = bannerUrl ? escapeHtml(bannerUrl) : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F3EC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D2420;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F3EC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #E4DFD3;border-radius:18px;overflow:hidden;box-shadow:0 10px 28px rgba(29,36,32,0.08);">
          <tr>
            <td style="background-color:#264E36;padding:0;">
              ${safeBanner ? `<img src="${safeBanner}" alt="PathfolioApp" width="580" style="display:block;width:100%;max-width:580px;height:auto;border:0;" />` : ''}
              <div style="padding:18px 32px;background-color:#264E36;">
                <span style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#FBF9F5;letter-spacing:-0.01em;">Pathfolio<span style="color:#A7C7B2;">App</span></span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#3F6E52;">${escapeHtml(eyebrow)}</p>
              <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:600;color:#1D2420;">${escapeHtml(title)}</h1>
              <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#34403A;">${escapeHtml(greeting)}</p>
              <div style="font-size:15px;line-height:1.6;color:#34403A;">${bodyHtml}</div>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:28px 0 22px;">
                <tr>
                  <td style="border-radius:10px;background-color:#264E36;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escapeHtml(ctaLabel)}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#5C6861;">${escapeHtml(expiryNote)}</p>
              <div style="padding:14px 16px;background-color:#FBF9F5;border:1px solid #EAE5D9;border-radius:10px;">
                <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#5C6861;">Button not working? Copy and paste this link:</p>
                <p style="margin:0;font-size:12px;line-height:1.45;word-break:break-all;color:#264E36;">${safeUrl}</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#FBF9F5;border-top:1px solid #EAE5D9;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6E7872;">${escapeHtml(footerNote)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const BLOCKED_EMAILS = new Set(['admin@kiit.ac.in']);

function assertEmailAllowed(to, config) {
  const normalized = String(to || '').trim().toLowerCase();
  if (BLOCKED_EMAILS.has(normalized) || (config?.bootstrapAdminEmail && normalized === config.bootstrapAdminEmail)) {
    throw Object.assign(new Error('Sending email to this address is disabled.'), { statusCode: 403 });
  }
}

class EmailService {
  isConfigured(config) { return Boolean(config?.smtp?.configured); }

  async sendPasswordResetEmail(config, { to, token }) {
    assertEmailAllowed(to, config);
    if (!this.isConfigured(config)) {
      const error = new Error('Email delivery is not configured.');
      error.statusCode = 503;
      throw error;
    }
    const origin = resolvePublicOrigin(config);
    const url = new URL('/reset-password', origin);
    url.hash = 'token=' + encodeURIComponent(token);
    const link = url.toString();
    const attachments = bannerAttachment();
    await getTransporter(config).sendMail({
      from: config.smtp.from || config.smtp.user,
      to,
      subject: 'Reset your PathfolioApp password',
      attachments,
      text: [
        'We received a request to reset your PathfolioApp password.',
        '',
        link,
        '',
        `This link is valid for ${config.passwordResetMinutes} minutes and works once.`,
        'If you did not request this reset, you can safely ignore this email.'
      ].join('\n'),
      html: renderEmailLayout({
        eyebrow: 'Account Security',
        title: 'Reset your password',
        greeting: 'Hello,',
        bodyHtml: '<p style="margin:0;">We received a request to reset the password for your PathfolioApp account. Click the button below to choose a new password.</p>',
        ctaLabel: 'Reset password',
        ctaUrl: link,
        bannerUrl: attachments.length ? `cid:${BANNER_CID}` : `${origin}/email-banner.png`,
        expiryNote: `This link expires in ${config.passwordResetMinutes} minute(s) and can only be used once.`,
        footerNote: 'If you did not request a password reset, you can safely ignore this email; your password will remain unchanged.'
      })
    });
  }

  async sendVerificationEmail(config, { to, rollNumber, token }) {
    assertEmailAllowed(to, config);
    if (!this.isConfigured(config)) {
      const error = new Error('Email delivery is not configured on the server.');
      error.statusCode = 503;
      throw error;
    }
    const from = config.smtp.from || config.smtp.user;
    const minutes = config.emailVerificationTokenTtlMinutes;
    const origin = resolvePublicOrigin(config);
    const url = `${origin}/verify-email?token=${encodeURIComponent(token)}`;
    const attachments = bannerAttachment();
    await getTransporter(config).sendMail({
      from,
      to,
      subject: 'Verify your PathfolioApp account',
      attachments,
      text: [
        'Welcome to PathfolioApp.',
        '',
        `Confirm this email address belongs to roll number ${rollNumber} by opening the link below.`,
        `The link expires in ${minutes} minute(s).`,
        '',
        url,
        '',
        'If you did not start this registration, you can ignore this email.'
      ].join('\n'),
      html: renderEmailLayout({
        eyebrow: 'Institutional Verification',
        title: 'Verify your PathfolioApp account',
        greeting: 'Welcome to PathfolioApp,',
        bodyHtml: `<p style="margin:0;">Confirm that this email address belongs to roll number <strong>${escapeHtml(rollNumber)}</strong> to finish creating your student profile.</p>`,
        ctaLabel: 'Verify my email',
        ctaUrl: url,
        bannerUrl: attachments.length ? `cid:${BANNER_CID}` : `${origin}/email-banner.png`,
        expiryNote: `This verification link expires in ${minutes} minute(s).`,
        footerNote: 'If you did not start this registration, you can safely ignore this email.'
      })
    });
    return { sent: true, url };
  }

  async sendEmailSignInLinkEmail(config, { to, link }) {
    assertEmailAllowed(to, config);
    if (!this.isConfigured(config)) {
      const error = new Error('Email delivery is not configured on the server.');
      error.statusCode = 503;
      throw error;
    }
    const origin = resolvePublicOrigin(config);
    const attachments = bannerAttachment();
    await getTransporter(config).sendMail({
      from: config.smtp.from || config.smtp.user,
      to,
      subject: 'Sign in to PathfolioApp',
      attachments,
      text: [
        'Hello,',
        '',
        `Use this secure link to sign in to PathfolioApp as ${to}:`,
        '',
        link,
        '',
        'If you did not request this link, you can safely ignore this email.'
      ].join('\n'),
      html: renderEmailLayout({
        eyebrow: 'Passwordless Sign-In',
        title: 'Sign in to PathfolioApp',
        greeting: 'Hello,',
        bodyHtml: `<p style="margin:0;">Tap the button below to sign in to your PathfolioApp account (<strong>${escapeHtml(to)}</strong>) without entering a password.</p>`,
        ctaLabel: 'Sign in to PathfolioApp',
        ctaUrl: link,
        bannerUrl: attachments.length ? `cid:${BANNER_CID}` : `${origin}/email-banner.png`,
        expiryNote: 'This sign-in link expires in 5 minutes and can only be used once.',
        footerNote: 'If you did not request this sign-in link, you can safely ignore this email.'
      })
    });
  }
}

module.exports = new EmailService();
