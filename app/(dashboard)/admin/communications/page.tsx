import { CommunicationList } from '@/components/communications/CommunicationList';
import { EntityHeader } from '@/components/ui/entity-header';

export default function AdminCommunicationsPage() {
    return (
        <div className="w-full space-y-6 fade-in">
            <EntityHeader 
                title="Global Communications Log"
                subtitle="Cross-agency audit trail of all outreach and internal notes"
            />
            <div className="max-w-7xl mx-auto">
                <CommunicationList />
            </div>
        </div>
    );
}
