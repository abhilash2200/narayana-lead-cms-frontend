import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardModuleSummary } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-module-kpis',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './dashboard-module-kpis.component.html',
})
export class DashboardModuleKpisComponent {
  @Input() modules: DashboardModuleSummary[] = [];
  @Input() selectedModuleKey = 'all';
  @Output() moduleSelected = new EventEmitter<string>();

  get totalTodayLeads(): number {
    return this.modules.reduce((sum, m) => sum + m.todayLeads, 0);
  }

  get totalTodayVerified(): number {
    return this.modules.reduce((sum, m) => sum + m.todayVerified, 0);
  }

  get totalVerifiedRate(): number {
    const total = this.totalTodayLeads;
    return total > 0 ? Number(((this.totalTodayVerified / total) * 100).toFixed(1)) : 0;
  }

  get totalDeltaPercent(): string {
    const today = this.totalTodayLeads;
    const yest = this.modules.reduce((sum, m) => sum + m.yesterdayLeads, 0);
    if (yest === 0) return today > 0 ? '+100%' : '0%';
    const diffPct = ((today - yest) / yest) * 100;
    return `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}%`;
  }

  getModuleVerifiedRate(mod: DashboardModuleSummary): number {
    return mod.todayLeads > 0
      ? Number(((mod.todayVerified / mod.todayLeads) * 100).toFixed(1))
      : 0;
  }

  getModuleTodayShare(mod: DashboardModuleSummary): number {
    const total = this.totalTodayLeads;
    return total > 0 ? Number(((mod.todayLeads / total) * 100).toFixed(1)) : 0;
  }
}
