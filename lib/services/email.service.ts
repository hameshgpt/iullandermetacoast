import nodemailer from 'nodemailer';

interface SendExternalEmailParams {
    to: string;
    subject: string;
    text: string;
    html: string;
}

export async function sendExternalOperationalAlert({ to, subject, text, html }: SendExternalEmailParams): Promise<boolean> {
    // 1. Establish securely extracted SMTP definitions protecting credentials properly
    const host = process.env.SMTP_HOST || 'smtp.office365.com';
    const port = parseInt(process.env.SMTP_PORT || '587');
    const user = process.env.SMTP_USER || 'system@metacoastfinancial.com';
    const pass = process.env.SMTP_PASS || '';

    // If development environment omits pass, gracefully bypass preventing hard crashes natively
    if (!pass) {
        console.log(`[SMTP DEV BYPASS] Suppressed External Email to: ${to} | Subject: ${subject}`);
        return true; // Simulate pass in dev
    }

    try {
        const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: {
                user,
                pass
            }
        });

        await transporter.sendMail({
            from: `"Meta Coast Operations" <${user}>`,
            to,
            subject,
            text,
            html
        });

        return true;
    } catch (error) {
        console.error(`[SMTP EXTERNAL FAILURE] Failed delivering alert to ${to}:`, error);
        return false;
    }
}
