import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  // META CAPI conversion events have been shifted securely to native server-side triggers 
  // tied directly to database validations (`public/apply/route.ts`). 
  // This proxy is disabled to prevent unauthenticated event spam.
  return NextResponse.json({ error: 'Endpoint removed for security.' }, { status: 410 });
}
