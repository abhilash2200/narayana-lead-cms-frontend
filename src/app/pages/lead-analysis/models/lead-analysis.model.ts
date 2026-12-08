import {
  GlobalLeadQueryParams,
  LeadBreakdownGroup,
  LeadBreakdownItem,
  LeadBreakdownMeta,
  LeadItem,
} from '../../../services/lead.service';

export interface LeadAnalysisSummary {
  total_leads: number;
  total_branches: number;
  valid_otp_count: number;
  invalid_otp_count: number;
  otp_validation_rate: number;
  duplicate_phone_count: number;
  top_utm_source: string;
  top_utm_source_count: number;
  calendar_days: number;
  active_days: number;
  avg_leads_per_day: number;
  avg_leads_per_active_day: number;
  avg_verified_per_day: number;
  avg_duplicates_per_day: number;
}

export interface BranchSourceStat {
  source: string;
  count: number;
}

export interface BranchLeadGroup {
  raw_value: string | null;
  branch_name: string;
  total_leads: number;
  percentage_of_total: number;
  valid_otp_count?: number;
  invalid_otp_count?: number;
  duplicate_count?: number;
  top_sources?: BranchSourceStat[];
  leads: LeadItem[];
  isExpanded: boolean;
  isLoaded: boolean;
  isLoading: boolean;
  currentPage: number;
  totalPages: number;
  error?: string;
}

export interface LeadAnalysisData {
  summary: LeadAnalysisSummary;
  branches: BranchLeadGroup[];
  utmBreakdown: LeadBreakdownItem[];
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
}

export interface DimensionDisplayItem {
  rawValue: string | null;
  label: string;
  leadCount: number;
  sharePercent: number;
  avgLeadsPerDay: number;
}

export interface DimensionChartState {
  groupBy: LeadBreakdownGroup;
  items: LeadBreakdownItem[];
  displayItems: DimensionDisplayItem[];
  meta: LeadBreakdownMeta | null;
  isLoading: boolean;
  error: string;
}

export interface LeadAnalysisQueryContext {
  params: GlobalLeadQueryParams;
  chips: ActiveFilterChip[];
  hasDataFilters: boolean;
}
