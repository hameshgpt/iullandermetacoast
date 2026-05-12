import { pool } from '@/lib/db/pool';
import { JobType, JobQueueService } from './job-queue.service';
import { processExternalDeliverySafe } from './notifications.service';
import { sendExternalOperationalAlert, sendOnboardingEmail } from './email.service';
import { CommunicationService } from './communication.service';
import { emitNotification } from './notification.service';

export async function processJob(job: any) {
    const { job_type, payload } = job;
    
    switch (job_type as JobType) {
        case 'SEND_NOTIFICATION':
            if (!payload.notificationId || !payload.userId || !payload.title || !payload.message) {
                throw new Error('Malformed SEND_NOTIFICATION payload');
            }
            if (payload.crash) throw new Error('Simulated Crash natively');
            await processExternalDeliverySafe(
                null, 
                payload.notificationId, 
                payload.userId, 
                payload.title, 
                payload.message
            );
            return { delivered: true, notificationId: payload.notificationId, userId: payload.userId };

        case 'SEND_EMAIL': {
            if (!payload.type || !payload.to || !payload.subject || !payload.text || !payload.html) {
                throw new Error('Malformed SEND_EMAIL payload');
            }
            
            if (payload.metadata?.digestDeliveryLogId) {
                await pool.query(`UPDATE digest_delivery_log SET status = 'SENDING' WHERE id = $1`, [payload.metadata.digestDeliveryLogId]);
            }

            let info: any = false;
            try {
                if (payload.type === 'ONBOARDING') {
                    info = await sendOnboardingEmail({ to: payload.to, subject: payload.subject, text: payload.text, html: payload.html });
                } else if (payload.type === 'OPERATIONAL') {
                    info = await sendExternalOperationalAlert({ to: payload.to, subject: payload.subject, text: payload.text, html: payload.html });
                } else {
                    throw new Error(`Unsupported email type: ${payload.type}`);
                }
                
                if (!info) throw new Error('SMTP Delivery Failed natively');

                if (payload.metadata?.digestDeliveryLogId) {
                    await pool.query(`UPDATE digest_delivery_log SET status = 'SENT', sent_at = NOW() WHERE id = $1`, [payload.metadata.digestDeliveryLogId]);
                }

                return { delivered: true, recipient: payload.to, emailType: payload.type, downstreamLogId: payload.metadata?.digestDeliveryLogId || null, smtp_info: info };
            } catch (err: any) {
                if (payload.metadata?.digestDeliveryLogId) {
                    await pool.query(`UPDATE digest_delivery_log SET status = 'FAILED' WHERE id = $1`, [payload.metadata.digestDeliveryLogId]);
                }
                throw err;
            }
        }

        case 'RUN_DIGEST': {
            if (!payload.userId || !payload.targetDate) {
                throw new Error('Malformed RUN_DIGEST payload');
            }
            
            const { userId, role, organizationId, orgName, targetDate } = payload;
            
            // Generate metrics
            let globalDeals = 0;
            let globalPremium = 0;
            let globalComm = 0;
            
            if (role === 'ADMIN' || role === 'OPS') {
                const { rows } = await pool.query(`
                    SELECT 
                        COUNT(a.id) as sold_deals,
                        SUM(a.annual_premium) as premium
                    FROM applications a
                    WHERE a.status = 'APPROVED' 
                      AND a.submission_date >= $1::date - interval '1 day'
                      AND a.submission_date < $1::date
                `, [targetDate]);
                globalDeals = Number(rows[0]?.sold_deals || 0);
                globalPremium = Number(rows[0]?.premium || 0);
                
                const { rows: cRows } = await pool.query(`
                    SELECT SUM(pc.agency_gross_commission) as gross_comm
                    FROM policy_commissions pc
                    WHERE pc.created_at >= $1::date - interval '1 day'
                      AND pc.created_at < $1::date
                `, [targetDate]);
                globalComm = Number(cRows[0]?.gross_comm || 0);
            } else if (organizationId) {
                const { rows } = await pool.query(`
                    SELECT 
                        COUNT(a.id) as sold_deals,
                        SUM(a.annual_premium) as premium
                    FROM applications a
                    JOIN policies p ON p.application_id = a.id
                    JOIN users u ON p.agent_id = u.id
                    JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                    WHERE a.status = 'APPROVED' 
                      AND a.submission_date >= $1::date - interval '1 day'
                      AND a.submission_date < $1::date
                      AND om.organization_id = $2
                `, [targetDate, organizationId]);
                globalDeals = Number(rows[0]?.sold_deals || 0);
                globalPremium = Number(rows[0]?.premium || 0);
                
                const { rows: cRows } = await pool.query(`
                    SELECT SUM(pc.agency_gross_commission) as gross_comm
                    FROM policy_commissions pc
                    WHERE pc.created_at >= $1::date - interval '1 day'
                      AND pc.created_at < $1::date
                      AND pc.organization_id = $2
                `, [targetDate, organizationId]);
                globalComm = Number(cRows[0]?.gross_comm || 0);
            }

            if (globalDeals === 0 && globalComm === 0) {
                return { skipped: true, reason: 'No activity for digest' };
            }

            const title = (role === 'ADMIN' || role === 'OPS') ? 'Global Daily Digest' : `${orgName} Daily Digest`;
            const message = `Yesterday: ${globalDeals} sold deals, $${globalPremium.toFixed(2)} premium, $${globalComm.toFixed(2)} gross commission.`;

            // Deliver
            const { rows: uRows } = await pool.query(`SELECT email, first_name FROM users WHERE id = $1`, [userId]);
            if (uRows.length === 0) throw new Error('User not found');
            const user = uRows[0];

            const channels = ['IN_APP', 'EMAIL'];
            const deliveredTo = [];
            for (const channel of channels) {
                let logId;
                const { rows: inserted } = await pool.query(`
                    INSERT INTO digest_delivery_log (digest_date, digest_type, user_id, organization_id, delivery_channel, status)
                    VALUES ($1::date, 'DAILY_SUMMARY', $2, $3, $4, 'PENDING')
                    ON CONFLICT (digest_date, digest_type, user_id, COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'), delivery_channel) DO NOTHING
                    RETURNING id
                `, [targetDate, userId, organizationId || null, channel]);

                if (inserted.length > 0) {
                    logId = inserted[0].id;
                } else {
                    // Phase 21.2 Fix: Advanced orphan recovery during RUN_DIGEST execution or manual retry
                    const { rows: existing } = await pool.query(`
                        SELECT id, status FROM digest_delivery_log 
                        WHERE digest_date = $1::date AND digest_type = 'DAILY_SUMMARY' AND user_id = $2 
                          AND COALESCE(organization_id, '00000000-0000-0000-0000-000000000000') = COALESCE($3, '00000000-0000-0000-0000-000000000000')
                          AND delivery_channel = $4
                    `, [targetDate, userId, organizationId || null, channel]);
                    
                    if (existing.length === 0) continue;
                    
                    if (existing[0].status === 'SENT') {
                        // Do not touch rows that genuinely completed successfully
                        continue;
                    }
                    
                    logId = existing[0].id;

                    // Ensure there is no active job controlling this delivery
                    const { rows: liveJobs } = await pool.query(`
                        SELECT id FROM job_queue 
                        WHERE job_type = 'SEND_EMAIL' 
                          AND payload->'metadata'->>'digestDeliveryLogId' = $1
                          AND status IN ('PENDING', 'RUNNING')
                    `, [logId]);
                    
                    if (liveJobs.length > 0) {
                        // Job is alive and downstream will handle it. We skip to avoid duplicate queuing.
                        continue;
                    }
                }

                if (channel === 'IN_APP') {
                    await emitNotification({
                        user_id: userId,
                        type: 'DIGEST',
                        category: 'SYSTEM',
                        signal: 'INFO',
                        title,
                        message,
                        link_target: '/dashboard'
                    }, null);
                    await pool.query(`UPDATE digest_delivery_log SET status = 'SENT', sent_at = NOW() WHERE id = $1`, [logId]);
                    deliveredTo.push('IN_APP');
                } else if (channel === 'EMAIL') {
                    // Enqueue SEND_EMAIL first. If it fails, the row remains PENDING and retry is safe.
                    await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                        type: 'OPERATIONAL',
                        to: user.email,
                        subject: `Meta Coast Financial: ${title}`,
                        text: `Hello ${user.first_name},\n\n${message}\n\nView full details in your dashboard.`,
                        html: `<p>Hello ${user.first_name},</p><p><strong>${message}</strong></p><p><a href="https://metacoastfinancial.com/dashboard">View Dashboard</a></p>`,
                        metadata: { digestDeliveryLogId: logId }
                    }, `DIGEST_EMAIL_${userId}_${targetDate}`);
                    
                    // Only update to QUEUED explicitly after successful enqueue
                    await pool.query(`UPDATE digest_delivery_log SET status = 'QUEUED' WHERE id = $1`, [logId]);
                    deliveredTo.push('EMAIL');
                }
            }

            return { generated: true, title, deliveredTo };
        }

        case 'GENERATE_COMMUNICATION_DRAFT': {
            if (!payload.organizationId || !payload.actorId || !payload.entityType || !payload.entityId || !payload.actionPayload) {
                throw new Error('Malformed GENERATE_COMMUNICATION_DRAFT payload: missing explicit entityType or entityId');
            }
            
            const { organizationId, actorId, entityType, entityId, actionPayload } = payload;
            let subjectStr = actionPayload.subject || 'Follow up draft';
            let bodyStr = actionPayload.body || '';

            if (actionPayload.template_id) {
                const { rows: tmplRows } = await pool.query('SELECT subject_template, body_template FROM communication_templates WHERE id = $1', [actionPayload.template_id]);
                if (tmplRows.length > 0) {
                    const t = tmplRows[0];
                    const vars = { entity_id: entityId };
                    if (t.subject_template) subjectStr = CommunicationService.renderTemplate(t.subject_template, vars);
                    if (t.body_template) bodyStr = CommunicationService.renderTemplate(t.body_template, vars);
                }
            }

            const comm = await CommunicationService.logCommunication({
                organization_id: organizationId,
                created_by_user_id: actorId,
                communication_type: actionPayload.communication_type || 'EMAIL',
                direction: 'OUTBOUND',
                status: 'DRAFT',
                subject: subjectStr,
                body: bodyStr,
                links: [{ type: entityType, id: entityId }],
                metadata: { machine_generated: true, trigger_source: 'AUTOMATION_OR_SEQUENCE' }
            });

            return { created: true, communication_id: comm.id, linkedEntity: { type: entityType, id: entityId } };
        }

        default:
            throw new Error(`Unmapped job_type natively restricted by whitelist: ${job_type}`);
    }
}
