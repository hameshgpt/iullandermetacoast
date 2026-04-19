import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    return NextResponse.json({ error: 'Endpoint removed for production safety' }, { status: 404 });
}
