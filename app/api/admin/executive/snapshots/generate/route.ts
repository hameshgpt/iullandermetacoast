import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExecutiveCommandCenterService } from '@/lib/services/executive-command-center.service';

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Forbidden. Executive snapshot generation is restricted to Admin/Ops.' }, { status: 403 });
        }

        // Generate snapshots
        // The service internally defaults to NY timezone for the snapshot date if not provided.
        const result = await ExecutiveCommandCenterService.generateExecutiveSnapshots();
        
        return NextResponse.json({ 
            success: true, 
            message: 'Executive snapshots generated successfully',
            snapshot_date: result.snapshotDate
        });
    } catch (error: any) {
        console.error('Error generating executive snapshots:', error);
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
    }
}
