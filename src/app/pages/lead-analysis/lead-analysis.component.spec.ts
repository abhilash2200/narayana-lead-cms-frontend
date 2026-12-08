import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';

import { LeadAnalysisComponent } from './lead-analysis.component';
import { ToastService } from '../../core/services/toast.service';
import { LeadBreakdownGroup, LeadService } from '../../services/lead.service';

describe('LeadAnalysisComponent', () => {
  let component: LeadAnalysisComponent;
  let fixture: ComponentFixture<LeadAnalysisComponent>;
  let leadService: LeadService;
  let toastService: ToastService;
  let router: Router;
  let queryParams$: BehaviorSubject<Record<string, string>>;

  beforeEach(async () => {
    queryParams$ = new BehaviorSubject<Record<string, string>>({});

    await TestBed.configureTestingModule({
      imports: [LeadAnalysisComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        {
          provide: ActivatedRoute,
          useValue: { queryParams: queryParams$.asObservable() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LeadAnalysisComponent);
    component = fixture.componentInstance;
    leadService = TestBed.inject(LeadService);
    toastService = TestBed.inject(ToastService);
    router = TestBed.inject(Router);
  });

  function mockBreakdownsAndLeads() {
    vi.spyOn(leadService, 'getModules').mockReturnValue(
      of({
        success: true,
        message: 'OK',
        data: [
          { key: 'wbnarayanaschools', label: 'WB Narayana Schools', match: 'domain', value: 'wbnarayanaschools.in' },
        ],
      })
    );
    vi.spyOn(leadService, 'getFilterOptions').mockReturnValue(
      of({
        success: true,
        data: { cities: ['Kolkata'], branches: ['Salt Lake', 'Howrah'] },
      })
    );
    vi.spyOn(leadService, 'getBreakdown').mockImplementation((params) => {
      const groupBy: LeadBreakdownGroup = params.group_by;
      if (groupBy === 'branch') {
        return of({
          success: true,
          message: 'OK',
          data: [
            { value: 'Salt Lake', lead_count: 5, share_percent: 62.5, avg_leads_per_day: 5 },
            { value: 'Howrah', lead_count: 2, share_percent: 25, avg_leads_per_day: 2 },
            { value: null, lead_count: 1, share_percent: 12.5, avg_leads_per_day: 1 },
          ],
          meta: {
            group_by: 'branch',
            page: 1,
            per_page: 100,
            total_groups: 3,
            total_leads: 8,
            total_pages: 1,
            calendar_days: 1,
            active_days: 1,
            avg_leads_per_day: 8,
            avg_leads_per_active_day: 8,
            verified_count: 7,
            verified_rate: 87.5,
            pending_count: 1,
            duplicate_count: 1,
          },
        });
      }
      if (groupBy === 'otp_validation') {
        return of({
          success: true,
          message: 'OK',
          data: [
            { value: 'VALID', lead_count: 7 },
            { value: 'INVALID', lead_count: 1 },
          ],
          meta: { group_by: 'otp_validation', page: 1, per_page: 25, total_groups: 2, total_leads: 8, total_pages: 1 },
        });
      }
      return of({
        success: true,
        message: 'OK',
        data: [
          { value: 'google', lead_count: 6 },
          { value: null, lead_count: 2 },
        ],
        meta: { group_by: groupBy, page: 1, per_page: 25, total_groups: 2, total_leads: 8, total_pages: 1 },
      });
    });

    vi.spyOn(leadService, 'queryLeads').mockImplementation((params) => {
      if (params.phone_mode === 'duplicates_only' && params.per_page === 1) {
        return of({
          success: true,
          message: 'OK',
          data: [],
          meta: { page: 1, per_page: 1, total: 8, filtered: 2, total_pages: 1 },
        });
      }
      return of({
        success: true,
        message: 'OK',
        data: [
          {
            id: 101,
            entrydate: '2026-12-01 10:00:00',
            name: 'Rohan Gupta',
            parent_email: 'rohan@example.com',
            phone: '9876543210',
            otp_validation: 'VALID',
            branch: 'Salt Lake',
            utm_source: 'google',
            phone_duplicate_count: 2,
          },
          {
            id: 102,
            entrydate: '2026-12-01 11:00:00',
            name: 'Aanya Roy',
            parent_email: 'aanya@example.com',
            phone: '9830123456',
            otp_validation: 'INVALID',
            branch: 'Howrah',
            utm_source: 'google',
          },
        ],
        meta: { page: 1, per_page: 100, total: 8, filtered: 8, total_pages: 1 },
      });
    });
  }

  it('should require filters when no filter query params are provided', () => {
    fixture.detectChanges();
    expect(component.hasDataFilters).toBe(false);
    expect(component.analysisData).toBeNull();
  });

  it('should run live breakdown + query analysis when filter params exist', () => {
    mockBreakdownsAndLeads();
    queryParams$.next({ date_from: '2026-12-01', date_to: '2026-12-01' });
    fixture.detectChanges();

    expect(component.hasDataFilters).toBe(true);
    expect(component.analysisData).toBeTruthy();
    expect(component.analysisData?.summary.total_leads).toBe(8);
    expect(component.analysisData?.summary.total_branches).toBe(3);
    expect(component.analysisData?.summary.otp_validation_rate).toBe(87.5);
    expect(component.analysisData?.summary.duplicate_phone_count).toBe(1);
    expect(component.analysisData?.summary.top_utm_source).toBe('google');
    expect(component.analysisData?.branches[2].branch_name).toBe('Not Specified');
  });

  it('should filter branches by search term and switch dimensions via breakdown API', () => {
    mockBreakdownsAndLeads();
    queryParams$.next({ city: 'Kolkata' });
    fixture.detectChanges();

    expect(component.displayedBranches.length).toBe(3);
    component.branchSearchTerm = 'Salt Lake';
    expect(component.displayedBranches.length).toBe(1);

    component.onDimensionChange('city');
    expect(component.dimensionChart.groupBy).toBe('city');
    expect(component.formatGroupValue(null)).toBe('Not Specified');
  });

  it('should export branch leads and trigger toast', () => {
    mockBreakdownsAndLeads();
    queryParams$.next({ date_from: '2026-12-01' });
    fixture.detectChanges();

    const toastSpy = vi.spyOn(toastService, 'success');
    const saltLake = component.analysisData!.branches[0];
    saltLake.total_leads = saltLake.leads.length;
    component.exportBranch(saltLake);
    expect(toastSpy).toHaveBeenCalledWith(expect.stringContaining('Exported 1 leads for Salt Lake'));
  });

  it('should navigate to today leads analysis preset', () => {
    const navSpy = vi.spyOn(router, 'navigate');
    fixture.detectChanges();
    component.analyzeTodayLeads();
    expect(navSpy).toHaveBeenCalledWith(
      ['/leads/analysis'],
      expect.objectContaining({ queryParams: expect.objectContaining({ date_from: expect.any(String) }) })
    );
  });

  it('should apply inline module, date preset, and remove filter chips via router queryParams', () => {
    mockBreakdownsAndLeads();
    const navSpy = vi.spyOn(router, 'navigate');
    queryParams$.next({ date_from: '2026-12-01', date_to: '2026-12-01', city: 'Kolkata' });
    fixture.detectChanges();

    expect(component.availableModules.length).toBe(1);

    component.onModuleFormChange('wbnarayanaschools');
    expect(navSpy).toHaveBeenCalledWith(
      ['/leads/analysis'],
      expect.objectContaining({
        queryParams: expect.objectContaining({ module: 'wbnarayanaschools', city: 'Kolkata' }),
        replaceUrl: true,
      })
    );

    component.removeFilterChip('city');
    expect(navSpy).toHaveBeenLastCalledWith(
      ['/leads/analysis'],
      expect.objectContaining({
        queryParams: expect.not.objectContaining({ city: 'Kolkata' }),
        replaceUrl: true,
      })
    );

    component.applyDatePreset('7d');
    expect(navSpy).toHaveBeenLastCalledWith(
      ['/leads/analysis'],
      expect.objectContaining({
        queryParams: expect.objectContaining({ date_from: expect.any(String), date_to: expect.any(String) }),
        replaceUrl: true,
      })
    );
  });
});
