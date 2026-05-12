import { CommunicationList } from '@/components/communications/CommunicationList';
import { EntityHeader } from '@/components/ui/entity-header';

export default function AgencyCommunicationsPage() {
    return (
        <div className="w-full space-y-6 fade-in">
            <EntityHeader 
                title="Agency Communications"
                subtitle="Organization timeline for all agent activities and interactions"
            />
            <div className="max-w-7xl mx-auto">
                <CommunicationList />
            </div>
        </div>
    );
}
