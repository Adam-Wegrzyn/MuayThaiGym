import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';

interface Roster { bookingId: string; name: string; checkedIn: boolean; sessionsRemaining: number | null; }
interface ClassRow { sessionId: string; name: string; nameTh: string; startTime: string; roster: Roster[]; }
interface Today { classes: ClassRow[]; }

@Component({
  selector: 'app-checkin',
  imports: [FormsModule],
  template: `
    <h1>{{ i18n.t('checkin') }}</h1>
    @if (message()) { <div class="banner ok">{{ message() }}</div> }
    @if (error()) { <div class="banner">{{ error() }}</div> }
    @for (row of classes(); track row.sessionId) {
      <p class="section-title">{{ row.startTime }} · {{ i18n.lang() === 'th' ? row.nameTh : row.name }}</p>
      @for (person of row.roster; track person.bookingId) {
        <button class="person" type="button" [disabled]="person.checkedIn" (click)="checkIn(person.bookingId)">
          <span>{{ person.name }}
            <small>@if (person.sessionsRemaining !== null) { {{ i18n.t('sessionsLeft') }} {{ person.sessionsRemaining }} }</small>
          </span>
          <span class="tick">{{ person.checkedIn ? '✓' : i18n.t('checkin') }}</span>
        </button>
      }
      <button class="btn ghost" type="button" (click)="walkFor.set(row.sessionId)">{{ i18n.t('walkIn') }}</button>
      @if (walkFor() === row.sessionId) {
        <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
        <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" inputmode="tel" /></label>
        <button class="btn" type="button" (click)="walkIn(row.sessionId)">{{ i18n.t('confirm') }}</button>
      }
    }
    @if (!classes().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
  `,
})
export class CheckinPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly classes = signal<ClassRow[]>([]);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly walkFor = signal<string | null>(null);
  name = '';
  phone = '';

  constructor() { void this.load(); }

  async checkIn(id: string): Promise<void> {
    try {
      await this.api.post(`/api/checkin/${id}`);
      this.message.set(this.i18n.t('checkedIn'));
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  async walkIn(sessionId: string): Promise<void> {
    this.error.set(null);
    try {
      await this.api.post('/api/bookings/walk-ins', {
        classSessionId: sessionId, displayName: this.name, phone: this.phone, walkIn: true, checkInNow: true, markPaid: false,
      });
      this.name = '';
      this.phone = '';
      this.walkFor.set(null);
      this.message.set(this.i18n.t('checkedIn'));
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    const today = await this.api.get<Today>('/api/today');
    this.classes.set(today.classes);
  }
}
