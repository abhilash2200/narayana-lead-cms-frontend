import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-multi-select-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative inline-block text-left">
      <button
        type="button"
        (click)="toggleOpen()"
        [ngClass]="
          selected.length > 0
            ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        "
        class="inline-flex h-8 max-w-[190px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold shadow-2xs transition cursor-pointer"
        [title]="selected.length > 0 ? label + ': ' + selected.join(', ') : label"
      >
        <span class="truncate">
          @if (selected.length === 0) {
            {{ label }}: All
          } @else if (selected.length === 1) {
            {{ label }}: {{ selected[0] }}
          } @else {
            {{ label }} ({{ selected.length }})
          }
        </span>
        <svg
          class="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform"
          [class.rotate-180]="isOpen"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      @if (isOpen) {
        <div
          class="absolute left-0 z-50 mt-1.5 w-60 rounded-lg border border-slate-200 bg-white shadow-lg ring-1 ring-black/5"
          (click)="$event.stopPropagation()"
        >
          @if (options.length > 6) {
            <div class="border-b border-slate-100 p-2">
              <input
                type="text"
                [(ngModel)]="searchQuery"
                placeholder="Filter {{ label.toLowerCase() }}..."
                class="h-7 w-full rounded border border-slate-200 bg-slate-50 px-2 text-xs text-slate-800 outline-none focus:border-[#137cbc] focus:bg-white"
              />
            </div>
          }

          <div class="flex items-center justify-between border-b border-slate-100 px-2.5 py-1.5 text-[11px]">
            <button
              type="button"
              (click)="selectAll()"
              class="font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              Select all
            </button>
            <button
              type="button"
              (click)="clearAll()"
              [disabled]="selected.length === 0"
              class="font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div class="max-h-52 overflow-y-auto p-1">
            @for (opt of filteredOptions; track opt) {
              <label
                class="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  [checked]="isSelected(opt)"
                  (change)="toggleOption(opt)"
                  class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span class="truncate" [title]="opt">{{ opt }}</span>
              </label>
            } @empty {
              <p class="px-2 py-3 text-center text-[11px] text-slate-400">No matching options</p>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class MultiSelectFilterComponent implements OnDestroy {
  private static activeInstance: MultiSelectFilterComponent | null = null;
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() label = '';
  @Input() options: string[] = [];
  @Input() selected: string[] = [];
  @Output() selectedChange = new EventEmitter<string[]>();

  isOpen = false;
  searchQuery = '';

  get filteredOptions(): string[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.options;
    return this.options.filter((opt) => opt.toLowerCase().includes(q));
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  ngOnDestroy(): void {
    if (MultiSelectFilterComponent.activeInstance === this) {
      MultiSelectFilterComponent.activeInstance = null;
    }
  }

  toggleOpen(): void {
    if (this.isOpen) {
      this.close();
      return;
    }
    if (MultiSelectFilterComponent.activeInstance && MultiSelectFilterComponent.activeInstance !== this) {
      MultiSelectFilterComponent.activeInstance.close();
    }
    this.isOpen = true;
    MultiSelectFilterComponent.activeInstance = this;
  }

  private close(): void {
    this.isOpen = false;
    this.searchQuery = '';
    if (MultiSelectFilterComponent.activeInstance === this) {
      MultiSelectFilterComponent.activeInstance = null;
    }
    this.cdr.markForCheck();
  }

  isSelected(opt: string): boolean {
    return this.selected.includes(opt);
  }

  toggleOption(opt: string): void {
    const next = this.isSelected(opt)
      ? this.selected.filter((v) => v !== opt)
      : [...this.selected, opt];
    this.selectedChange.emit(next);
  }

  selectAll(): void {
    const merged = Array.from(new Set([...this.selected, ...this.filteredOptions]));
    this.selectedChange.emit(merged);
  }

  clearAll(): void {
    this.selectedChange.emit([]);
  }
}
