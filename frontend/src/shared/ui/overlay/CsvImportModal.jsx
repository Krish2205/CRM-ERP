import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileUp } from 'lucide-react';
import api from '@/shared/api/httpClient.js';
import Modal from '@/shared/ui/overlay/Modal.jsx';
import { downloadCsv, parseCsv } from '@/shared/lib/csv.js';
import { showError } from '@/shared/lib/errors.js';

const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function CsvImportModal({ isOpen, onClose, entityType, title, fields, onComplete }) {
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [sourceRows, setSourceRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [error, setError] = useState('');
  const [job, setJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const mappedRows = useMemo(() => sourceRows.map((cells) => Object.fromEntries(
    fields.map((field) => {
      const headerIndex = headers.indexOf(mapping[field.key]);
      return [field.key, headerIndex >= 0 ? String(cells[headerIndex] ?? '').trim() : ''];
    }),
  )), [sourceRows, headers, mapping, fields]);
  const missingRequiredFields = fields.filter((field) => field.required && !mapping[field.key]);

  const loadFile = async (file) => {
    setError('');
    setJob(null);
    if (!file) return;
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error('CSV needs a header row and at least one data row.');
      const nextHeaders = rows[0].map((header) => header.trim());
      if (nextHeaders.some((header) => !header)) throw new Error('Every CSV column needs a header.');
      const dataRows = rows.slice(1);
      if (dataRows.length > 1000) throw new Error('Import up to 1,000 rows per job. Split larger files into smaller batches.');
      const nextMapping = {};
      for (const field of fields) {
        const aliases = [field.key, field.label, ...(field.aliases || [])].map(normalize);
        const match = nextHeaders.find((header) => aliases.includes(normalize(header)));
        nextMapping[field.key] = match || '';
      }
      setFileName(file.name);
      setHeaders(nextHeaders);
      setSourceRows(dataRows);
      setMapping(nextMapping);
    } catch (parseError) {
      setError(parseError.message || 'Could not read this CSV file.');
      setHeaders([]);
      setSourceRows([]);
      setMapping({});
    }
  };

  const runImport = async () => {
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post('/api/v1/data/imports', { entity_type: entityType, rows: mappedRows });
      let currentJob = response.data;
      setJob(currentJob);
      while (currentJob.status === 'queued' || currentJob.status === 'running') {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
        const updated = await api.get(`/api/v1/data/imports/${currentJob.id}`);
        currentJob = updated.data;
        setJob(currentJob);
      }
      if (currentJob.status === 'failed') throw new Error('Import job failed before it could finish.');
      onComplete?.();
    } catch (importError) {
      setError(importError.message || 'Import could not be started.');
      showError(importError, 'Import failed');
    } finally {
      setSubmitting(false);
    }
  };

  const retryFailedRows = async () => {
    const failedRows = (job?.results || []).filter((result) => result.status === 'error' && result.source_row).map((result) => result.source_row);
    if (!failedRows.length) return;
    setJob(null);
    setSourceRows(failedRows);
    await startRows(failedRows);
  };

  const startRows = async (rows) => {
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post('/api/v1/data/imports', { entity_type: entityType, rows });
      let currentJob = response.data;
      setJob(currentJob);
      while (currentJob.status === 'queued' || currentJob.status === 'running') {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
        const updated = await api.get(`/api/v1/data/imports/${currentJob.id}`);
        currentJob = updated.data;
        setJob(currentJob);
      }
      if (currentJob.status === 'failed') throw new Error('Import job failed before it could finish.');
      onComplete?.();
    } catch (importError) {
      setError(importError.message || 'Import could not be started.');
      showError(importError, 'Import failed');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadTemplate = () => {
    downloadCsv(`${entityType}-import-template.csv`, [], fields.map((field) => ({ key: field.key, label: field.label })));
  };

  const downloadErrors = () => {
    if (!job?.results?.length) return;
    const columns = [
      { key: 'row', label: 'CSV row' },
      { key: 'status', label: 'Status' },
      { key: 'message', label: 'Result' },
      { key: 'record_id', label: 'Created record ID' },
    ];
    downloadCsv(`${entityType}-import-results.csv`, job.results, columns);
  };

  const busy = submitting || job?.status === 'running' || job?.status === 'queued';
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title || 'Import CSV'} subtitle="Map columns, preview rows, then import with tracked results" size="xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-sunken p-4">
          <div>
            <p className="text-body font-semibold text-ink">Select a CSV file</p>
            <p className="text-label text-ink-muted">UTF-8 CSV, up to 1,000 rows per import job.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadTemplate} className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label font-semibold text-ink-secondary"><Download size={14} /> Download template</button>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control bg-nav-active px-4 text-label font-semibold text-on-nav-active">
              <FileUp size={15} /> Choose CSV
              <input type="file" accept=".csv,text/csv" onChange={(event) => loadFile(event.target.files?.[0])} className="sr-only" />
            </label>
          </div>
        </div>
        {fileName && <p className="text-label text-ink-muted">File: <strong className="text-ink-secondary">{fileName}</strong> · {sourceRows.length} rows</p>}

        {headers.length > 0 && !job && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((field) => (
                <label key={field.key} className="text-label font-medium text-ink-secondary">
                  {field.label}{field.required && <span className="ml-1 text-danger">*</span>}
                  <select value={mapping[field.key] || ''} onChange={(event) => setMapping((current) => ({ ...current, [field.key]: event.target.value }))} className="mt-1 block h-10 w-full rounded-control border border-control bg-surface px-3 text-body text-ink">
                    <option value="">Skip column</option>
                    {headers.map((header) => <option key={header} value={header}>{header}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="overflow-x-auto rounded-card border border-line">
              <table className="w-full min-w-[600px] text-left text-label">
                <thead className="bg-sunken text-ink-muted"><tr>{fields.map((field) => <th key={field.key} className="px-3 py-2 font-semibold">{field.label}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {mappedRows.slice(0, 5).map((row, index) => (
                    <tr key={index}>{fields.map((field) => <td key={field.key} className="max-w-48 truncate px-3 py-2 text-ink-secondary">{row[field.key] || '—'}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <div className="text-right">
                {missingRequiredFields.length > 0 && <p className="mb-1 text-label text-danger">Map required fields: {missingRequiredFields.map((field) => field.label).join(', ')}</p>}
                <button type="button" onClick={runImport} disabled={busy || !mappedRows.length || missingRequiredFields.length > 0} className="h-10 rounded-control bg-nav-active px-5 text-label font-semibold text-on-nav-active disabled:opacity-50">{busy ? 'Import running…' : `Start import · ${mappedRows.length} rows`}</button>
              </div>
            </div>
          </>
        )}

        {busy && job && (
          <div className="rounded-card border border-line bg-surface p-4">
            <div className="mb-2 flex justify-between text-label text-ink-secondary"><span>Import progress</span><span>{job.processed_rows} / {job.total_rows}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-sunken"><div className="h-full bg-accent-strong transition-all" style={{ width: `${job.total_rows ? (job.processed_rows / job.total_rows) * 100 : 0}%` }} /></div>
          </div>
        )}
        {job?.status === 'completed' && (
          <div className="space-y-3 rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2 text-body font-semibold text-ink"><CheckCircle2 size={17} className="text-success" /> Import complete</div>
            <p className="text-label text-ink-secondary">{job.success_rows} imported · {job.failed_rows} failed · {job.total_rows} total</p>
            {!!job.failed_rows && <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadErrors} className="inline-flex h-9 items-center gap-2 rounded-control border border-line px-3 text-label font-semibold text-ink-secondary"><Download size={14} /> Download row results</button>
              <button type="button" onClick={retryFailedRows} className="inline-flex h-9 items-center gap-2 rounded-control bg-nav-active px-3 text-label font-semibold text-on-nav-active">Retry failed rows</button>
            </div>}
          </div>
        )}
        {error && <p role="alert" className="flex items-center gap-2 text-label text-danger"><AlertCircle size={15} />{error}</p>}
      </div>
    </Modal>
  );
}
