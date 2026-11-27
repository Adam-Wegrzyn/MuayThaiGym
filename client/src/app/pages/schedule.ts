import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

interface ClassRow { id: string; date: string; startTime: string; endTime: string; name: string; nameTh: string; status: string; booked: number; capacity: number; trainerName: string; }
interface PrivateRow { id: string; date: string; startTime: string; endTime: string; status: string; trainerName: string; studentName: string | null; }
interface RoomRow { id: string; roomName: string; roomNameTh: string | null; checkIn: string; checkOut: string; guestName: string; }
interface Slot { kind: 'class' | 'private'; id: string; time: string; title: string; detail: string; }
interface Schedule { classes: ClassRow[]; privates: PrivateRow[]; rooms: RoomRow[]; }

@Component({
  selector: 'app-schedule',
  imports: [FormsModule],
  template: `
    <div class="top">
      <h1>{{ i18n.t('schedule') }}</h1>
      <button class="lang" type="button" (click)="mode.set(mode() === 'day' ? 'week' : 'day')">{{ mode() === 'day' ? i18n.t('week') : i18n.t('day') }}</button>
    </div>
    @if (mode() === 'day') {
      <div class="days">
        @for (day of days(); track day) {
          <button class="chip" type="button" [class.on]="day === selected()" (click)="selected.set(day)">{{ i18n.weekday(day) }} {{ i18n.dmy(day).slice(0, 5) }}</button>
        }
      </div>
    }
    @for (day of visibleDays(); track day) {
      @if (mode() === 'week') { <p class="section-title">{{ i18n.weekday(day) }} {{ i18n.dmy(day) }}</p> }
      @for (row of slots(day); track row.id) {
        <article class="card" [class.private]="row.kind === 'private'">
          <div class="time">{{ row.time }}</div>
          <h2>{{ row.title }}</h2>
          <p>{{ row.detail }}</p>
        </article>
      }
    }
    <p class="section-title">{{ i18n.t('rooms') }}</p>
    @for (room of data()?.rooms ?? []; track room.id) {
      <article class="card room"><h2>{{ i18n.lang() === 'th' && room.roomNameTh ? room.roomNameTh : room.roomName }}</h2><p>{{ room.guestName }} · {{ i18n.dmy(room.checkIn) }} – {{ i18n.dmy(room.checkOut) }}</p></article>
    }
    @if (auth.role() === 'Owner') {
      <p class="section-title">{{ i18n.t('closed') }}</p>
      <label class="field">{{ i18n.t('addClosed') }} <input type="date" [(ngModel)]="closed" /></label>
      <label class="field">{{ i18n.t('reason') }} <input [(ngModel)]="reason" /></label>
      <button class="btn ink" type="button" (click)="addClosed()">{{ i18n.t('save') }}</button>
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    }
  `,
})
export class SchedulePage {
  readonly i18n = inject(I18n);
  readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly data = signal<Schedule | null>(null);
  readonly mode = signal<'day' | 'week'>('day');
  readonly selected = signal('');
  readonly saved = signal(false);
  closed = '';
  reason = '';

  constructor() { void this.load(); }

  days(): string[] {
    const set = new Set<string>();
    for (const row of this.data()?.classes ?? []) set.add(row.date);
    for (const row of this.data()?.privates ?? []) set.add(row.date);
    return [...set].sort();
  }

  visibleDays(): string[] {
    return this.mode() === 'week' ? this.days() : this.selected() ? [this.selected()] : [];
  }

  slots(day: string): Slot[] {
    const classes = (this.data()?.classes ?? []).filter((row) => row.date === day).map((row) => ({
      kind: 'class' as const,
      id: row.id,
      time: row.startTime,
      title: this.i18n.lang() === 'th' ? row.nameTh : row.name,
      detail: `${row.trainerName ?? ''} · ${row.booked}/${row.capacity} · ${this.i18n.status(row.status)}`,
    }));
    const privates = (this.data()?.privates ?? []).filter((row) => row.date === day).map((row) => ({
      kind: 'private' as const,
      id: row.id,
      time: row.startTime,
      title: row.studentName || this.i18n.t('open'),
      detail: `${row.trainerName} · ${this.i18n.status(row.status)}`,
    }));
    return [...classes, ...privates].sort((a, b) => a.time.localeCompare(b.time));
  }

  async addClosed(): Promise<void> {
    await this.api.post('/api/schedule/closed-days', { date: this.closed, reason: this.reason });
    this.saved.set(true);
    await this.load();
  }

  private async load(): Promise<void> {
    const start = bangkokToday();
    const end = addDays(start, 6);
    const data = await this.api.get<Schedule>(`/api/schedule?from=${start}&to=${end}`);
    this.data.set(data);
    if (!this.selected()) this.selected.set(this.days()[0] ?? start);
  }
}

function bangkokToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00+07:00`);
  date.setDate(date.getDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(date);
}
