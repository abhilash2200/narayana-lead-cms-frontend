import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TopbarComponent } from '../../components/topbar/topbar.component';
import { AuthService } from '../../services/auth.service';

interface WorkspaceShortcut {
  title: string;
  description: string;
  route: string;
  actionLabel: string;
  accentClass: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, TopbarComponent, SidebarComponent],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);

  readonly todayFormattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  readonly shortcuts: WorkspaceShortcut[] = [
    {
      title: 'Lead List & Global Query',
      description: 'Search, filter duplicates, export CSVs, and launch Branch Analysis from filtered leads.',
      route: '/leads',
      actionLabel: 'Open Leads',
      accentClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      title: 'Dynamic Pages',
      description: 'Create, edit, clone, preview, and publish admission landing pages across campuses.',
      route: '/dynamic-pages',
      actionLabel: 'Manage Pages',
      accentClass: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    {
      title: 'Documents',
      description: 'Upload and organize admission brochures, fee structures, and downloadable assets.',
      route: '/documents',
      actionLabel: 'Open Documents',
      accentClass: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      title: 'Download Rules',
      description: 'Configure conditional brochure and document delivery rules for campaign landing pages.',
      route: '/download-rules',
      actionLabel: 'Manage Rules',
      accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      title: 'Cities & Branches',
      description: 'Maintain active school cities, campus branches, and location mappings.',
      route: '/branches',
      actionLabel: 'Manage Branches',
      accentClass: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      title: 'Classes & Admission Options',
      description: 'Configure classes, boards, categories, and admission configuration options.',
      route: '/admission-configuration',
      actionLabel: 'Configure Options',
      accentClass: 'bg-slate-100 text-slate-700 border-slate-200',
    },
  ];

  get userName(): string {
    const user = this.authService.currentUser() ?? this.authService.getUser();
    return user?.name || 'Admin';
  }
}
