export type DashboardTimeframe = 'today' | '7d' | '30d';
export type UtmAnalysisTab = 'utm_source' | 'utm_campaign';
export type WeeklyChartMode = 'bar' | 'line';

export interface DashboardModuleSummary {
  key: string;
  label: string;
  domain: string;
  todayLeads: number;
  yesterdayLeads: number;
  todayVerified: number;
  weeklyTotal: number;
  topSource: string;
  deltaPercent: string;
  isPositive: boolean;
}

export interface UtmPerformanceItem {
  name: string;
  medium: string;
  leads: number;
  verifiedCount: number;
  verifiedRate: number;
  sharePercent: number;
  badge: 'Top Performer' | 'High Intent' | 'Growing' | 'Steady';
}

export interface WeeklyDayPoint {
  dayLabel: string;
  dateLabel: string;
  leads: number;
  verified: number;
  heightPercent: number;
}

export interface ModuleWeeklySeries {
  moduleKey: string;
  moduleLabel: string;
  totalWeeklyLeads: number;
  dailyAverage: number;
  peakDayLabel: string;
  peakDayCount: number;
  days: WeeklyDayPoint[];
}

export interface DashboardModuleDataset {
  utmSources: Record<DashboardTimeframe, UtmPerformanceItem[]>;
  utmCampaigns: Record<DashboardTimeframe, UtmPerformanceItem[]>;
  weekly: ModuleWeeklySeries;
}
