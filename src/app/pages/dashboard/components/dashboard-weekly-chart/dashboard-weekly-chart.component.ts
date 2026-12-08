import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  DashboardModuleSummary,
  ModuleWeeklySeries,
  WeeklyChartMode,
} from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-weekly-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './dashboard-weekly-chart.component.html',
})
export class DashboardWeeklyChartComponent {
  @Input() series!: ModuleWeeklySeries;
  @Input() allModules: DashboardModuleSummary[] = [];
  @Input() selectedModuleKey = 'all';
  @Input() chartMode: WeeklyChartMode = 'bar';

  @Output() chartModeChanged = new EventEmitter<WeeklyChartMode>();
  @Output() moduleSelected = new EventEmitter<string>();

  hoveredIndex: number | null = null;

  get linePoints(): { x: number; y: number; leads: number; dayLabel: string; dateLabel: string }[] {
    const days = this.series?.days || [];
    if (days.length === 0) return [];
    const maxLeads = Math.max(...days.map((d) => d.leads), 1);
    return days.map((d, idx) => {
      const x = days.length === 1 ? 260 : 30 + idx * (460 / (days.length - 1));
      const y = 140 - (d.leads / maxLeads) * 112;
      return { x, y, leads: d.leads, dayLabel: d.dayLabel, dateLabel: d.dateLabel };
    });
  }

  get polylinePath(): string {
    return this.linePoints.map((p) => `${p.x},${p.y}`).join(' ');
  }

  get areaPath(): string {
    const pts = this.linePoints;
    if (pts.length === 0) return '';
    return `${pts[0].x},140 ${this.polylinePath} ${pts[pts.length - 1].x},140`;
  }

  get totalAllModulesWeekly(): number {
    return this.allModules.reduce((sum, m) => sum + m.weeklyTotal, 0) || 1;
  }

  get topWeeklyModules(): DashboardModuleSummary[] {
    const top4 = this.allModules.slice(0, 4);
    if (this.selectedModuleKey !== 'all' && !top4.some((m) => m.key === this.selectedModuleKey)) {
      const selected = this.allModules.find((m) => m.key === this.selectedModuleKey);
      if (selected) return [selected, ...top4.slice(0, 3)];
    }
    return top4;
  }

  get remainingWeeklyTotal(): number {
    const shownKeys = new Set(this.topWeeklyModules.map((m) => m.key));
    return this.allModules
      .filter((m) => !shownKeys.has(m.key))
      .reduce((sum, m) => sum + m.weeklyTotal, 0);
  }

  get remainingModulesCount(): number {
    return Math.max(0, this.allModules.length - this.topWeeklyModules.length);
  }

  get remainingWeeklyShare(): number {
    return Number(((this.remainingWeeklyTotal / this.totalAllModulesWeekly) * 100).toFixed(1));
  }

  getModuleWeeklyShare(mod: DashboardModuleSummary): number {
    return Number(((mod.weeklyTotal / this.totalAllModulesWeekly) * 100).toFixed(1));
  }
}
