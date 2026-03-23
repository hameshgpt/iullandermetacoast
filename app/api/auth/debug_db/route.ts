import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        pos: process.env.POSTGRES_URL?.substring(process.env.POSTGRES_URL.indexOf('@') + 1),
        dbu: process.env.DATABASE_URL?.substring(process.env.DATABASE_URL.indexOf('@') + 1)
    });
}
