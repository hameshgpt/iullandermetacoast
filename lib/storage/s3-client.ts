import { S3Client } from '@aws-sdk/client-s3';

const isBuildPhase = process.env.npm_lifecycle_event === 'build' || process.argv.includes('build');

if (!isBuildPhase && (!process.env.AWS_REGION || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY)) {
    throw new Error('FATAL: AWS S3 credentials are missing from environment variables.');
}

export const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'build_dummy_key',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'build_dummy_secret',
    }
});
