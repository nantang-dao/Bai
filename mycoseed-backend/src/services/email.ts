/**
 * Resend 邮件验证码。无 RESEND_KEY 时 mock log（对齐 SMS）。
 */

const resendKey = process.env.RESEND_KEY
const resendFrom = process.env.RESEND_FROM || 'BAI <onboarding@resend.dev>'

export const sendEmailCode = async (email: string, code: string): Promise<void> => {
  if (!resendKey) {
    console.log(`[Mock Email] Sending code ${code} to ${email}`)
    return
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: resendFrom,
      to: [email],
      subject: 'BAI 登录验证码',
      text: `您的 BAI 登录验证码是 ${code}，15 分钟内有效。`,
      html: `<p>您的 BAI 登录验证码是 <strong>${code}</strong>，15 分钟内有效。</p>`,
    }),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    console.error('Resend email failed:', response.status, body)
    throw new Error(`Failed to send email: ${response.status}`)
  }
}
