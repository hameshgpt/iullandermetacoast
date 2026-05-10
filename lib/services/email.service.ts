import nodemailer from 'nodemailer';

interface SendExternalEmailParams {
    to: string;
    subject: string;
    text: string;
    html: string;
}

export async function sendExternalOperationalAlert({ to, subject, text, html }: SendExternalEmailParams): Promise<any> {
    // 1. Establish securely extracted SMTP definitions protecting credentials properly
    const host = process.env.SMTP_HOST || 'email-smtp.us-east-1.amazonaws.com';
    const port = parseInt(process.env.SMTP_PORT || '587');
    const authUser = process.env.SMTP_USER || '';
    const pass = process.env.SMTP_PASS || '';
    const fromEmail = process.env.SMTP_FROM || 'no-reply@metacoastfinancial.com';

    // If development environment omits pass, gracefully bypass preventing hard crashes natively
    if (!pass) {
        console.log(`[SMTP DEV BYPASS] Suppressed External Email to: ${to} | Subject: ${subject}`);
        return { messageId: 'dev_bypass', accepted: [to], response: 'DEV_BYPASS' }; // Simulate pass in dev
    }

    try {
        const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: {
                user: authUser,
                pass
            }
        });

        const info = await transporter.sendMail({
            from: `"Meta Coast Operations" <${fromEmail}>`,
            to,
            subject,
            text,
            html
        });

        return info;
    } catch (error) {
        console.error(`[SMTP EXTERNAL FAILURE] Failed delivering alert to ${to}:`, error);
        return false;
    }
}

export async function sendOnboardingEmail({ to, subject, text, html }: SendExternalEmailParams): Promise<any> {
    const host = process.env.SMTP_HOST || 'email-smtp.us-east-1.amazonaws.com';
    const port = parseInt(process.env.SMTP_PORT || '587');
    const authUser = process.env.SMTP_USER || '';
    const pass = process.env.SMTP_PASS || '';
    const fromEmail = process.env.SMTP_FROM || 'no-reply@metacoastfinancial.com';

    if (!pass) {
        console.log(`[SMTP DEV BYPASS] Suppressed Onboarding Email to: ${to} | Subject: ${subject}`);
        return { messageId: 'dev_bypass', accepted: [to], response: 'DEV_BYPASS' }; 
    }

    try {
        const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: {
                user: authUser,
                pass
            }
        });

        const info = await transporter.sendMail({
            from: `"Meta Coast Onboarding" <${fromEmail}>`,
            to,
            subject,
            text,
            html
        });

        return info;
    } catch (error) {
        console.error(`[SMTP ONBOARDING FAILURE] Failed delivering onboarding email to ${to}:`, error);
        return false;
    }
}
