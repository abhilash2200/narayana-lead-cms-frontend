import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-stats',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stats.component.html',
})
export class StatsComponent {
  @Input() totalLeads = 0;
  @Input() todayLeads = 0;
  @Input() otpVerified = 0;
  @Input() conversionRate = 0;
  @Input() totalLeadsTrend = '';
  @Input() todayLeadsTrend = '';
  @Input() otpRate = 0;
  @Input() timeFrameLabel = '';

  formatNumber(value: number): string {
    if (value >= 1000) {
      return (value / 1000).toFixed(2) + 'K';
    }
    return new Intl.NumberFormat('en-IN').format(value);
  }
}
