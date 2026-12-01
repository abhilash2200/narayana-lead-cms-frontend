import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { DashboardComponent } from './dashboard.component';
import { LeadService } from '../../services/lead.service';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let leadService: LeadService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    leadService = TestBed.inject(LeadService);
  });

  it('should create and load live modules and leads from LeadService API', () => {
    const getModulesSpy = vi.spyOn(leadService, 'getModules').mockReturnValue(
      of({
        success: true,
        message: 'OK',
        data: [
          { key: 'wbnarayanaschools', label: 'WB Narayana Schools', match: 'exact', value: 'wbnarayanaschools' },
        ],
      })
    );
    const queryLeadsSpy = vi.spyOn(leadService, 'queryLeads').mockReturnValue(
      of({
        success: true,
        message: 'OK',
        data: [],
        meta: { page: 1, per_page: 100, total: 0, filtered: 0, total_pages: 1 },
      })
    );

    localStorage.clear();
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(getModulesSpy).toHaveBeenCalled();
    expect(component.filterState.selectedModuleKey).toBe(component.allModulesKey);
    expect(queryLeadsSpy).toHaveBeenCalled();
    expect(component.rawLeads).toEqual([]);
  });
});
