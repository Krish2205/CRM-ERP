import { Download } from 'lucide-react';
import { downloadCsv } from '@/shared/lib/csv.js';

export default function CsvExportButton({ filename, rows, columns }) {
  return (
    <button type="button" onClick={() => downloadCsv(filename, rows, columns)} disabled={!rows?.length}
      className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label font-semibold text-ink-secondary disabled:opacity-50">
      <Download size={14} /> Export CSV
    </button>
  );
}
