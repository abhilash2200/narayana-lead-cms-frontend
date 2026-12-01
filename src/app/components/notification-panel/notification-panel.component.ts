import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  type: 'lead' | 'campaign' | 'system' | 'security';
  read: boolean;
  actionUrl?: string;
}

@Component({
  selector: 'app-notification-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notification-panel.component.html',
})
export class NotificationPanelComponent {
  @Output() onClose = new EventEmitter<void>();

  activeTab: string = 'all';

  @Input() notifications: NotificationItem[] = [];

  get unreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  get filteredNotifications(): NotificationItem[] {
    if (this.activeTab === 'all') return this.notifications;
    return this.notifications.filter(n => n.type === this.activeTab);
  }

  get limitedNotifications(): NotificationItem[] {
    return this.filteredNotifications.slice(0, 4); // Max 4 items, no scroll needed
  }

  markAsRead(item: NotificationItem): void {
    item.read = true;
  }

  markAllAsRead(): void {
    this.notifications.forEach(n => n.read = true);
  }

  clearAll(): void {
    this.notifications = [];
  }

  closePanel(): void {
    this.onClose.emit();
  }
}