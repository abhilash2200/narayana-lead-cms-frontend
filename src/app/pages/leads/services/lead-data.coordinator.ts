import { Injectable, inject } from '@angular/core';
import { Subject, Subscription, of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  switchMap,
  timeout,
} from 'rxjs/operators';
import {
  GlobalLeadQueryParams,
  LeadItem,
  LeadMeta,
  LeadQueryParams,
  LeadService,
} from '../../../services/lead.service';
import { ALL_MODULES_KEY } from '../utils/lead-query.builder';

interface CachedLeadPage {
  leads: LeadItem[];
  meta: LeadMeta;
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 25;
const REQUEST_TIMEOUT_MS = 30_000;
const SLOW_REQUEST_THRESHOLD_MS = 2_500;

@Injectable({
  providedIn: 'root',
})
export class LeadDataCoordinator {
  private readonly leadService = inject(LeadService);

  private readonly pageCache = new Map<string, CachedLeadPage>();
  private readonly fetchTrigger$ = new Subject<LeadQueryParams>();
  private readonly searchSubject = new Subject<string>();
  private readonly excludeSearchSubject = new Subject<string>();
  private readonly exactDuplicateSubject = new Subject<void>();
  private readonly dateSubject = new Subject<void>();

  private fetchSub?: Subscription;
  private searchSub?: Subscription;
  private excludeSub?: Subscription;
  private duplicateSub?: Subscription;
  private dateSub?: Subscription;
  private slowTimer?: ReturnType<typeof setTimeout>;
  private requestStartedAt = 0;

  init(callbacks: {
    onFetchStart: () => void;
    onSlowRequest?: () => void;
    onFetchSuccess: (leads: LeadItem[], meta: LeadMeta, cacheKey: string, elapsedMs?: number) => void;
    onFetchError: (error: string) => void;
    onSearchChange: (term: string) => void;
    onExcludeSearchChange: (term: string) => void;
    onExactDuplicateChange: () => void;
    onDateChange: () => void;
  }): void {
    this.fetchSub = this.fetchTrigger$
      .pipe(
        switchMap((params) => {
          this.clearSlowTimer();
          this.requestStartedAt = performance.now();
          callbacks.onFetchStart();
          this.slowTimer = setTimeout(() => callbacks.onSlowRequest?.(), SLOW_REQUEST_THRESHOLD_MS);

          const hasSpecificModule = Boolean(
            params.module && params.module !== ALL_MODULES_KEY
          );
          const request$ = hasSpecificModule
            ? this.leadService.getLeads(params as LeadQueryParams)
            : this.leadService.queryLeads(params as GlobalLeadQueryParams);

          return request$.pipe(
            timeout(REQUEST_TIMEOUT_MS),
            catchError((err) => {
              this.clearSlowTimer();
              console.error('Fetch leads error:', err);
              const isTimeout = err?.name === 'TimeoutError';
              const apiMsg = isTimeout
                ? 'Server took longer than 30s to respond. Try narrowing your date range or selecting a specific module.'
                : err?.error?.error?.message ||
                  err?.error?.message ||
                  (err?.status === 429
                    ? 'Too many requests. Please wait a moment and try again.'
                    : 'Failed to load leads from server.');
              return of({
                success: false,
                message: apiMsg,
                data: [] as LeadItem[],
                meta: {} as LeadMeta,
              });
            })
          );
        })
      )
      .subscribe((res) => {
        this.clearSlowTimer();
        const elapsedMs = Math.round(performance.now() - this.requestStartedAt);
        if (res.success) {
          const leads = res.data || [];
          const meta = res.meta ?? {
            page: 1,
            per_page: 25,
            total: leads.length,
            filtered: leads.length,
            total_pages: 1,
          };
          callbacks.onFetchSuccess(leads, meta, JSON.stringify(this.currentParams), elapsedMs);
        } else {
          callbacks.onFetchError(res.message || 'Unable to load leads.');
        }
      });

    this.searchSub = this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe((t) => callbacks.onSearchChange(t));

    this.excludeSub = this.excludeSearchSubject
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe((t) => callbacks.onExcludeSearchChange(t));

    this.duplicateSub = this.exactDuplicateSubject
      .pipe(debounceTime(400))
      .subscribe(() => callbacks.onExactDuplicateChange());

    this.dateSub = this.dateSubject
      .pipe(debounceTime(400))
      .subscribe(() => callbacks.onDateChange());
  }

  private currentParams: GlobalLeadQueryParams | null = null;

  private clearSlowTimer(): void {
    if (this.slowTimer) {
      clearTimeout(this.slowTimer);
      this.slowTimer = undefined;
    }
  }

  triggerFetch(params: GlobalLeadQueryParams): void {
    this.currentParams = params;
    this.fetchTrigger$.next(params as LeadQueryParams);
  }

  dispatchSearch(term: string): void { this.searchSubject.next(term); }
  dispatchExcludeSearch(term: string): void { this.excludeSearchSubject.next(term); }
  dispatchExactDuplicate(): void { this.exactDuplicateSubject.next(); }
  dispatchDate(): void { this.dateSubject.next(); }

  hasCache(key: string): boolean {
    const entry = this.pageCache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.pageCache.delete(key);
      return false;
    }
    return true;
  }

  getCache(key: string): { leads: LeadItem[]; meta: LeadMeta } | undefined {
    return this.hasCache(key) ? this.pageCache.get(key) : undefined;
  }

  setCache(key: string, data: { leads: LeadItem[]; meta: LeadMeta }): void {
    if (this.pageCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.pageCache.keys().next().value;
      if (oldestKey) this.pageCache.delete(oldestKey);
    }
    this.pageCache.set(key, { ...data, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  clearCache(): void { this.pageCache.clear(); }

  destroy(): void {
    this.clearSlowTimer();
    this.fetchSub?.unsubscribe();
    this.searchSub?.unsubscribe();
    this.excludeSub?.unsubscribe();
    this.duplicateSub?.unsubscribe();
    this.dateSub?.unsubscribe();
  }
}
