import {
  ALL_MODULES_KEY,
  buildAnalysisRouteQueryParams,
  constructLeadQueryParams,
  hasDataFilterCriteria,
} from './lead-query.builder';
import { BackendLeadFilters } from '../models/lead-filter.types';

const emptyBackendFilters: BackendLeadFilters = {
  otp_validation: '',
  city: '',
  branch: '',
  class: '',
  board: '',
  class_category: '',
  reservation_type: '',
  redirect_from: '',
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
};

describe('lead-query.builder Global Query & Analysis Helpers', () => {
  it('should omit module when ALL_MODULES_KEY is passed', () => {
    const params = constructLeadQueryParams({
      selectedModuleKey: ALL_MODULES_KEY,
      currentPage: 1,
      perPage: 25,
      phoneMode: 'all',
      nameMode: 'all',
      searchTerm: 'Rahul',
      backendFilters: emptyBackendFilters,
    });
    expect(params.module).toBeUndefined();
    expect(params.search).toBe('Rahul');
  });

  it('should forward only active filter criteria to /leads/analysis route', () => {
    const qp = buildAnalysisRouteQueryParams({
      module: ALL_MODULES_KEY,
      page: 2,
      per_page: 50,
      sort_by: 'id',
      sort_order: 'desc',
      phone_mode: 'all',
      name_mode: 'all',
      date_from: '2026-12-01',
      city: 'Kolkata',
    });
    expect(qp).toEqual({ date_from: '2026-12-01', city: 'Kolkata' });
  });

  it('should require non-sort filter criteria in hasDataFilterCriteria', () => {
    expect(
      hasDataFilterCriteria({
        searchTerm: '',
        excludeSearchTerm: '',
        excludeTest: false,
        exactName: '',
        exactPhone: '',
        phoneMode: 'all',
        nameMode: 'all',
        dateFrom: '',
        dateTo: '',
        activeBackendFilterCount: 0,
      })
    ).toBe(false);

    expect(
      hasDataFilterCriteria({
        searchTerm: '',
        excludeSearchTerm: '',
        excludeTest: false,
        exactName: '',
        exactPhone: '',
        phoneMode: 'unique',
        nameMode: 'all',
        dateFrom: '',
        dateTo: '',
        activeBackendFilterCount: 0,
      })
    ).toBe(true);
  });
});
