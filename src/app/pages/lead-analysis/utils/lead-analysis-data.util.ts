import {
  GlobalLeadQueryParams,
  LeadBreakdownItem,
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
  'name',
  'phone',
  'phone_mode',
  'name_mode',
  'date_from',
  'date_to',
  'redirect_from',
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

const CHIP_LABEL_MAP: Record<string, string> = {
  module: 'Module',
  search: 'Search',
  exclude_search: 'Exclude',
  name: 'Exact Name',
  phone: 'Exact Phone',
  phone_mode: 'Phone Mode',
  name_mode: 'Name Mode',
  date_from: 'From',
  date_to: 'To',
  redirect_from: 'Page Source',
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
    const raw = rawParams[key as string];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const trimmed = raw.trim();
      if (key === 'module' && trimmed === 'all') continue;
      params[key] = trimmed as never;
      chips.push({
        key: key as string,
        label: CHIP_LABEL_MAP[key as string] || String(key),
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
  otpItems: LeadBreakdownItem[];
  utmItems: LeadBreakdownItem[];
  duplicatePhoneCount: number;
}): LeadAnalysisData {
  const {
    totalLeads,
    branchItems,
    totalBranches,
    otpItems,
    utmItems,
    duplicatePhoneCount,
  } = options;

  let validOtp = 0;
  let invalidOtp = 0;
  for (const item of otpItems) {
    const val = (item.value || '').toUpperCase();
    if (val === 'VALID' || val === '1' || val === 'TRUE') {
      validOtp += item.lead_count;
    } else {
      invalidOtp += item.lead_count;
    }
  }

  const otpRate =
    totalLeads > 0 ? Number(((validOtp / totalLeads) * 100).toFixed(1)) : 0;

  const topUtm = utmItems[0];
  const topSource = topUtm ? formatBreakdownLabel(topUtm.value) : '—';
  const topSourceCount = topUtm ? topUtm.lead_count : 0;

  const summary: LeadAnalysisSummary = {
    total_leads: totalLeads,
    total_branches: totalBranches,
    valid_otp_count: validOtp,
    invalid_otp_count: invalidOtp,
    otp_validation_rate: otpRate,
    duplicate_phone_count: duplicatePhoneCount,
    top_utm_source: topSource,
    top_utm_source_count: topSourceCount,
  };

  const branches: BranchLeadGroup[] = branchItems.map((item, idx) => ({
    raw_value: item.value,
    branch_name: formatBreakdownLabel(item.value),
    total_leads: item.lead_count,
    percentage_of_total:
      totalLeads > 0
        ? Number(((item.lead_count / totalLeads) * 100).toFixed(1))
        : 0,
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
 * Counts distinct phone numbers occurring more than once in a lead batch.
 */
export function countDuplicatePhonesInLeads(leads: LeadItem[]): number {
  const seen = new Map<string, number>();
  const flaggedDupPhones = new Set<string>();
  for (const l of leads) {
    const phone = (l.phone || '').trim();
    if (!phone) continue;
    seen.set(phone, (seen.get(phone) || 0) + 1);
    if ((l.phone_duplicate_count && l.phone_duplicate_count > 1) || l.is_phone_duplicate) {
      flaggedDupPhones.add(phone);
    }
  }
  for (const [phone, count] of seen.entries()) {
    if (count > 1) flaggedDupPhones.add(phone);
  }
  return flaggedDupPhones.size;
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
  items: LeadBreakdownItem[],
  totalLeads: number
): DimensionDisplayItem[] {
  return items.map((item) => ({
    rawValue: item.value,
    label: formatBreakdownLabel(item.value),
    leadCount: item.lead_count,
    sharePercent:
      totalLeads > 0 ? Number(((item.lead_count / totalLeads) * 100).toFixed(1)) : 0,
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
