import { LeadItem } from '../../../services/lead.service';

/**
 * Escapes values for safe CSV formatting
 */
function escapeCsvValue(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Generates and triggers browser download of lead records in standard CSV format
 */
export function exportLeadsToCsv(leads: LeadItem[], filename: string): void {
  if (!leads || leads.length === 0) return;

  const headers = [
    'Lead ID',
    'Entry Date',
    'Branch',
    'City',
    'Student/Parent Name',
    'Phone Number',
    'Parent Email',
    'Class',
    'Board',
    'OTP Status',
    'Traffic Source',
    'Medium',
    'Campaign',
    'Phone Duplicates',
  ];

  const rows = leads.map((l) => [
    escapeCsvValue(l.id),
    escapeCsvValue(l.entrydate),
    escapeCsvValue(l.branch || '—'),
    escapeCsvValue(l.city || '—'),
    escapeCsvValue(l.name || '—'),
    escapeCsvValue(l.phone || '—'),
    escapeCsvValue(l.parent_email || '—'),
    escapeCsvValue(l.class || '—'),
    escapeCsvValue(l.board || '—'),
    escapeCsvValue(l.otp_validation || 'INVALID'),
    escapeCsvValue(l.utm_source || '—'),
    escapeCsvValue(l.utm_medium || '—'),
    escapeCsvValue(l.utm_campaign || '—'),
    escapeCsvValue(l.phone_duplicate_count || l.duplicate_count || 1),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
