import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

interface ClassRow { id: string; date: string; startTime: string; endTime: string; name: string; nameTh: string; status: string; booked: number; capacity: number; trainerName: string; guests?: string[]; }
interface ClassTemplate { id: string; name: string; nameTh: string; dayOfWeek: number; localStartTime: string; durationMinutes: number; capacity: number; trainerId: string | null; isActive: boolean; }
interface PrivateRow { id: string; date: string; startTime: string; endTime: string; status: string; trainerName: string; studentName: string | null; }
interface RoomRow { id: string; roomName: string; roomNameTh: string | null; checkIn: string; checkOut: string; guestName: string; }
interface Slot { kind: 'class' | 'private'; id: string; time: string; title: string; detail: string; guests: string[]; }
interface Schedule { classes: ClassRow[]; privates: PrivateRow[]; rooms: RoomRow[]; }

@Component({
  selector: 'app-schedule',
  imports: [FormsModule],
  template: `
    <div class="top">
      <h1>{{ i18n.t('schedule') }}</h1>
      <button class="lang" type="button" (click)="mode.set(mode() === 'day' ? 'week' : 'day')">{{ mode() === 'day' ? i18n.t('week') : i18n.t('day') }}</button>
    </div>
    @if (classError() && errorAt() === 'day') { <div class="banner">{{ classError() }}</div> }
    @if (mode() === 'day') {
      <div class="days">
        @for (day of days(); track day) {
          <button class="chip" type="button" [class.on]="day === selected()" (click)="selected.set(day); classError.set(null)">{{ i18n.weekday(day) }} {{ i18n.dmy(day).slice(0, 5) }}</button>
        }
      </div>
    }
    @for (day of visibleDays(); track day) {
      @if (mode() === 'week') { <p class="section-title">{{ i18n.weekday(day) }} {{ i18n.dmy(day) }}</p> }
      @for (row of slots(day); track row.id) {
        <article class="slot" [class.private]="row.kind === 'private'">
          <b>{{ row.time }}</b>
          <span>{{ row.title }}<small>{{ i18n.dmy(day) }} · {{ row.detail }}</small></span>
        </article>
        @if (auth.role() === 'Owner' && row.kind === 'class') {
          <button class="btn ghost" type="button" (click)="removeSession(row.id)">{{ i18n.t('removeClassDay') }}</button>
        }
        @for (guest of row.guests; track guest) {
          <p class="muted">{{ guest }} · {{ i18n.dmy(day) }} · {{ row.time }}</p>
        }
      }
    }
    @if (auth.role() === 'Owner') {
      <p class="section-title">{{ i18n.t('addClass') }}</p>
      <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="className" /></label>
      <label class="field">{{ i18n.t('day') }}
        <select [(ngModel)]="classDay">
          @for (day of weekDays; track day) { <option [ngValue]="day">{{ weekdayName(day) }}</option> }
        </select>
      </label>
      <label class="field">{{ i18n.t('startTime') }} <input type="time" [(ngModel)]="classTime" /></label>
      <label class="field">{{ i18n.t('minutes') }} <input type="number" [(ngModel)]="classMinutes" /></label>
      <label class="field">{{ i18n.t('places') }} <input type="number" [(ngModel)]="classPlaces" /></label>
      <button class="btn ink" type="button" (click)="addClass()">{{ i18n.t('addClass') }}</button>
      @if (classError() && errorAt() === 'week') { <div class="banner">{{ classError() }}</div> }
      <p class="section-title">{{ i18n.t('weeklyClass') }}</p>
      @for (row of templates(); track row.id) {
        <article class="card">
          <h2>{{ i18n.lang() === 'th' ? row.nameTh : row.name }}</h2>
          <p>{{ weekdayName(row.dayOfWeek) }} · {{ row.localStartTime }} · {{ row.durationMinutes }} {{ i18n.t('minutes') }} · {{ row.capacity }} {{ i18n.t('places') }}</p>
          <button class="btn ghost" type="button" (click)="toggle(row)">{{ row.isActive ? i18n.t('removeWeeklyClass') : i18n.t('classOn') }}</button>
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
  readonly templates = signal<ClassTemplate[]>([]);
  readonly classError = signal<string | null>(null);
  readonly errorAt = signal<'day' | 'week'>('day');
  closed = '';
  reason = '';
  className = '';
  classDay = 1;
  classTime = '07:30';
  classMinutes = 60;
  classPlaces = 16;
  readonly weekDays = [1, 2, 3, 4, 5, 6, 0];

  constructor() { void this.load(); }

  weekdayName(day: number): string {
    const date = new Date(Date.UTC(2026, 11, 20 + day, 12));
    return new Intl.DateTimeFormat(this.i18n.lang() === 'th' ? 'th-TH' : 'en-GB', { weekday: 'long', timeZone: 'UTC' }).format(date);
  }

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
      guests: row.guests ?? [],
    }));
    const privates = (this.data()?.privates ?? []).filter((row) => row.date === day).map((row) => ({
      kind: 'private' as const,
      id: row.id,
      time: row.startTime,
      title: row.studentName || this.i18n.t('open'),
      detail: `${row.trainerName} · ${this.i18n.status(row.status)}`,
      guests: row.studentName ? [row.studentName] : [],
    }));
    return [...classes, ...privates].sort((a, b) => a.time.localeCompare(b.time));
  }

  async addClosed(): Promise<void> {
    await this.api.post('/api/schedule/closed-days', { date: this.closed, reason: this.reason });
    this.saved.set(true);
    await this.load();
  }

  async addClass(): Promise<void> {
    this.errorAt.set('week');
    this.classError.set(null);
    try {
      await this.api.post('/api/schedule/templates', {
        name: this.className, nameTh: this.className, dayOfWeek: this.classDay, localStartTime: this.classTime,
        durationMinutes: Number(this.classMinutes), capacity: Number(this.classPlaces), trainerId: null, isActive: true,
      });
      this.className = '';
      await this.load();
    } catch (err) {
      this.classError.set(this.i18n.error(err));
    }
  }

  async removeSession(id: string): Promise<void> {
    if (!confirm(this.i18n.t('removeClassAsk'))) return;
    this.errorAt.set('day');
    this.classError.set(null);
    try {
      await this.api.post(`/api/schedule/sessions/${id}/cancel`);
      await this.load();
    } catch (err) {
      this.classError.set(this.i18n.error(err));
    }
  }

  async toggle(row: ClassTemplate): Promise<void> {
    if (row.isActive && !confirm(this.i18n.t('removeWeeklyAsk'))) return;
    this.errorAt.set('week');
    this.classError.set(null);
    try {
      await this.api.put(`/api/schedule/templates/${encodeURIComponent(row.id)}`, {
        name: row.name, nameTh: row.nameTh, dayOfWeek: row.dayOfWeek, localStartTime: row.localStartTime,
        durationMinutes: row.durationMinutes, capacity: row.capacity, trainerId: row.trainerId, isActive: !row.isActive,
      });
      await this.load();
    } catch (err) {
      this.classError.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    const start = bangkokToday();
    const end = addDays(start, 13);
    const data = await this.api.get<Schedule>(`/api/schedule?from=${start}&to=${end}`);
    this.data.set(data);
    if (this.auth.role() === 'Owner') this.templates.set(await this.api.get<ClassTemplate[]>('/api/schedule/templates'));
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
