import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ChartMonthData {
  month: string;
  inboundVal: string;
  outboundVal: string;
  inboundHeight: number;
  outboundHeight: number;
}

@Component({
  selector: 'app-leads-bar-chart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './leads-bar-chart.component.html'
})
export class LeadsBarChartComponent {
  activeView: 'line' | 'bar' = 'line';
  activeMetric: 'all' | 'inbound' | 'outbound' = 'all';
  hoveredPoint: { month: string; inbound: string; outbound: string } | null = null;

  @Input() chartData: ChartMonthData[] = [];

  private getY(height: number): number {
    return 165 - (height / 100) * 150;
  }

  private getX(index: number): number {
    if (this.chartData.length <= 1) return 20;
    return 20 + index * (1160 / (this.chartData.length - 1));
  }

  get inboundChartPoints() {
    return this.chartData.map((item, index) => ({
      month: item.month,
      value: item.inboundVal,
      outboundValue: item.outboundVal,
      x: this.getX(index),
      y: this.getY(item.inboundHeight),
      height: item.inboundHeight
    }));
  }

  get outboundChartPoints() {
    return this.chartData.map((item, index) => ({
      month: item.month,
      value: item.outboundVal,
      x: this.getX(index),
      y: this.getY(item.outboundHeight),
      height: item.outboundHeight
    }));
  }

  get inboundPoints(): string {
    return this.inboundChartPoints.map(point => `${point.x},${point.y}`).join(' ');
  }

  get outboundPoints(): string {
    return this.outboundChartPoints.map(point => `${point.x},${point.y}`).join(' ');
  }

  get inboundAreaPoints(): string {
    const pts = this.inboundChartPoints;
    if (pts.length === 0) return '';
    const firstX = pts[0].x;
    const lastX = pts[pts.length - 1].x;
    return `${firstX},165 ` + pts.map(p => `${p.x},${p.y}`).join(' ') + ` ${lastX},165`;
  }
}
