import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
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

  it('should create without making any LeadService API calls or using mock data', () => {
    const getModulesSpy = vi.spyOn(leadService, 'getModules');
    const queryLeadsSpy = vi.spyOn(leadService, 'queryLeads');
    const getLeadsSpy = vi.spyOn(leadService, 'getLeads');

    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.shortcuts.length).toBeGreaterThan(0);
    expect(getModulesSpy).not.toHaveBeenCalled();
    expect(queryLeadsSpy).not.toHaveBeenCalled();
    expect(getLeadsSpy).not.toHaveBeenCalled();
  });
});
