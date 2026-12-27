import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';

interface Roster { bookingId: string; name: string; checkedIn: boolean; sessionsRemaining: number | null; }
interface ClassRow { sessionId: string; name: string; nameTh: string; startTime: string; roster: Roster[]; guests?: string[]; }
interface Today { classes: ClassRow[]; }
interface ScheduleClass { id: string; date: string; startTime: string; name: string; nameTh: string; guests?: string[]; }
interface Schedule { classes: ScheduleClass[]; }
interface StudentPick { id: string; displayName: string; phone: string; }

@Component({
  selector: 'app-checkin',
  imports: [FormsModule],
  template: `
    <h1>{{ i18n.t('checkin') }}</h1>
    <label class="field">{{ i18n.t('classDate') }}
      <input type="date" [ngModel]="day()" [min]="earliest()" [max]="today()" (ngModelChange)="pick($event)" />
    </label>
    @if (day() !== today()) { <p class="muted">{{ i18n.t('pastClassHint') }}</p> }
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
      @for (guest of row.guests ?? []; track guest) {
        <p class="muted">{{ guest }} · {{ i18n.dmy(day()) }} · {{ row.startTime }}</p>
      }
      @if (!row.roster.length && !(row.guests ?? []).length) { <p class="empty">{{ i18n.t('empty') }}</p> }
      <button class="btn ghost" type="button" (click)="walkFor.set(row.sessionId)">{{ i18n.t('walkIn') }}</button>
      @if (walkFor() === row.sessionId) {
        <label class="field">{{ i18n.t('students') }}
          <select [(ngModel)]="studentId" (ngModelChange)="pickStudent($event)">
            <option value="">{{ i18n.t('newStudent') }}</option>
            @for (person of students(); track person.id) {
              <option [value]="person.id">{{ person.displayName }} · {{ person.phone }}</option>
            }
          </select>
        </label>
        @if (!studentId) {
          <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
          <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" inputmode="tel" /></label>
        }
        <button class="btn" type="button" (click)="walkIn(row.sessionId)">{{ i18n.t('confirm') }}</button>
      }
    }
    @if (!classes().length) { <p class="empty">{{ i18n.t('noClassDay') }}</p> }
  `,
})
export class CheckinPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly classes = signal<ClassRow[]>([]);
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly walkFor = signal<string | null>(null);
  readonly day = signal(bangkokToday());
  readonly students = signal<StudentPick[]>([]);
  studentId = '';
  name = '';
  phone = '';

  constructor() {
    void this.load();
    void this.api.get<StudentPick[]>('/api/students').then((rows) => this.students.set(rows)).catch(() => undefined);
  }

  pickStudent(id: string): void {
    this.studentId = id;
    const person = this.students().find((row) => row.id === id);
    this.name = person?.displayName ?? '';
    this.phone = person?.phone ?? '';
  }

  today(): string { return bangkokToday(); }
  earliest(): string { return addDays(bangkokToday(), -60); }

  async pick(day: string): Promise<void> {
    this.day.set(day || bangkokToday());
    this.walkFor.set(null);
    this.message.set(null);
    this.error.set(null);
    await this.load();
  }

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
        classSessionId: sessionId, studentId: this.studentId || null, displayName: this.name, phone: this.phone, walkIn: true, checkInNow: true, markPaid: false,
      });
      this.studentId = '';
      this.name = '';
      this.phone = '';
      this.walkFor.set(null);
      this.students.set(await this.api.get<StudentPick[]>('/api/students'));
      this.message.set(this.i18n.t('checkedIn'));
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    if (this.day() === bangkokToday()) {
      const today = await this.api.get<Today>('/api/today');
      this.classes.set(today.classes);
      return;
    }
    const schedule = await this.api.get<Schedule>(`/api/schedule?from=${this.day()}&to=${this.day()}`);
    this.classes.set(schedule.classes
      .map((row) => ({
        sessionId: row.id, name: row.name, nameTh: row.nameTh, startTime: row.startTime, roster: [], guests: row.guests ?? [],
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime)));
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
