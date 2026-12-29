import { Injectable, inject } from '@angular/core';
import { Observable, catchError, shareReplay } from 'rxjs';
import { ApiService } from '../core/services/api.service';
import { API_ENDPOINTS } from '../core/constants/api-endpoints';
import { ApiResponse } from '../core/models/api-response.model';

export interface LeadModule {
  key: string;
  label: string;
  match: string;
  value: string;
}

export interface LeadItem {
  id: string | number;
  entrydate: string;
  name: string;
  parent_email: string;
  phone: string;
  otp_validation: string;
  duplicate_count?: number;
  phone_duplicate_count?: number;
  phone_occurrence_no?: number;
  is_phone_duplicate?: boolean;
  name_duplicate_count?: number;
  name_occurrence_no?: number;
  is_name_duplicate?: boolean;
  branch_count?: number;
  branch_duplicate_count?: number;
  class_count?: number;
  class_duplicate_count?: number;
  utm_source_count?: number;
  utm_count?: number;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string | null;
  utm_term?: string | null;
  redirect_from?: string;
  page_section?: string;
  page_source?: string;
  page_url?: string;
  city?: string;
  branch?: string;
  board?: string;
  reservation_type?: string;
  class?: string;
  class_category?: string;
  stream?: string;
  course?: string;
}

export interface LeadMeta {
  page?: number;
  per_page?: number;
  total?: number;
  filtered?: number;
  total_pages?: number;
  request_id?: string;
}

export interface LeadQueryMeta {
  page: number;
  per_page: number;
  total: number;
  filtered: number;
  total_pages: number;
  request_id?: string;
}

export type LeadBreakdownGroup =
  | 'city'
  | 'branch'
  | 'board'
  | 'class'
  | 'class_category'
  | 'reservation_type'
  | 'otp_validation'
  | 'redirect_from'
  | 'page_source'
  | 'page_url'
  | 'utm_source'
  | 'utm_medium'
  | 'utm_campaign'
  | 'day'
  | 'day_of_week'
  | 'hour';

export interface LeadBreakdownItem {
  value: string | null;
  lead_count: number;
  share_percent?: number;
  avg_leads_per_day?: number;
  avg_leads_per_active_day?: number;
  verified_count?: number;
  verified_rate?: number;
  avg_verified_per_day?: number;
  pending_count?: number;
  pending_rate?: number;
  avg_pending_per_day?: number;
  unique_phone_count?: number;
  duplicate_count?: number;
  duplicate_rate?: number;
}

export interface LeadBreakdownMeta {
  group_by: LeadBreakdownGroup;
  page: number;
  per_page: number;
  total_groups: number;
  total_leads: number;
  total_pages: number;
  date_from?: string | null;
  date_to?: string | null;
  calendar_days?: number;
  active_days?: number;
  avg_leads_per_day?: number;
  avg_leads_per_active_day?: number;
  avg_leads_per_group?: number;
  verified_count?: number;
  verified_rate?: number;
  avg_verified_per_day?: number;
  pending_count?: number;
  pending_rate?: number;
  avg_pending_per_day?: number;
  unique_phone_count?: number;
  duplicate_count?: number;
  duplicate_rate?: number;
  avg_duplicates_per_day?: number;
  request_id?: string;
}

export interface LeadBreakdownResponse {
  success: boolean;
  message: string;
  data: LeadBreakdownItem[];
  meta: LeadBreakdownMeta;
}

export interface GlobalLeadQueryParams {
  module?: string;
  page?: number;
  per_page?: number;
  search?: string;
  exclude_search?: string;
  exclude_test?: boolean;
  name?: string;
  phone?: string;
  phone_mode?: 'all' | 'unique' | 'duplicates_only';
  name_mode?: 'all' | 'unique' | 'duplicates_only';
  dedup_order?: 'phone_first' | 'name_first';
  date_from?: string;
  date_to?: string;
  redirect_from?: string;
  otp_validation?: 'VALID' | 'INVALID' | string;
  city?: string;
  branch?: string;
  board?: string;
  class?: string;
  class_category?: string;
  reservation_type?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  page_source?: string;
  page_url?: string;
  sort_by?:
    | 'id'
    | 'entrydate'
    | 'name'
    | 'phone'
    | 'city'
    | 'branch'
    | 'class'
    | 'otp_validation'
    | 'utm_source'
    | 'page_source'
    | 'page_url'
    | string;
  sort_order?: 'asc' | 'desc';
  [key: string]: unknown;
}

export interface LeadBreakdownParams extends GlobalLeadQueryParams {
  group_by: LeadBreakdownGroup;
}

export interface LeadDashboardSourceItem {
  source: string;
  lead_count: number;
  share_percent: number;
  verified_count: number;
  verified_rate: number;
}

export interface LeadDashboardDayItem {
  date: string;
  day_label: string;
  day_short: string;
  day_name: string;
  is_today: boolean;
  total_leads: number;
  verified_count: number;
  verified_rate: number;
  pending_count: number;
  pending_rate: number;
  unique_phone_count: number;
  duplicate_count: number;
  duplicate_rate: number;
}

export interface LeadDashboardToday {
  total_leads: number;
  verified_count: number;
  verified_rate: number;
  pending_count: number;
  pending_rate: number;
  unique_phone_count: number;
  duplicate_count: number;
  duplicate_rate: number;
  test_count: number;
  test_rate: number;
  yesterday_leads: number;
  vs_yesterday_diff: number;
  vs_yesterday_percent: string;
  is_positive_trend: boolean;
}

export interface LeadDashboardBestDay {
  date: string;
  day_name: string;
  total_leads: number;
}

export interface LeadDashboardWeekly {
  date_from: string;
  date_to: string;
  days_count: number;
  total_leads: number;
  avg_leads_per_day: number;
  active_days: number;
  verified_count: number;
  verified_rate: number;
  pending_count: number;
  pending_rate: number;
  unique_phone_count: number;
  duplicate_count: number;
  duplicate_rate: number;
  best_source: LeadDashboardSourceItem | null;
  best_day: LeadDashboardBestDay | null;
  days: LeadDashboardDayItem[];
}

export interface LeadDashboardModuleItem {
  key: string;
  label: string;
  match: string;
  value: string;
  today: LeadDashboardToday;
  best_source: LeadDashboardSourceItem | null;
  weekly: LeadDashboardWeekly;
}

export interface LeadDashboardData {
  date: string;
  yesterday_date: string;
  today: LeadDashboardToday;
  best_source: LeadDashboardSourceItem | null;
  top_sources: LeadDashboardSourceItem[];
  weekly: LeadDashboardWeekly;
  modules?: LeadDashboardModuleItem[];
}

export interface LeadDashboardParams extends GlobalLeadQueryParams {
  date?: string;
  exclude_test?: boolean;
  include_modules?: boolean;
}

export interface LeadDashboardResponse {
  success: boolean;
  message: string;
  data: LeadDashboardData;
  meta: {
    module: string | null;
    date: string;
    exclude_test: boolean;
    phone_mode: string;
    name_mode: string;
    request_id?: string;
  };
}

export interface LeadFilterOptions {
  redirect_from?: string[];
  class_category?: string[];
  cities?: string[];
  city?: string[];
  branches?: string[];
  branch?: string[];
  boards?: string[];
  board?: string[];
  reservation_types?: string[];
  reservation_type?: string[];
  classes?: string[];
  class?: string[];
  utm_sources?: string[];
  utm_source?: string[];
  utm_mediums?: string[];
  utm_medium?: string[];
  utm_campaigns?: string[];
  utm_campaign?: string[];
  page_sources?: string[];
  page_source?: string[];
  page_urls?: string[];
  page_url?: string[];
  otp_validation?: string[];
  [key: string]: string[] | undefined;
}

export interface LeadFilterOptionsResponse {
  success: boolean;
  message?: string;
  data: LeadFilterOptions;
  meta?: {
    request_id?: string;
  };
}

export interface LeadQueryParams {
  module: string;
  page?: number;
  per_page?: number;
  search?: string;
  exclude_search?: string;
  exclude_test?: boolean;
  name?: string;
  phone?: string;
  phone_mode?: 'all' | 'unique' | 'duplicates_only';
  name_mode?: 'all' | 'unique' | 'duplicates_only';
  dedup_order?: 'phone_first' | 'name_first';
  date_from?: string;
  date_to?: string;
  redirect_from?: string;
  class_category?: string;
  otp_validation?: 'VALID' | 'INVALID' | string;
  city?: string;
  branch?: string;
  board?: string;
  reservation_type?: string;
  class?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  page_source?: string;
  page_url?: string;
  sort_by?: 'id' | 'entrydate' | 'name' | 'phone' | 'city' | 'branch' | 'class' | 'otp_validation' | 'utm_source' | 'page_source' | 'page_url' | string;
  sort_order?: 'asc' | 'desc';
  [key: string]: unknown;
}

export interface LeadModulesResponse {
  success: boolean;
  message: string;
  data: LeadModule[];
  meta?: {
    request_id?: string;
  };
}

export interface LeadListResponse {
  success: boolean;
  message: string;
  data: LeadItem[];
  meta: LeadMeta;
}

export interface LeadDetailResponse {
  success: boolean;
  message: string;
  data: LeadItem;
  meta?: {
    request_id?: string;
  };
}

@Injectable({
  providedIn: 'root',
})
export class LeadService {
  private readonly api = inject(ApiService);
  private modulesCache$?: Observable<LeadModulesResponse>;
  private filterOptionsCache = new Map<string, Observable<LeadFilterOptionsResponse>>();

  /**
   * Fetch all supported Lead List navigation modules (cached in-memory)
   * GET /api/v1/backend/leads/modules
   */
  getModules(): Observable<LeadModulesResponse> {
    if (!this.modulesCache$) {
      this.modulesCache$ = this.api.get<LeadModulesResponse>(API_ENDPOINTS.LEADS.MODULES).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((err) => {
          this.modulesCache$ = undefined;
          throw err;
        })
      );
    }
    return this.modulesCache$;
  }

  /**
   * Invalidate modules cache
   */
  clearModulesCache(): void {
    this.modulesCache$ = undefined;
  }

  /**
   * Fetch distinct filter options for a module (cached per moduleKey)
   * GET /api/v1/backend/leads/filter-options?module={moduleKey}
   */
  getFilterOptions(module: string): Observable<LeadFilterOptionsResponse> {
    const cached$ = this.filterOptionsCache.get(module);
    if (cached$) {
      return cached$;
    }
    const request$ = this.api.get<LeadFilterOptionsResponse>(API_ENDPOINTS.LEADS.FILTER_OPTIONS, { module }).pipe(
      shareReplay({ bufferSize: 1, refCount: false }),
      catchError((err) => {
        this.filterOptionsCache.delete(module);
        throw err;
      })
    );
    this.filterOptionsCache.set(module, request$);
    return request$;
  }

  /**
   * Invalidate filter options cache
   */
  clearFilterOptionsCache(module?: string): void {
    if (module) {
      this.filterOptionsCache.delete(module);
    } else {
      this.filterOptionsCache.clear();
    }
  }

  /**
   * Fetch leads for a specific module with filter/pagination parameters
   * GET /api/v1/backend/leads?module={moduleKey}&page=...&per_page=...
   */
  getLeads(params: LeadQueryParams): Observable<LeadListResponse> {
    return this.api.get<LeadListResponse>(API_ENDPOINTS.LEADS.BASE, params);
  }

  /**
   * Cross-module lead query endpoint (module parameter is optional)
   * GET /api/v1/backend/leads/query
   */
  queryLeads(params: GlobalLeadQueryParams): Observable<LeadListResponse> {
    return this.api.get<LeadListResponse>(
      API_ENDPOINTS.LEADS.QUERY,
      this.cleanGlobalParams(params)
    );
  }

  /**
   * Aggregated breakdown report endpoint grouped by a selected dimension
   * GET /api/v1/backend/leads/breakdown?group_by=...
   */
  getBreakdown(params: LeadBreakdownParams): Observable<LeadBreakdownResponse> {
    return this.api.get<LeadBreakdownResponse>(
      API_ENDPOINTS.LEADS.BREAKDOWN,
      this.cleanGlobalParams(params)
    );
  }

  /**
   * Dashboard summary endpoint (today's KPIs, best source, 7-day trend)
   * GET /api/v1/leads/dashboard
   */
  getDashboard(params: LeadDashboardParams = {}): Observable<LeadDashboardResponse> {
    return this.api.get<LeadDashboardResponse>(
      API_ENDPOINTS.LEADS.DASHBOARD,
      this.cleanGlobalParams(params)
    );
  }

  private cleanGlobalParams(params: Record<string, unknown>): Record<string, unknown> {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      if (key === 'module' && (value === 'all' || value === '__ALL__')) continue;
      cleaned[key] = Array.isArray(value) ? value : String(value);
    }
    return cleaned;
  }

  /**
   * Fetch single lead by ID for a module
   * GET /api/v1/backend/leads/{id}?module={moduleKey}
   */
  getLeadById(id: number | string, module: string): Observable<LeadDetailResponse> {
    return this.api.get<LeadDetailResponse>(API_ENDPOINTS.LEADS.BY_ID(id), { module });
  }

  /**
   * Export leads as CSV
   * GET /api/v1/backend/leads/export?module={moduleKey}&...
   */
  exportLeads(params: LeadQueryParams): Observable<Blob> {
    return this.api.getBlob(API_ENDPOINTS.LEADS.EXPORT, params);
  }

  /**
   * Export cross-module leads as CSV (module optional)
   * GET /api/v1/backend/leads/query/export
   */
  exportQueryLeads(params: GlobalLeadQueryParams): Observable<Blob> {
    return this.api.getBlob(
      API_ENDPOINTS.LEADS.QUERY_EXPORT,
      this.cleanGlobalParams(params)
    );
  }
}
