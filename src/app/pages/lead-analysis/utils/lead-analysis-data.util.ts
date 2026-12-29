import {
  GlobalLeadQueryParams,
  LeadBreakdownItem,
  LeadBreakdownMeta,
  LeadItem,
} from '../../../services/lead.service';
import { isOtpVerified } from '../../leads/utils/lead-filters.util';
import {
  ActiveFilterChip,
  BranchLeadGroup,
  DimensionDisplayItem,
  LeadAnalysisData,
  LeadAnalysisSummary,
} from '../models/lead-analysis.model';

const SUPPORTED_FILTER_KEYS: (keyof GlobalLeadQueryParams)[] = [
  'module',
  'search',
  'exclude_search',
  'exclude_test',
  'name',
  'phone',
  'phone_mode',
  'name_mode',
  'dedup_order',
  'date_from',
  'date_to',
  'redirect_from',
  'page_source',
  'page_url',
  'otp_validation',
  'city',
  'branch',
  'board',
  'class',
  'class_category',
  'reservation_type',
  'utm_source',
  'utm_medium',
  'utm_campaign',
];

const MULTI_VALUE_FILTER_KEYS = new Set<string>([
  'redirect_from',
  'page_source',
  'page_url',
  'otp_validation',
  'city',
  'branch',
  'board',
  'class',
  'class_category',
  'reservation_type',
  'utm_source',
  'utm_medium',
  'utm_campaign',
]);

const CHIP_LABEL_MAP: Record<string, string> = {
  module: 'Module',
  search: 'Search',
  exclude_search: 'Exclude',
  exclude_test: 'Exclude Test',
  name: 'Exact Name',
  phone: 'Exact Phone',
  phone_mode: 'Phone Mode',
  name_mode: 'Name Mode',
  dedup_order: 'Dedup Order',
  date_from: 'From',
  date_to: 'To',
  redirect_from: 'Redirect From',
  page_source: 'Page Source',
  page_url: 'Page URL',
  otp_validation: 'OTP',
  city: 'City',
  branch: 'Branch',
  board: 'Board',
  class: 'Class',
  class_category: 'Category',
  reservation_type: 'Reservation',
  utm_source: 'UTM Source',
  utm_medium: 'UTM Medium',
  utm_campaign: 'UTM Campaign',
};

function normalizeQueryArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((v) => String(v).trim()).filter((v) => v.length > 0))
    );
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return Array.from(
      new Set(raw.split(',').map((v) => v.trim()).filter((v) => v.length > 0))
    );
  }
  return [];
}

/**
 * Parses ActivatedRoute queryParams into typed GlobalLeadQueryParams and display chips.
 */
export function parseAnalysisQueryParams(rawParams: Record<string, unknown>): {
  params: GlobalLeadQueryParams;
  chips: ActiveFilterChip[];
  hasDataFilters: boolean;
} {
  const params: GlobalLeadQueryParams = {};
  const chips: ActiveFilterChip[] = [];

  for (const key of SUPPORTED_FILTER_KEYS) {
    const keyStr = key as string;
    if (MULTI_VALUE_FILTER_KEYS.has(keyStr)) {
      const values = normalizeQueryArray(rawParams[`${keyStr}[]`] ?? rawParams[keyStr]);
      if (values.length === 1) {
        params[key] = values[0] as never;
        chips.push({
          key: keyStr,
          label: CHIP_LABEL_MAP[keyStr] || keyStr,
          value: values[0],
        });
      } else if (values.length > 1) {
        (params as Record<string, unknown>)[`${keyStr}[]`] = values;
        chips.push({
          key: keyStr,
          label: CHIP_LABEL_MAP[keyStr] || keyStr,
          value: values.join(', '),
        });
      }
      continue;
    }

    const raw = rawParams[keyStr];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const trimmed = raw.trim();
      if (key === 'module' && trimmed === 'all') continue;
      params[key] = trimmed as never;
      chips.push({
        key: keyStr,
        label: CHIP_LABEL_MAP[keyStr] || keyStr,
        value: trimmed,
      });
    }
  }

  const hasDataFilters = Object.keys(params).some((k) => k !== 'module');
  return { params, chips, hasDataFilters };
}

/**
 * Formats a breakdown group value cleanly, handling null as "Not Specified".
 */
export function formatBreakdownLabel(value: string | null | undefined): string {
  return value && value.trim().length > 0 ? value.trim() : 'Not Specified';
}

/**
 * Computes KPI summary and initial BranchLeadGroup buckets from breakdown responses.
 */
export function buildSummaryFromBreakdowns(options: {
  totalLeads: number;
  branchItems: LeadBreakdownItem[];
  totalBranches: number;
  utmItems: LeadBreakdownItem[];
  meta?: LeadBreakdownMeta | null;
}): LeadAnalysisData {
  const {
    totalLeads,
    branchItems,
    totalBranches,
    utmItems,
    meta,
  } = options;

  const topUtm = utmItems[0];
  const topSource = topUtm ? formatBreakdownLabel(topUtm.value) : '—';
  const topSourceCount = topUtm ? topUtm.lead_count : 0;

  const summary: LeadAnalysisSummary = {
    total_leads: totalLeads,
    total_branches: totalBranches,
    valid_otp_count: meta?.verified_count ?? 0,
    invalid_otp_count: meta?.pending_count ?? 0,
    otp_validation_rate: meta?.verified_rate ?? 0,
    duplicate_phone_count: meta?.duplicate_count ?? 0,
    top_utm_source: topSource,
    top_utm_source_count: topSourceCount,
    calendar_days: meta?.calendar_days ?? 0,
    active_days: meta?.active_days ?? 0,
    avg_leads_per_day: meta?.avg_leads_per_day ?? 0,
    avg_leads_per_active_day: meta?.avg_leads_per_active_day ?? 0,
    avg_verified_per_day: meta?.avg_verified_per_day ?? 0,
    avg_duplicates_per_day: meta?.avg_duplicates_per_day ?? 0,
  };

  const branches: BranchLeadGroup[] = branchItems.map((item, idx) => ({
    raw_value: item.value,
    branch_name: formatBreakdownLabel(item.value),
    total_leads: item.lead_count,
    percentage_of_total: item.share_percent ?? 0,
    valid_otp_count: item.verified_count ?? 0,
    invalid_otp_count: item.pending_count ?? 0,
    duplicate_count: item.duplicate_count ?? 0,
    leads: [],
    isExpanded: idx < 2,
    isLoaded: false,
    isLoading: false,
    currentPage: 1,
    totalPages: 1,
  }));

  return { summary, branches, utmBreakdown: utmItems };
}

/**
 * Hydrates BranchLeadGroup entries with a list of fetched leads.
 */
export function hydrateBranchesWithAllLeads(
  branches: BranchLeadGroup[],
  leads: LeadItem[]
): void {
  const byBranch = new Map<string, LeadItem[]>();
  for (const lead of leads) {
    const label = formatBreakdownLabel(lead.branch);
    const list = byBranch.get(label) || [];
    list.push(lead);
    byBranch.set(label, list);
  }

  for (const group of branches) {
    const matched = byBranch.get(group.branch_name) || [];
    computeBranchStatsFromLeads(group, matched);
    group.isLoaded = true;
    group.isLoading = false;
    group.currentPage = 1;
    group.totalPages = 1;
  }
}

/**
 * Maps breakdown items once into display-ready objects with precomputed percentages.
 */
export function mapDimensionDisplayItems(
  items: LeadBreakdownItem[]
): DimensionDisplayItem[] {
  return items.map((item) => ({
    rawValue: item.value,
    label: formatBreakdownLabel(item.value),
    leadCount: item.lead_count,
    sharePercent: item.share_percent ?? 0,
    avgLeadsPerDay: item.avg_leads_per_day ?? 0,
  }));
}

/**
 * Attaches fetched leads for a single branch and updates local quality counters.
 */
export function computeBranchStatsFromLeads(
  group: BranchLeadGroup,
  leads: LeadItem[],
  append = false
): void {
  group.leads = append ? [...group.leads, ...leads] : leads;
  let valid = 0;
  let invalid = 0;
  let dups = 0;
  for (const l of group.leads) {
    if (isOtpVerified(l)) valid++;
    else invalid++;
    if ((l.phone_duplicate_count && l.phone_duplicate_count > 1) || l.is_phone_duplicate) {
      dups++;
    }
  }
  group.valid_otp_count = valid;
  group.invalid_otp_count = invalid;
  group.duplicate_count = dups;
}
