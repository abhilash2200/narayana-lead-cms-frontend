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
import { Subscription, catchError, forkJoin, of } from 'rxjs';

import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TopbarComponent } from '../../components/topbar/topbar.component';
import { LeadDetailDrawerComponent } from '../leads/components/lead-detail-drawer/lead-detail-drawer.component';
import { ToastService } from '../../core/services/toast.service';
import {
  GlobalLeadQueryParams,
  LeadBreakdownGroup,
  LeadItem,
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
    LeadDetailDrawerComponent,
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
  private analysisSub?: Subscription;
  private dimensionSub?: Subscription;

  hasDataFilters = false;
  activeQueryParams: GlobalLeadQueryParams = {};
  activeFilterChips: ActiveFilterChip[] = [];

  isLoading = false;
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
    { key: 'utm_source', label: 'UTM Source' },
    { key: 'otp_validation', label: 'OTP Status' },
  ];

  dimensionChart: DimensionChartState = {
    groupBy: 'branch',
    items: [],
    meta: null,
    isLoading: false,
    error: '',
  };

  ngOnInit(): void {
    this.routeSub = this.route.queryParams.subscribe((rawParams) => {
      const parsed = parseAnalysisQueryParams(rawParams);
      this.activeQueryParams = parsed.params;
      this.activeFilterChips = parsed.chips;
      this.hasDataFilters = parsed.hasDataFilters;

      if (!this.hasDataFilters) {
        this.analysisSub?.unsubscribe();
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
    this.analysisSub?.unsubscribe();
    this.dimensionSub?.unsubscribe();
  }

  get activeModuleLabel(): string {
    return this.activeQueryParams.module || 'All Modules';
  }

  runAnalysis(): void {
    this.analysisSub?.unsubscribe();
    this.dimensionSub?.unsubscribe();
    this.isLoading = true;
    this.loadError = '';
    this.cdr.markForCheck();

    const dupRequest$ =
      this.activeQueryParams.phone_mode === 'unique'
        ? of(null)
        : this.activeQueryParams.phone_mode === 'duplicates_only'
          ? of({ useTotal: true as const })
          : this.leadService
              .queryLeads({ ...this.activeQueryParams, phone_mode: 'duplicates_only', page: 1, per_page: 1 })
              .pipe(catchError(() => of(null)));

    this.analysisSub = forkJoin({
      branchRes: this.leadService.getBreakdown({ ...this.activeQueryParams, group_by: 'branch', page: 1, per_page: 100 }),
      otpRes: this.leadService.getBreakdown({ ...this.activeQueryParams, group_by: 'otp_validation', page: 1, per_page: 25 }),
      utmRes: this.leadService.getBreakdown({ ...this.activeQueryParams, group_by: 'utm_source', page: 1, per_page: 25 }),
      dupRes: dupRequest$,
    }).subscribe({
      next: ({ branchRes, otpRes, utmRes, dupRes }) => {
        this.isLoading = false;
        const totalLeads = branchRes.meta?.total_leads ?? 0;
        let duplicatePhoneCount = 0;
        if (dupRes && 'useTotal' in dupRes) {
          duplicatePhoneCount = totalLeads;
        } else if (dupRes && 'meta' in dupRes) {
          duplicatePhoneCount = dupRes.meta?.filtered ?? 0;
        }

        this.analysisData = buildSummaryFromBreakdowns({
          totalLeads,
          branchItems: branchRes.data || [],
          totalBranches: branchRes.meta?.total_groups ?? 0,
          otpItems: otpRes.data || [],
          utmItems: utmRes.data || [],
          duplicatePhoneCount,
        });

        this.dimensionChart = {
          groupBy: 'branch',
          items: branchRes.data || [],
          meta: branchRes.meta || null,
          isLoading: false,
          error: '',
        };

        this.hydrateBranchRecords(totalLeads);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.analysisData = null;
        this.loadError = this.extractApiError(err);
        this.cdr.markForCheck();
      },
    });
  }

  private hydrateBranchRecords(totalLeads: number): void {
    if (!this.analysisData || totalLeads === 0) return;

    if (totalLeads <= 100) {
      this.leadService.queryLeads({ ...this.activeQueryParams, page: 1, per_page: 100 }).subscribe({
        next: (res) => {
          if (res.success && this.analysisData) {
            hydrateBranchesWithAllLeads(this.analysisData.branches, res.data || []);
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

    group.isLoading = true;
    group.error = '';
    this.cdr.markForCheck();

    this.leadService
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
  }

  onDimensionChange(groupBy: LeadBreakdownGroup, page = 1): void {
    this.dimensionSub?.unsubscribe();
    this.dimensionChart = { ...this.dimensionChart, groupBy, isLoading: true, error: '' };
    this.cdr.markForCheck();

    this.dimensionSub = this.leadService
      .getBreakdown({ ...this.activeQueryParams, group_by: groupBy, page, per_page: 25 })
      .subscribe({
        next: (res) => {
          this.dimensionChart = {
            groupBy,
            items: res.data || [],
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

  getGroupSharePercent(count: number): number {
    const total = this.dimensionChart.meta?.total_leads ?? this.analysisData?.summary.total_leads ?? 0;
    return total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0;
  }

  get displayedBranches(): BranchLeadGroup[] {
    if (!this.analysisData) return [];
    if (!this.branchSearchTerm.trim()) return this.analysisData.branches;
    const term = this.branchSearchTerm.toLowerCase().trim();
    return this.analysisData.branches.filter((b) => b.branch_name.toLowerCase().includes(term));
  }

  toggleBranch(group: BranchLeadGroup): void {
    group.isExpanded = !group.isExpanded;
    if (group.isExpanded && !group.isLoaded && !group.isLoading) {
      this.loadBranchLeads(group, 1);
    }
    this.cdr.markForCheck();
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
    this.isExportingAll = true;
    this.cdr.markForCheck();

    if (this.activeQueryParams.module) {
      const exportParams = { ...this.activeQueryParams };
      delete exportParams.page;
      delete exportParams.per_page;
      this.leadService.exportLeads(exportParams as LeadQueryParams).subscribe({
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

    fetchAllQueryLeads(this.leadService, this.activeQueryParams).subscribe({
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

    this.exportingBranchName = branch.branch_name;
    this.cdr.markForCheck();
    fetchAllQueryLeads(this.leadService, { ...this.activeQueryParams, branch: branch.raw_value }).subscribe({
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
    if (err?.status === 429) return 'Too many requests. Please wait a moment and retry.';
    return err?.error?.error?.message || err?.error?.message || 'Failed to load analysis data from server.';
  }
}
