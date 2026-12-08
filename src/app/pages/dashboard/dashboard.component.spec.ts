import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { DashboardComponent } from './dashboard.component';
import {
  LeadBreakdownParams,
  LeadBreakdownResponse,
  LeadDashboardParams,
  LeadDashboardResponse,
  LeadModulesResponse,
  LeadService,
} from '../../services/lead.service';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let leadService: LeadService;

  const mockModules: LeadModulesResponse = {
    success: true,
    message: 'OK',
    data: [
      { key: 'wbnarayanaschools', label: 'WB Narayana Schools', match: 'domain', value: 'wbnarayanaschools.in' },
      { key: 'odisha_schools', label: 'Odisha Schools', match: 'domain', value: 'narayanaschoolsodisha.com' },
    ],
  };

  function makeDashboardResponse(moduleKey: string | null, todayTotal: number, weeklyTotal: number): LeadDashboardResponse {
    return {
      success: true,
      message: 'OK',
      data: {
        date: '2026-12-08',
        yesterday_date: '2026-12-07',
        today: {
          total_leads: todayTotal,
          verified_count: Math.round(todayTotal * 0.8),
          verified_rate: 80,
          pending_count: Math.round(todayTotal * 0.2),
          pending_rate: 20,
          unique_phone_count: todayTotal,
          duplicate_count: 0,
          duplicate_rate: 0,
          test_count: 0,
          test_rate: 0,
          yesterday_leads: 10,
          vs_yesterday_diff: todayTotal - 10,
          vs_yesterday_percent: '+50.0%',
          is_positive_trend: true,
        },
        best_source: {
          source: 'google_search',
          lead_count: todayTotal,
          share_percent: 100,
          verified_count: Math.round(todayTotal * 0.8),
          verified_rate: 80,
        },
        top_sources: [],
        weekly: {
          date_from: '2026-12-02',
          date_to: '2026-12-08',
          days_count: 7,
          total_leads: weeklyTotal,
          avg_leads_per_day: Number((weeklyTotal / 7).toFixed(2)),
          active_days: 7,
          verified_count: Math.round(weeklyTotal * 0.8),
          verified_rate: 80,
          pending_count: Math.round(weeklyTotal * 0.2),
          pending_rate: 20,
          unique_phone_count: weeklyTotal,
          duplicate_count: 0,
          duplicate_rate: 0,
          best_source: null,
          best_day: { date: '2026-12-08', day_name: 'Tuesday', total_leads: todayTotal },
          days: [
            { date: '2026-12-02', day_label: '02/12', day_short: 'Wed', day_name: 'Wednesday', is_today: false, total_leads: 5, verified_count: 4, verified_rate: 80, pending_count: 1, pending_rate: 20, unique_phone_count: 5, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-03', day_label: '03/12', day_short: 'Thu', day_name: 'Thursday', is_today: false, total_leads: 6, verified_count: 5, verified_rate: 83.3, pending_count: 1, pending_rate: 16.7, unique_phone_count: 6, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-04', day_label: '04/12', day_short: 'Fri', day_name: 'Friday', is_today: false, total_leads: 7, verified_count: 6, verified_rate: 85.7, pending_count: 1, pending_rate: 14.3, unique_phone_count: 7, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-05', day_label: '05/12', day_short: 'Sat', day_name: 'Saturday', is_today: false, total_leads: 8, verified_count: 6, verified_rate: 75, pending_count: 2, pending_rate: 25, unique_phone_count: 8, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-06', day_label: '06/12', day_short: 'Sun', day_name: 'Sunday', is_today: false, total_leads: 9, verified_count: 7, verified_rate: 77.8, pending_count: 2, pending_rate: 22.2, unique_phone_count: 9, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-07', day_label: '07/12', day_short: 'Mon', day_name: 'Monday', is_today: false, total_leads: 10, verified_count: 8, verified_rate: 80, pending_count: 2, pending_rate: 20, unique_phone_count: 10, duplicate_count: 0, duplicate_rate: 0 },
            { date: '2026-12-08', day_label: '08/12', day_short: 'Tue', day_name: 'Tuesday', is_today: true, total_leads: todayTotal, verified_count: Math.round(todayTotal * 0.8), verified_rate: 80, pending_count: Math.round(todayTotal * 0.2), pending_rate: 20, unique_phone_count: todayTotal, duplicate_count: 0, duplicate_rate: 0 },
          ],
        },
      },
      meta: {
        module: moduleKey,
        date: '2026-12-08',
        exclude_test: false,
        phone_mode: 'all',
        name_mode: 'all',
      },
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    leadService = TestBed.inject(LeadService);

    vi.spyOn(leadService, 'getModules').mockReturnValue(of(mockModules));
    vi.spyOn(leadService, 'getDashboard').mockImplementation((params: LeadDashboardParams = {}) => {
      if (params.include_modules) {
        const wb = makeDashboardResponse('wbnarayanaschools', 25, 140);
        const odisha = makeDashboardResponse('odisha_schools', 15, 90);
        const allRes = makeDashboardResponse(null, 40, 230);
        allRes.data.modules = [
          {
            key: 'wbnarayanaschools',
            label: 'WB Narayana Schools',
            match: 'domain',
            value: 'wbnarayanaschools.in',
            today: wb.data.today,
            best_source: wb.data.best_source,
            weekly: wb.data.weekly,
          },
          {
            key: 'odisha_schools',
            label: 'Odisha Schools',
            match: 'domain',
            value: 'narayanaschoolsodisha.com',
            today: odisha.data.today,
            best_source: odisha.data.best_source,
            weekly: odisha.data.weekly,
          },
        ];
        return of(allRes);
      }
      if (params.module === 'wbnarayanaschools') {
        return of(makeDashboardResponse('wbnarayanaschools', 25, 140));
      }
      if (params.module === 'odisha_schools') {
        return of(makeDashboardResponse('odisha_schools', 15, 90));
      }
      return of(makeDashboardResponse(null, 40, 230));
    });
    vi.spyOn(leadService, 'getBreakdown').mockImplementation((params: LeadBreakdownParams) => {
      const isCampaign = params.group_by === 'utm_campaign';
      const is7d = params.date_from !== params.date_to;
      const res: LeadBreakdownResponse = {
        success: true,
        message: 'OK',
        data: [
          {
            value: isCampaign ? 'WB_Narayana_Schools_Search_2027' : 'google_search',
            lead_count: is7d ? 120 : 20,
            share_percent: 100,
            verified_count: is7d ? 96 : 16,
            verified_rate: 80,
          },
        ],
        meta: {
          group_by: params.group_by,
          page: 1,
          per_page: 8,
          total_groups: 1,
          total_leads: is7d ? 120 : 20,
          total_pages: 1,
        },
      };
      return of(res);
    });
  });

  it('should load module KPIs, UTM performance, and weekly graph from LeadService', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.modules.length).toBe(2);
    expect(component.modules[0].key).toBe('wbnarayanaschools');
    expect(component.modules[0].todayLeads).toBe(25);
    expect(component.activeUtmItems.length).toBe(1);
    expect(component.activeWeeklySeries.days.length).toBe(7);
    expect(component.activeWeeklySeries.totalWeeklyLeads).toBe(230);
  });

  it('should switch active module, UTM tab, timeframe, and weekly chart mode cleanly', () => {
    fixture.detectChanges();

    component.selectModule('wbnarayanaschools');
    expect(component.selectedModuleKey).toBe('wbnarayanaschools');
    expect(component.activeModuleLabel).toBe('WB Narayana Schools');
    expect(component.activeWeeklySeries.moduleKey).toBe('wbnarayanaschools');
    expect(component.activeWeeklySeries.totalWeeklyLeads).toBe(140);

    component.setUtmTab('utm_campaign');
    expect(component.activeUtmItems[0].name).toBe('WB_Narayana_Schools_Search_2027');

    const todayLeads = component.activeUtmItems[0].leads;
    component.setUtmTimeframe('7d');
    expect(component.activeUtmItems[0].leads).toBeGreaterThan(todayLeads);

    component.setWeeklyChartMode('line');
    expect(component.weeklyChartMode).toBe('line');

    component.selectModule('odisha_schools');
    expect(component.selectedModuleKey).toBe('odisha_schools');
    expect(component.activeModuleLabel).toBe('Odisha Schools');
    expect(component.activeWeeklySeries.moduleKey).toBe('odisha_schools');

    // Clicking active module toggles back to 'all'
    component.selectModule('odisha_schools');
    expect(component.selectedModuleKey).toBe('all');
  });
});
