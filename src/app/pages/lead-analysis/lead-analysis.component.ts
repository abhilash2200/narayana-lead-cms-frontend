import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, catchError, forkJoin, of, timeout } from 'rxjs';

import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TopbarComponent } from '../../components/topbar/topbar.component';
import {
  DateRange,
  DateRangePickerComponent,
} from '../../components/date-range-picker/date-range-picker.component';
import { LeadDetailDrawerComponent } from '../leads/components/lead-detail-drawer/lead-detail-drawer.component';
import { MultiSelectFilterComponent } from '../leads/components/multi-select-filter/multi-select-filter.component';
import { ToastService } from '../../core/services/toast.service';
import {
  GlobalLeadQueryParams,
  LeadBreakdownGroup,
  LeadFilterOptions,
  LeadItem,
  LeadModule,
  LeadQueryParams,
  LeadService,
} from '../../services/lead.service';
import {
  downloadBlobAsFile,
  fetchAllQueryLeads,
} from '../leads/utils/lead-table.util';
import {
  ActiveFilterChip,
  BranchLeadGroup,
  DimensionChartState,
  LeadAnalysisData,
} from './models/lead-analysis.model';
import {
  buildSummaryFromBreakdowns,
  computeBranchStatsFromLeads,
  formatBreakdownLabel,
  hydrateBranchesWithAllLeads,
  mapDimensionDisplayItems,
  parseAnalysisQueryParams,
} from './utils/lead-analysis-data.util';
import { exportLeadsToCsv } from './utils/lead-analysis-export.util';

@Component({
  selector: 'app-lead-analysis',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    SidebarComponent,
    TopbarComponent,
    DateRangePickerComponent,
    LeadDetailDrawerComponent,
    MultiSelectFilterComponent,
  ],
  templateUrl: './lead-analysis.component.html',
})
export class LeadAnalysisComponent implements OnInit, OnDestroy {
  private readonly leadService = inject(LeadService);
  private readonly toastService = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly cdr = inject(ChangeDetectorRef);

  private routeSub?: Subscription;
  private modulesSub?: Subscription;
  private filterOptionsSub?: Subscription;
  private analysisSub?: Subscription;
  private dimensionSub?: Subscription;
  private hydrateSub?: Subscription;
  private exportSub?: Subscription;
  private readonly branchSubs = new Map<string, Subscription>();
  private scrollTimer?: ReturnType<typeof setTimeout>;
  private slowTimer?: ReturnType<typeof setTimeout>;
  private requestStartedAt = 0;

  private cachedFilterTerm = '';
  private cachedBranchesRef: BranchLeadGroup[] | null = null;
  private cachedFilteredBranches: BranchLeadGroup[] = [];

  hasDataFilters = false;
  activeQueryParams: GlobalLeadQueryParams = {};
  activeFilterChips: ActiveFilterChip[] = [];

  availableModules: LeadModule[] = [];
  filterOptions: LeadFilterOptions = {};
  showMoreFilters = false;
  filterForm: {
    module: string;
    date_from: string;
    date_to: string;
    search: string;
    exclude_search: string;
    exclude_test: string;
    name: string;
    phone: string;
    otp_validation: string[];
    phone_mode: string;
    name_mode: string;
    dedup_order: '' | 'phone_first' | 'name_first';
    city: string[];
    branch: string[];
    board: string[];
    class: string[];
    class_category: string[];
    reservation_type: string[];
    redirect_from: string[];
    page_source: string[];
    page_url: string[];
    utm_source: string[];
    utm_medium: string[];
    utm_campaign: string[];
  } = {
    module: '',
    date_from: '',
    date_to: '',
    search: '',
    exclude_search: '',
    exclude_test: '',
    name: '',
    phone: '',
    otp_validation: [],
    phone_mode: '',
    name_mode: '',
    dedup_order: '',
    city: [],
    branch: [],
    board: [],
    class: [],
    class_category: [],
    reservation_type: [],
    redirect_from: [],
    page_source: [],
    page_url: [],
    utm_source: [],
    utm_medium: [],
    utm_campaign: [],
  };

  isLoading = false;
  isSlowLoading = false;
  lastResponseMs: number | null = null;
  loadError = '';
  analysisData: LeadAnalysisData | null = null;
  branchSearchTerm = '';
  selectedLeadForDetail: LeadItem | null = null;

  isExportingAll = false;
  exportingBranchName: string | null = null;

  readonly dimensionOptions: { key: LeadBreakdownGroup; label: string }[] = [
    { key: 'branch', label: 'Branch' },
    { key: 'city', label: 'City' },
    { key: 'class', label: 'Class' },
    { key: 'board', label: 'Board' },
    { key: 'page_source', label: 'Page Source' },
    { key: 'page_url', label: 'Page URL' },
    { key: 'utm_source', label: 'UTM Source' },
    { key: 'otp_validation', label: 'OTP Status' },
    { key: 'day', label: 'Day-wise' },
  ];

  dimensionChart: DimensionChartState = {
    groupBy: 'branch',
    items: [],
    displayItems: [],
    meta: null,
    isLoading: false,
    error: '',
  };

  ngOnInit(): void {
    this.loadModules();
    this.routeSub = this.route.queryParams.subscribe((rawParams) => {
      const parsed = parseAnalysisQueryParams(rawParams);
      this.activeQueryParams = parsed.params;
      this.activeFilterChips = parsed.chips;
      this.hasDataFilters = parsed.hasDataFilters;
      this.syncFormFromParams(parsed.params);
      this.loadFilterOptionsForModule(this.filterForm.module);

      if (!this.hasDataFilters) {
        this.clearPendingOperations();
        this.analysisData = null;
        this.isLoading = false;
        this.loadError = '';
        this.cdr.markForCheck();
        return;
      }

      this.runAnalysis();
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.modulesSub?.unsubscribe();
    this.filterOptionsSub?.unsubscribe();
    this.clearPendingOperations();
  }

  private clearPendingOperations(): void {
    this.analysisSub?.unsubscribe();
    this.dimensionSub?.unsubscribe();
    this.hydrateSub?.unsubscribe();
    this.exportSub?.unsubscribe();
    this.branchSubs.forEach((sub) => sub.unsubscribe());
    this.branchSubs.clear();
    if (this.scrollTimer) clearTimeout(this.scrollTimer);
    if (this.slowTimer) { clearTimeout(this.slowTimer); this.slowTimer = undefined; }
  }

  get activeModuleLabel(): string {
    const modKey = this.activeQueryParams.module;
    if (!modKey) return 'All Modules';
    return this.availableModules.find((m) => m.key === modKey)?.label || modKey;
  }

  get filterCityOptions(): string[] {
    return this.filterOptions.cities || this.filterOptions.city || [];
  }

  get filterBranchOptions(): string[] {
    return this.filterOptions.branches || this.filterOptions.branch || [];
  }

  get filterBoardOptions(): string[] {
    return this.filterOptions.boards || this.filterOptions.board || [];
  }

  get filterClassOptions(): string[] {
    return this.filterOptions.classes || this.filterOptions.class || [];
  }

  get filterUtmSourceOptions(): string[] {
    return this.filterOptions.utm_sources || this.filterOptions.utm_source || [];
  }

  get filterUtmMediumOptions(): string[] {
    return this.filterOptions.utm_mediums || this.filterOptions.utm_medium || [];
  }

  get filterUtmCampaignOptions(): string[] {
    return this.filterOptions.utm_campaigns || this.filterOptions.utm_campaign || [];
  }

  get filterPageSourceOptions(): string[] {
    return this.filterOptions.page_sources || this.filterOptions.page_source || [];
  }

  get filterPageUrlOptions(): string[] {
    return this.filterOptions.page_urls || this.filterOptions.page_url || [];
  }

  get activeAdvancedFilterCount(): number {
    const arrayFields = [
      this.filterForm.otp_validation,
      this.filterForm.city,
      this.filterForm.branch,
      this.filterForm.board,
      this.filterForm.class,
      this.filterForm.class_category,
      this.filterForm.reservation_type,
      this.filterForm.redirect_from,
      this.filterForm.page_source,
      this.filterForm.page_url,
      this.filterForm.utm_source,
      this.filterForm.utm_medium,
      this.filterForm.utm_campaign,
    ].filter((arr) => arr.length > 0).length;

    const textFields = [
      this.filterForm.name,
      this.filterForm.phone,
      this.isExcludeTestActive ? '' : this.filterForm.exclude_search,
    ].filter((v) => (v || '').trim().length > 0).length;

    return arrayFields + textFields;
  }

  get isExcludeTestActive(): boolean {
    return (
      this.filterForm.exclude_search.trim().toLowerCase() === 'test' ||
      this.filterForm.exclude_test === 'true'
    );
  }

  toggleExcludeTest(): void {
    if (this.isExcludeTestActive) {
      this.filterForm.exclude_search = '';
      this.filterForm.exclude_test = '';
    } else {
      this.filterForm.exclude_search = 'test';
      this.filterForm.exclude_test = '';
    }
    this.applyFilters();
  }

  onPhoneModeFormChange(mode: string): void {
    this.filterForm.phone_mode = mode;
    if (!mode) {
      this.filterForm.dedup_order = this.filterForm.name_mode ? 'name_first' : '';
    } else if (!this.filterForm.name_mode) {
      this.filterForm.dedup_order = 'phone_first';
    }
    this.applyFilters();
  }

  onNameModeFormChange(mode: string): void {
    this.filterForm.name_mode = mode;
    if (!mode) {
      this.filterForm.dedup_order = this.filterForm.phone_mode ? 'phone_first' : '';
    } else if (!this.filterForm.phone_mode) {
      this.filterForm.dedup_order = 'name_first';
    }
    this.applyFilters();
  }

  onMultiFilterChange(
    key:
      | 'otp_validation'
      | 'city'
      | 'branch'
      | 'board'
      | 'class'
      | 'class_category'
      | 'reservation_type'
      | 'redirect_from'
      | 'page_source'
      | 'page_url'
      | 'utm_source'
      | 'utm_medium'
      | 'utm_campaign',
    values: string[]
  ): void {
    this.filterForm[key] = values;
    this.applyFilters();
  }

  onSingleFilterInput(
    key: 'city' | 'branch' | 'board' | 'class' | 'page_source' | 'page_url' | 'utm_source' | 'utm_medium' | 'utm_campaign',
    raw: string
  ): void {
    const items = raw
      .split(',')
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
    this.filterForm[key] = Array.from(new Set(items));
  }

  clearAdvancedFilters(): void {
    this.filterForm.otp_validation = [];
    this.filterForm.city = [];
    this.filterForm.branch = [];
    this.filterForm.board = [];
    this.filterForm.class = [];
    this.filterForm.class_category = [];
    this.filterForm.reservation_type = [];
    this.filterForm.redirect_from = [];
    this.filterForm.page_source = [];
    this.filterForm.page_url = [];
    this.filterForm.utm_source = [];
    this.filterForm.utm_medium = [];
    this.filterForm.utm_campaign = [];
    this.filterForm.name = '';
    this.filterForm.phone = '';
    if (!this.isExcludeTestActive) {
      this.filterForm.exclude_search = '';
    }
    this.applyFilters();
  }

  onDateRangeChange(range: DateRange): void {
    this.filterForm.date_from = range.startDate;
    this.filterForm.date_to = range.endDate;
    this.applyFilters();
  }

  onModuleFormChange(moduleKey: string): void {
    this.filterForm.module = moduleKey;
    this.loadFilterOptionsForModule(moduleKey);
    if (this.hasDataFilters) {
      this.applyFilters();
    }
  }

  applyDatePreset(preset: 'today' | 'yesterday' | '7d' | '30d' | 'this_month'): void {
    const now = new Date();
    const toDate = new Date(now);
    const fromDate = new Date(now);

    if (preset === 'yesterday') {
      fromDate.setDate(now.getDate() - 1);
      toDate.setDate(now.getDate() - 1);
    } else if (preset === '7d') {
      fromDate.setDate(now.getDate() - 6);
    } else if (preset === '30d') {
      fromDate.setDate(now.getDate() - 29);
    } else if (preset === 'this_month') {
      fromDate.setDate(1);
    }

    this.filterForm.date_from = this.formatDateIso(fromDate);
    this.filterForm.date_to = this.formatDateIso(toDate);
    this.applyFilters();
  }

  applyFilters(): void {
    const queryParams: Record<string, string | string[]> = {};
    for (const [key, val] of Object.entries(this.filterForm)) {
      if (Array.isArray(val)) {
        const cleaned = val.map((v) => v.trim()).filter((v) => v.length > 0);
        if (cleaned.length === 1) {
          queryParams[key] = cleaned[0];
        } else if (cleaned.length > 1) {
          queryParams[`${key}[]`] = cleaned;
        }
      } else {
        if (key === 'dedup_order' && (!this.filterForm.phone_mode || !this.filterForm.name_mode)) {
          continue;
        }
        const trimmed = (val || '').trim();
        if (trimmed.length > 0 && !(key === 'module' && trimmed === 'all')) {
          queryParams[key] = trimmed;
        }
      }
    }

    this.router.navigate(['/leads/analysis'], {
      queryParams,
      replaceUrl: true,
    });
  }

  removeFilterChip(key: string): void {
    if (key in this.filterForm) {
      const current = (this.filterForm as Record<string, unknown>)[key];
      (this.filterForm as Record<string, unknown>)[key] = Array.isArray(current) ? [] : '';
      this.applyFilters();
    }
  }

  resetFilters(): void {
    this.showMoreFilters = false;
    this.filterOptions = {};
    this.filterForm = {
      module: '',
      date_from: '',
      date_to: '',
      search: '',
      exclude_search: '',
      exclude_test: '',
      name: '',
      phone: '',
      otp_validation: [],
      phone_mode: '',
      name_mode: '',
      dedup_order: '',
      city: [],
      branch: [],
      board: [],
      class: [],
      class_category: [],
      reservation_type: [],
      redirect_from: [],
      page_source: [],
      page_url: [],
      utm_source: [],
      utm_medium: [],
      utm_campaign: [],
    };
    this.applyFilters();
  }

  private loadModules(): void {
    this.modulesSub = this.leadService
      .getModules()
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        if (res?.data) {
          this.availableModules = res.data;
          this.cdr.markForCheck();
        }
      });
  }

  private loadFilterOptionsForModule(moduleKey: string): void {
    this.filterOptionsSub?.unsubscribe();
    if (!moduleKey || moduleKey === 'all') {
      this.filterOptions = {};
      return;
    }
    this.filterOptionsSub = this.leadService
      .getFilterOptions(moduleKey)
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        this.filterOptions = res?.data ?? {};
        this.cdr.markForCheck();
      });
  }

  private syncFormFromParams(params: GlobalLeadQueryParams): void {
    const readMulti = (key: string): string[] => {
      const raw = (params as Record<string, unknown>)[`${key}[]`] ?? (params as Record<string, unknown>)[key];
      if (Array.isArray(raw)) {
        return raw.map((v) => String(v).trim()).filter((v) => v.length > 0);
      }
      if (typeof raw === 'string' && raw.trim().length > 0) {
        return raw.split(',').map((v) => v.trim()).filter((v) => v.length > 0);
      }
      return [];
    };

    this.filterForm = {
      module: params.module || '',
      date_from: params.date_from || '',
      date_to: params.date_to || '',
      search: params.search || '',
      exclude_search: params.exclude_search || '',
      exclude_test: params.exclude_test ? String(params.exclude_test) : '',
      name: params.name || '',
      phone: params.phone || '',
      otp_validation: readMulti('otp_validation'),
      phone_mode: params.phone_mode || '',
      name_mode: params.name_mode || '',
      dedup_order: (params.dedup_order as '' | 'phone_first' | 'name_first') || '',
      city: readMulti('city'),
      branch: readMulti('branch'),
      board: readMulti('board'),
      class: readMulti('class'),
      class_category: readMulti('class_category'),
      reservation_type: readMulti('reservation_type'),
      redirect_from: readMulti('redirect_from'),
      page_source: readMulti('page_source'),
      page_url: readMulti('page_url'),
      utm_source: readMulti('utm_source'),
      utm_medium: readMulti('utm_medium'),
      utm_campaign: readMulti('utm_campaign'),
    };
  }

  private formatDateIso(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  runAnalysis(): void {
    this.clearPendingOperations();
    this.isLoading = true;
    this.isSlowLoading = false;
    this.loadError = '';
    this.requestStartedAt = performance.now();
    this.slowTimer = setTimeout(() => {
      if (this.isLoading) { this.isSlowLoading = true; this.cdr.markForCheck(); }
    }, 2500);
    this.cdr.markForCheck();

    this.analysisSub = forkJoin({
      branchRes: this.leadService.getBreakdown({ ...this.activeQueryParams, group_by: 'branch', page: 1, per_page: 100 }),
      utmRes: this.leadService.getBreakdown({ ...this.activeQueryParams, group_by: 'utm_source', page: 1, per_page: 25 }),
    })
      .pipe(timeout(30_000))
      .subscribe({
        next: ({ branchRes, utmRes }) => {
          if (this.slowTimer) { clearTimeout(this.slowTimer); this.slowTimer = undefined; }
          this.isLoading = false;
          this.isSlowLoading = false;
          this.lastResponseMs = Math.round(performance.now() - this.requestStartedAt);
          const totalLeads = branchRes.meta?.total_leads ?? 0;

          const branchItems = branchRes.data || [];
          this.analysisData = buildSummaryFromBreakdowns({
            totalLeads,
            branchItems,
            totalBranches: branchRes.meta?.total_groups ?? 0,
            utmItems: utmRes.data || [],
            meta: branchRes.meta,
          });

          this.dimensionChart = {
            groupBy: 'branch',
            items: branchItems,
            displayItems: mapDimensionDisplayItems(branchItems),
            meta: branchRes.meta || null,
            isLoading: false,
            error: '',
          };

          this.hydrateBranchRecords(totalLeads);
          this.cdr.markForCheck();
        },
        error: (err) => {
          if (this.slowTimer) { clearTimeout(this.slowTimer); this.slowTimer = undefined; }
          this.isLoading = false;
          this.isSlowLoading = false;
          this.analysisData = null;
          this.loadError = this.extractApiError(err);
          this.cdr.markForCheck();
        },
      });
  }

  private hydrateBranchRecords(totalLeads: number): void {
    if (!this.analysisData || totalLeads === 0) return;

    if (totalLeads <= 100) {
      this.hydrateSub = this.leadService
        .queryLeads({ ...this.activeQueryParams, page: 1, per_page: 100 })
        .pipe(timeout(30_000))
        .subscribe({
          next: (res) => {
            if (res.success && this.analysisData) {
              const rows = res.data || [];
              hydrateBranchesWithAllLeads(this.analysisData.branches, rows);
              this.cdr.markForCheck();
            }
          },
          error: () => {
            this.loadExpandedBranchesIndividually();
          },
        });
    } else {
      this.loadExpandedBranchesIndividually();
    }
  }

  private loadExpandedBranchesIndividually(): void {
    if (!this.analysisData) return;
    for (const group of this.analysisData.branches) {
      if (group.isExpanded && group.raw_value !== null) {
        this.loadBranchLeads(group, 1);
      }
    }
  }

  loadBranchLeads(group: BranchLeadGroup, page = 1): void {
    if (group.raw_value === null) {
      group.error = 'Filter Lead List directly or narrow date range to ≤100 leads to view unassigned branch rows.';
      this.cdr.markForCheck();
      return;
    }

    this.branchSubs.get(group.branch_name)?.unsubscribe();
    group.isLoading = true;
    group.error = '';
    this.cdr.markForCheck();

    const sub = this.leadService
      .queryLeads({ ...this.activeQueryParams, branch: group.raw_value, page, per_page: 50 })
      .subscribe({
        next: (res) => {
          group.isLoading = false;
          if (res.success) {
            computeBranchStatsFromLeads(group, res.data || [], false);
            group.isLoaded = true;
            group.currentPage = res.meta?.page ?? page;
            group.totalPages = res.meta?.total_pages ?? 1;
          } else {
            group.error = res.message || 'Unable to load leads for this branch.';
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          group.isLoading = false;
          group.error = this.extractApiError(err);
          this.cdr.markForCheck();
        },
      });
    this.branchSubs.set(group.branch_name, sub);
  }

  onDimensionChange(groupBy: LeadBreakdownGroup, page = 1): void {
    this.dimensionSub?.unsubscribe();
    this.dimensionChart = { ...this.dimensionChart, groupBy, isLoading: true, error: '' };
    this.cdr.markForCheck();

    this.dimensionSub = this.leadService
      .getBreakdown({ ...this.activeQueryParams, group_by: groupBy, page, per_page: 100 })
      .subscribe({
        next: (res) => {
          const items = res.data || [];
          this.dimensionChart = {
            groupBy,
            items,
            displayItems: mapDimensionDisplayItems(items),
            meta: res.meta || null,
            isLoading: false,
            error: '',
          };
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.dimensionChart = {
            ...this.dimensionChart,
            isLoading: false,
            error: this.extractApiError(err),
          };
          this.cdr.markForCheck();
        },
      });
  }

  formatGroupValue(val: string | null): string {
    return formatBreakdownLabel(val);
  }

  get displayedBranches(): BranchLeadGroup[] {
    if (!this.analysisData) return [];
    const branches = this.analysisData.branches;
    const term = this.branchSearchTerm.toLowerCase().trim();
    if (this.cachedBranchesRef === branches && this.cachedFilterTerm === term) {
      return this.cachedFilteredBranches;
    }
    this.cachedBranchesRef = branches;
    this.cachedFilterTerm = term;
    this.cachedFilteredBranches = term
      ? branches.filter((b) => b.branch_name.toLowerCase().includes(term))
      : branches;
    return this.cachedFilteredBranches;
  }

  toggleBranch(group: BranchLeadGroup): void {
    group.isExpanded = !group.isExpanded;
    if (group.isExpanded && !group.isLoaded && !group.isLoading) {
      this.loadBranchLeads(group, 1);
    }
    this.cdr.markForCheck();
  }

  onSummaryCardClick(groupValue: string | null): void {
    if (this.dimensionChart.groupBy !== 'branch' || !this.analysisData) return;
    const label = formatBreakdownLabel(groupValue);
    this.branchSearchTerm = '';
    const idx = this.analysisData.branches.findIndex((b) => b.branch_name === label);
    if (idx === -1) return;

    const target = this.analysisData.branches[idx];
    target.isExpanded = true;
    if (!target.isLoaded && !target.isLoading) {
      this.loadBranchLeads(target, 1);
    }
    this.cdr.markForCheck();

    if (this.scrollTimer) clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      document.getElementById(`branch-group-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  toggleAllBranches(expand: boolean): void {
    if (!this.analysisData) return;
    this.analysisData.branches.forEach((b) => {
      b.isExpanded = expand;
      if (expand && !b.isLoaded && !b.isLoading && b.raw_value !== null) {
        this.loadBranchLeads(b, 1);
      }
    });
    this.cdr.markForCheck();
  }

  exportAllFiltered(): void {
    if (!this.analysisData || this.analysisData.summary.total_leads === 0 || this.isExportingAll) return;

    if (this.analysisData.summary.total_leads <= 100 && this.analysisData.branches.every((b) => b.isLoaded)) {
      const loadedLeads = this.analysisData.branches.flatMap((b) => b.leads);
      if (loadedLeads.length > 0) {
        exportLeadsToCsv(loadedLeads, `lead-analysis-all-branches-${this.todayIso()}`);
        this.toastService.success(`Exported ${loadedLeads.length} leads across all branches.`);
        return;
      }
    }

    this.exportSub?.unsubscribe();
    this.isExportingAll = true;
    this.cdr.markForCheck();

    if (this.activeQueryParams.module) {
      const exportParams = { ...this.activeQueryParams };
      delete exportParams.page;
      delete exportParams.per_page;
      this.exportSub = this.leadService.exportLeads(exportParams as LeadQueryParams).subscribe({
        next: (blob) => {
          this.isExportingAll = false;
          downloadBlobAsFile(blob, `lead-analysis-${this.activeQueryParams.module}-${this.todayIso()}.csv`);
          this.toastService.success('Exported all filtered leads.');
          this.cdr.markForCheck();
        },
        error: () => {
          this.isExportingAll = false;
          this.toastService.error('Failed to export filtered leads.');
          this.cdr.markForCheck();
        },
      });
      return;
    }

    this.exportSub = fetchAllQueryLeads(this.leadService, this.activeQueryParams).subscribe({
      next: (leads) => {
        this.isExportingAll = false;
        if (leads.length === 0) {
          this.toastService.warning('No leads to export.');
        } else {
          exportLeadsToCsv(leads, `lead-analysis-all-branches-${this.todayIso()}`);
          this.toastService.success(`Exported ${leads.length} leads across all branches.`);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isExportingAll = false;
        this.toastService.error('Failed to export filtered leads.');
        this.cdr.markForCheck();
      },
    });
  }

  exportBranch(branch: BranchLeadGroup, event?: MouseEvent): void {
    event?.stopPropagation();
    const safeBranch = branch.branch_name.replace(/[^a-zA-Z0-9]/g, '-');
    if (branch.isLoaded && branch.leads.length >= branch.total_leads) {
      exportLeadsToCsv(branch.leads, `leads-analysis-${safeBranch}-${this.todayIso()}`);
      this.toastService.success(`Exported ${branch.leads.length} leads for ${branch.branch_name}.`);
      return;
    }

    if (branch.raw_value === null) {
      this.toastService.warning('Export All Filtered includes unassigned branch rows.');
      return;
    }

    this.exportSub?.unsubscribe();
    this.exportingBranchName = branch.branch_name;
    this.cdr.markForCheck();
    this.exportSub = fetchAllQueryLeads(this.leadService, { ...this.activeQueryParams, branch: branch.raw_value }).subscribe({
      next: (leads) => {
        this.exportingBranchName = null;
        exportLeadsToCsv(leads, `leads-analysis-${safeBranch}-${this.todayIso()}`);
        this.toastService.success(`Exported ${leads.length} leads for ${branch.branch_name}.`);
        this.cdr.markForCheck();
      },
      error: () => {
        this.exportingBranchName = null;
        this.toastService.error(`Failed to export leads for ${branch.branch_name}.`);
        this.cdr.markForCheck();
      },
    });
  }

  analyzeTodayLeads(): void {
    const today = this.todayIso();
    this.router.navigate(['/leads/analysis'], {
      queryParams: { date_from: today, date_to: today },
    });
  }

  openLeadDetail(lead: LeadItem): void {
    this.selectedLeadForDetail = lead;
    this.cdr.markForCheck();
  }

  closeLeadDetail(): void {
    this.selectedLeadForDetail = null;
    this.cdr.markForCheck();
  }

  navigateToLeadList(): void {
    const queryParams = this.activeQueryParams.module
      ? { module: this.activeQueryParams.module }
      : undefined;
    this.router.navigate(['/leads'], { queryParams });
  }

  private todayIso(): string {
    return new Date().toISOString().split('T')[0];
  }

  private extractApiError(err: any): string {
    if (err?.name === 'TimeoutError') return 'Analysis request timed out after 30s. Try narrowing your date range or filters.';
    if (err?.status === 429) return 'Too many requests. Please wait a moment and retry.';
    return err?.error?.error?.message || err?.error?.message || 'Failed to load analysis data from server.';
  }
}
