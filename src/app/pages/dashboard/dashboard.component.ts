import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TopbarComponent } from '../../components/topbar/topbar.component';
import { AuthService } from '../../services/auth.service';
import {
  LeadBreakdownItem,
  LeadDashboardData,
  LeadDashboardModuleItem,
  LeadService,
} from '../../services/lead.service';
import {
  DashboardModuleSummary,
  DashboardTimeframe,
  ModuleWeeklySeries,
  UtmAnalysisTab,
  UtmPerformanceItem,
  WeeklyChartMode,
  WeeklyDayPoint,
} from './models/dashboard.model';
import { DashboardModuleKpisComponent } from './components/dashboard-module-kpis/dashboard-module-kpis.component';
import { DashboardUtmAnalysisComponent } from './components/dashboard-utm-analysis/dashboard-utm-analysis.component';
import { DashboardWeeklyChartComponent } from './components/dashboard-weekly-chart/dashboard-weekly-chart.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    TopbarComponent,
    SidebarComponent,
    DashboardModuleKpisComponent,
    DashboardUtmAnalysisComponent,
    DashboardWeeklyChartComponent,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly leadService = inject(LeadService);
  private readonly destroyRef = inject(DestroyRef);

  readonly todayFormattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly modulesSignal = signal<DashboardModuleSummary[]>([]);
  readonly weeklyByModuleSignal = signal<Record<string, ModuleWeeklySeries>>({});
  readonly utmItemsSignal = signal<UtmPerformanceItem[]>([]);
  readonly selectedModuleKeySignal = signal<string>('all');
  readonly utmTabSignal = signal<UtmAnalysisTab>('utm_source');
  readonly utmTimeframeSignal = signal<DashboardTimeframe>('today');
  readonly weeklyChartModeSignal = signal<WeeklyChartMode>('bar');
  readonly isLoadingSignal = signal<boolean>(false);
  readonly isUtmLoadingSignal = signal<boolean>(false);
  readonly errorMessageSignal = signal<string | null>(null);
  readonly referenceDateSignal = signal<string>(this.formatIsoDate(new Date()));

  private utmCache = new Map<string, UtmPerformanceItem[]>();

  ngOnInit(): void {
    this.loadDashboard();
  }

  get modules(): DashboardModuleSummary[] {
    return this.modulesSignal();
  }

  get selectedModuleKey(): string {
    return this.selectedModuleKeySignal();
  }

  get utmTab(): UtmAnalysisTab {
    return this.utmTabSignal();
  }

  get utmTimeframe(): DashboardTimeframe {
    return this.utmTimeframeSignal();
  }

  get weeklyChartMode(): WeeklyChartMode {
    return this.weeklyChartModeSignal();
  }

  get isLoading(): boolean {
    return this.isLoadingSignal();
  }

  get isUtmLoading(): boolean {
    return this.isUtmLoadingSignal();
  }

  get errorMessage(): string | null {
    return this.errorMessageSignal();
  }

  get userName(): string {
    const user = this.authService.currentUser() ?? this.authService.getUser();
    return user?.name || 'Admin';
  }

  get activeModuleLabel(): string {
    const key = this.selectedModuleKeySignal();
    const mods = this.modulesSignal();
    if (key === 'all') return `All ${mods.length} Modules`;
    return mods.find((m) => m.key === key)?.label || `All ${mods.length} Modules`;
  }

  get activeUtmItems(): UtmPerformanceItem[] {
    return this.utmItemsSignal();
  }

  get activeWeeklySeries(): ModuleWeeklySeries {
    const key = this.selectedModuleKeySignal();
    const map = this.weeklyByModuleSignal();
    return (
      map[key] ??
      map['all'] ?? {
        moduleKey: key,
        moduleLabel: this.activeModuleLabel,
        totalWeeklyLeads: 0,
        dailyAverage: 0,
        peakDayLabel: '—',
        peakDayCount: 0,
        days: [],
      }
    );
  }

  loadDashboard(): void {
    this.isLoadingSignal.set(true);
    this.errorMessageSignal.set(null);

    this.leadService
      .getDashboard({ include_modules: true })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const data = res.data;
          const moduleItems = data.modules ?? [];
          const weeklyMap: Record<string, ModuleWeeklySeries> = {
            all: this.mapWeeklySeries(
              'all',
              `All ${moduleItems.length} Modules`,
              data.weekly
            ),
          };

          const summaries: DashboardModuleSummary[] = moduleItems.map(
            (mod: LeadDashboardModuleItem) => {
              weeklyMap[mod.key] = this.mapWeeklySeries(mod.key, mod.label, mod.weekly);
              return this.mapModuleSummary(mod);
            }
          );

          this.referenceDateSignal.set(data.date);
          this.modulesSignal.set(summaries);
          this.weeklyByModuleSignal.set(weeklyMap);
          this.isLoadingSignal.set(false);
          this.loadUtmPerformance();
        },
        error: () => {
          this.errorMessageSignal.set('Failed to load dashboard metrics. Please try again.');
          this.isLoadingSignal.set(false);
        },
      });
  }

  selectModule(moduleKey: string): void {
    const current = this.selectedModuleKeySignal();
    const next = moduleKey === current && moduleKey !== 'all' ? 'all' : moduleKey;
    this.selectedModuleKeySignal.set(next);
    this.loadUtmPerformance();
  }

  setUtmTab(tab: UtmAnalysisTab): void {
    if (this.utmTabSignal() === tab) return;
    this.utmTabSignal.set(tab);
    this.loadUtmPerformance();
  }

  setUtmTimeframe(tf: DashboardTimeframe): void {
    if (this.utmTimeframeSignal() === tf) return;
    this.utmTimeframeSignal.set(tf);
    this.loadUtmPerformance();
  }

  setWeeklyChartMode(mode: WeeklyChartMode): void {
    this.weeklyChartModeSignal.set(mode);
  }

  private loadUtmPerformance(): void {
    const moduleKey = this.selectedModuleKeySignal();
    const tab = this.utmTabSignal();
    const tf = this.utmTimeframeSignal();
    const cacheKey = `${moduleKey}|${tab}|${tf}`;

    const cached = this.utmCache.get(cacheKey);
    if (cached) {
      this.utmItemsSignal.set(cached);
      return;
    }

    const { dateFrom, dateTo } = this.resolveTimeframeDates(tf);
    this.isUtmLoadingSignal.set(true);

    this.leadService
      .getBreakdown({
        module: moduleKey === 'all' ? undefined : moduleKey,
        group_by: tab,
        date_from: dateFrom,
        date_to: dateTo,
        per_page: 8,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const items = this.mapBreakdownToUtmItems(res.data ?? [], tab);
          this.utmCache.set(cacheKey, items);
          this.utmItemsSignal.set(items);
          this.isUtmLoadingSignal.set(false);
        },
        error: () => {
          this.utmItemsSignal.set([]);
          this.isUtmLoadingSignal.set(false);
        },
      });
  }

  private mapModuleSummary(mod: LeadDashboardModuleItem): DashboardModuleSummary {
    return {
      key: mod.key,
      label: mod.label,
      domain: mod.value || mod.match || mod.key,
      todayLeads: mod.today.total_leads,
      yesterdayLeads: mod.today.yesterday_leads,
      todayVerified: mod.today.verified_count,
      weeklyTotal: mod.weekly.total_leads,
      topSource: mod.best_source?.source ?? 'Direct / Organic',
      deltaPercent: mod.today.vs_yesterday_percent,
      isPositive: mod.today.is_positive_trend,
    };
  }

  private mapWeeklySeries(
    moduleKey: string,
    moduleLabel: string,
    weekly: LeadDashboardData['weekly']
  ): ModuleWeeklySeries {
    const rawDays = weekly?.days ?? [];
    const maxLeads = Math.max(...rawDays.map((d) => d.total_leads), 0);

    const days: WeeklyDayPoint[] = rawDays.map((d) => ({
      dayLabel: d.day_short,
      dateLabel: this.formatShortDate(d.date),
      leads: d.total_leads,
      verified: d.verified_count,
      heightPercent:
        maxLeads > 0
          ? Math.max(d.total_leads > 0 ? 8 : 0, Math.round((d.total_leads / maxLeads) * 100))
          : 0,
    }));

    const bestDay = weekly?.best_day;
    const peakDayLabel = bestDay
      ? `${bestDay.day_name.slice(0, 3)} (${this.formatShortDate(bestDay.date)})`
      : '—';

    return {
      moduleKey,
      moduleLabel,
      totalWeeklyLeads: weekly?.total_leads ?? 0,
      dailyAverage: weekly?.avg_leads_per_day ?? 0,
      peakDayLabel,
      peakDayCount: bestDay?.total_leads ?? 0,
      days,
    };
  }

  private mapBreakdownToUtmItems(
    rows: LeadBreakdownItem[],
    tab: UtmAnalysisTab
  ): UtmPerformanceItem[] {
    return rows.map((row, idx) => {
      const verifiedRate = row.verified_rate ?? 0;
      let badge: UtmPerformanceItem['badge'] = 'Steady';
      if (idx === 0) {
        badge = 'Top Performer';
      } else if (verifiedRate >= 85) {
        badge = 'High Intent';
      } else if (idx <= 2) {
        badge = 'Growing';
      }

      return {
        name: row.value || 'Direct / Organic',
        medium: tab === 'utm_source' ? 'Source' : 'Campaign',
        leads: row.lead_count,
        verifiedCount: row.verified_count ?? 0,
        verifiedRate,
        sharePercent: row.share_percent ?? 0,
        badge,
      };
    });
  }

  private resolveTimeframeDates(tf: DashboardTimeframe): { dateFrom: string; dateTo: string } {
    const refStr = this.referenceDateSignal();
    const refDate = new Date(`${refStr}T00:00:00`);
    const offsetDays = tf === 'today' ? 0 : tf === '7d' ? 6 : 29;
    const fromDate = new Date(refDate);
    fromDate.setDate(refDate.getDate() - offsetDays);
    return {
      dateFrom: this.formatIsoDate(fromDate),
      dateTo: refStr,
    };
  }

  private formatIsoDate(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private formatShortDate(isoDate: string): string {
    const d = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
