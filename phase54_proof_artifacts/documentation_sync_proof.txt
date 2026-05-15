# Master Admin Operator Guide

## Agency Onboarding (Phase 54 Hardened Flow)

The onboarding of a new agency is a strict, sequential process managed entirely from the Agency Management portal. 

1. **Create Organization**
   - Navigate to **Agency Management** and create the new organization profile.
2. **Use Agency Overview Setup Checklist**
   - Click into the newly created agency. The **Overview** tab displays a real-time setup checklist. Use this as your source of truth for the onboarding status.
3. **Apply Agency Comp Schedule**
   - Switch to the **Agency Comp Schedule** tab.
   - Select the agreed-upon FFL Contract Level (ranging from Level 65 to 145).
   - Click **Apply FFL Comp Grid** to bulk-populate the agency's maximum compensation caps by carrier and product.
4. **Send Agency Owner Invite**
   - Return to the **Overview** tab.
   - Use the **Invite Agency Owner** form to provision the primary organizational administrator. This utilizes the production SES delivery system.
5. **Verify SES Acceptance**
   - Monitor the invite status on the Overview tab. Once the owner accepts the email invitation and creates their credentials, the status will update from PENDING to ACCEPTED.

## The Rule of Isolation

Platform-level identities and agency-level identities are strictly isolated to prevent security and compensation anomalies.

1. **Never Provision Downline Roles Globally**
   - Master Admins must **never** provision managers or agents from the global User Management page.
2. **Global User Management**
   - The global User Management page (`/admin/users`) is strictly restricted for managing `OPS` and `ADMIN` roles only. 
3. **Agency Structure**
   - All agency structure (owners, managers, agents) and compensation rules must be built and managed from within that specific agency's portal in **Agency Management**.
