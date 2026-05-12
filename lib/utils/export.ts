export function exportToCsv(filename: string, rows: any[]) {
    if (!rows || !rows.length) {
        return;
    }

    let exportRows = rows;
    if (rows.length > 5000) {
        exportRows = rows.slice(0, 5000);
        alert("Export limited to first 5,000 rows.");
    }

    const separator = ',';
    const keys = Object.keys(exportRows[0]);
    
    const csvContent = [
        keys.join(separator),
        ...exportRows.map(row => {
            return keys.map(k => {
                let cell = row[k] === null || row[k] === undefined ? '' : row[k];
                if (cell instanceof Date) {
                    cell = cell.toISOString();
                } else {
                    cell = cell.toString().replace(/"/g, '""');
                    if (cell.search(/("|,|\n)/g) >= 0) {
                        cell = `"${cell}"`;
                    }
                }
                return cell;
            }).join(separator);
        })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}
