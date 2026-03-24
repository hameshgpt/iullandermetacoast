import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        hasPostgres: !!process.env.POSTGRES_URL,
        hasDatabase: !!process.env.DATABASE_URL,
        postgresLen: process.env.POSTGRES_URL?.length || 0,
        databaseLen: process.env.DATABASE_URL?.length || 0,
    });
}
