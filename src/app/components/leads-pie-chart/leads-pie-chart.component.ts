import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface LeadCategory {
  name: string;
  source: string;
  count: number;
  percentage: number;
  colorClass: string;
}

@Component({
  selector: 'app-leads-pie-chart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './leads-pie-chart.component.html',
})
export class LeadsPieChartComponent {
  @Input() categories: LeadCategory[] = [];
}
