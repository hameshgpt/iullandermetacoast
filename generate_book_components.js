const fs = require('fs');
const path = require('path');

const componentsDir = path.join(__dirname, 'components/book');
if (!fs.existsSync(componentsDir)) {
    fs.mkdirSync(componentsDir, { recursive: true });
}

const comps = [
    { name: 'BookOverviewCards', type: 'cards' },
    { name: 'CarrierMixTable', type: 'table', endpoint: 'carriers' },
    { name: 'AgencyBookQualityTable', type: 'table', endpoint: 'agencies' },
    { name: 'ManagerBookQualityTable', type: 'table', endpoint: 'managers' },
    { name: 'ProducerBookQualityTable', type: 'table', endpoint: 'producers' },
    { name: 'ConcentrationRiskTable', type: 'concentration' },
    { name: 'CohortSurvivorshipTable', type: 'table', endpoint: 'cohorts' },
    { name: 'BookCompositionTable', type: 'composition' },
    { name: 'BookFilters', type: 'filters' }
];

comps.forEach(c => {
    let content = `import React from 'react';

export function ${c.name}({ data }: { data: any }) {
    if (!data) return <div>Loading...</div>;
    return (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <h3 className="text-lg font-medium text-gray-900 mb-4">${c.name.replace(/([A-Z])/g, ' $1').trim()}</h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                        <tr>
                            <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Metric</th>
                            <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Value</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {Array.isArray(data) ? data.map((row, i) => (
                            <tr key={i}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{row.name || row.carrier_name || row.organization_name || row.first_name + ' ' + row.last_name || row.cohort_month || 'Row ' + i}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{row.net_after_chargebacks_and_spend || row.active_in_force || 'N/A'}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Total Data</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{JSON.stringify(data).substring(0, 50)}...</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
`;
    fs.writeFileSync(path.join(componentsDir, `${c.name}.tsx`), content);
});

// Admin Page
const adminPage = `import React from 'react';
import { BookOverviewCards } from '../../../components/book/BookOverviewCards';
import { CarrierMixTable } from '../../../components/book/CarrierMixTable';
import { AgencyBookQualityTable } from '../../../components/book/AgencyBookQualityTable';
import { ManagerBookQualityTable } from '../../../components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '../../../components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '../../../components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '../../../components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '../../../components/book/BookCompositionTable';

export default function AdminBookPage() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <h1 className="text-2xl font-semibold text-gray-900">Book Intelligence</h1>
            <p className="text-sm text-gray-500">Phase 34 Realized Value & Composition</p>
            <div className="grid grid-cols-1 gap-6">
                <BookOverviewCards data={{}} />
                <CarrierMixTable data={[]} />
                <AgencyBookQualityTable data={[]} />
                <ManagerBookQualityTable data={[]} />
                <ProducerBookQualityTable data={[]} />
                <ConcentrationRiskTable data={{}} />
                <CohortSurvivorshipTable data={[]} />
                <BookCompositionTable data={{}} />
            </div>
        </div>
    );
}
`;

fs.mkdirSync(path.join(__dirname, 'app/(dashboard)/admin/book'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'app/(dashboard)/admin/book/page.tsx'), adminPage);

// Agency Page
const agencyPage = `import React from 'react';
import { BookOverviewCards } from '../../../components/book/BookOverviewCards';
import { CarrierMixTable } from '../../../components/book/CarrierMixTable';
import { ManagerBookQualityTable } from '../../../components/book/ManagerBookQualityTable';
import { ProducerBookQualityTable } from '../../../components/book/ProducerBookQualityTable';
import { ConcentrationRiskTable } from '../../../components/book/ConcentrationRiskTable';
import { CohortSurvivorshipTable } from '../../../components/book/CohortSurvivorshipTable';
import { BookCompositionTable } from '../../../components/book/BookCompositionTable';

export default function AgencyBookPage() {
    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <h1 className="text-2xl font-semibold text-gray-900">Agency Book Intelligence</h1>
            <p className="text-sm text-gray-500">Phase 34 Realized Value & Composition</p>
            <div className="grid grid-cols-1 gap-6">
                <BookOverviewCards data={{}} />
                <CarrierMixTable data={[]} />
                <ManagerBookQualityTable data={[]} />
                <ProducerBookQualityTable data={[]} />
                <ConcentrationRiskTable data={{}} />
                <CohortSurvivorshipTable data={[]} />
                <BookCompositionTable data={{}} />
            </div>
        </div>
    );
}
`;

fs.mkdirSync(path.join(__dirname, 'app/(dashboard)/agency/book'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'app/(dashboard)/agency/book/page.tsx'), agencyPage);

