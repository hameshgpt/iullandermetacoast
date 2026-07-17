# Life Republic CRM Sandbox Setup

This branch is the isolated development playground for Life Republic.

## Protected branch

- Repository: `cerberus100/iullandermetacoast`
- Branch: `sandbox`
- Do not merge into `main` unless a change has been reviewed and approved.

## Required deployment isolation

Create a separate Vercel project for this branch. Do not reuse the production project.

Set the Git production branch for the sandbox Vercel project to:

```text
sandbox
```

Set this environment variable for Preview, Development, and Production in the sandbox project:

```text
NEXT_PUBLIC_APP_ENV=sandbox
```

This enables the visible sandbox warning banner, disables Meta Pixel and Vercel Analytics, and prevents search engine indexing.

## Data isolation

The sandbox must use separate test resources:

- Test PostgreSQL database
- Test S3 bucket
- Test email service or sandbox inbox
- Test API and webhook credentials
- Test Nextiva import files
- Fake client and policy records only

Never copy production database credentials or a production `.env` file into this project.

## Recommended Vercel setup

1. In Vercel, choose **Add New > Project**.
2. Import `cerberus100/iullandermetacoast`.
3. Name the project `life-republic-crm-sandbox`.
4. Open **Settings > Git** and set the production branch to `sandbox`.
5. Open **Settings > Environment Variables**.
6. Add `NEXT_PUBLIC_APP_ENV=sandbox`.
7. Add only test credentials for the database, storage, email, APIs, and webhooks.
8. Deploy and verify the blue sandbox banner appears at the top of every page.

## Safety check before testing

Do not enter real customer information until all environment variables have been checked and confirmed to point to test systems.
