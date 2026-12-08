import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  DashboardTimeframe,
  UtmAnalysisTab,
  UtmPerformanceItem,
} from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-utm-analysis',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './dashboard-utm-analysis.component.html',
})
export class DashboardUtmAnalysisComponent {
  @Input() moduleLabel = 'All Modules Combined';
  @Input() activeTab: UtmAnalysisTab = 'utm_source';
  @Input() timeframe: DashboardTimeframe = 'today';
  @Input() items: UtmPerformanceItem[] = [];

  @Output() tabChanged = new EventEmitter<UtmAnalysisTab>();
  @Output() timeframeChanged = new EventEmitter<DashboardTimeframe>();

  get topPerformer(): UtmPerformanceItem | null {
    return this.items[0] ?? null;
  }

  get totalTrackedLeads(): number {
    return this.items.reduce((sum, item) => sum + item.leads, 0);
  }

  getBadgeClasses(badge: UtmPerformanceItem['badge']): string {
    switch (badge) {
      case 'Top Performer':
        return 'bg-[#eef7fc] border-[#b5def3] text-[#137cbc]';
      case 'High Intent':
        return 'bg-emerald-50 border-emerald-200 text-emerald-700';
      case 'Growing':
        return 'bg-sky-50 border-sky-200 text-sky-700';
      default:
        return 'bg-slate-100 border-slate-200 text-slate-600';
    }
  }
}
