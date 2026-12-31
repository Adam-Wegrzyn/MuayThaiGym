import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

interface Roster { bookingId: string; name: string; checkedIn: boolean; paymentStatus: string; amountDue: number; sessionsRemaining: number | null; }
interface ClassRow { sessionId: string; nameTh: string; name: string; startTime: string; endTime: string; booked: number; capacity: number; trainerName: string; roster: Roster[]; date: string; }
interface ClassBooking { bookingId: string; studentName: string; className: string; classNameTh: string; date: string; startTime: string; paymentStatus: string; amountDue: number; }
interface PrivateRow { slotId: string; bookingId: string | null; trainerName: string; startTime: string; endTime: string; status: string; studentName: string | null; amountDue: number; paymentId: string | null; }
interface Today {
  date: string; dateLabel: string; weekdayTh: string; weekdayEn: string; gymClosed: boolean; monthRevenue: number;
  revenueByTier: { tierName: string; amount: number }[];
  classes: ClassRow[];
  privates: PrivateRow[];
  expiring: { studentId: string; studentName: string; packageName?: string | null; packageNameTh: string; expiresOn: string; sessionsRemaining: number | null }[];
  unpaid: { paymentId: string; studentName: string; description: string; amount: number; roomBookingId?: string | null; bookingId?: string | null }[];
  rooms: { roomId: string; name: string; nameTh: string; state: string; guestName: string | null; until: string | null; stayId?: string | null; checkIn?: string | null; price?: number | null; paymentStatus?: string | null }[];
  classBookings: ClassBooking[];
}

@Component({
  selector: 'app-today',
  imports: [RouterLink],
  template: `
    @if (data(); as day) {
      <p class="kicker">{{ i18n.lang() === 'th' ? day.weekdayTh : day.weekdayEn }}</p>
      <h1>{{ day.dateLabel }}</h1>
      @if (day.gymClosed) { <div class="banner">{{ i18n.t('closed') }}</div> }
      @if (message()) { <div class="banner ok">{{ message() }}</div> }
      <label class="field">{{ i18n.t('classDate') }}
        <input type="date" [value]="classDay()" [min]="earliest()" [max]="latest()" (change)="pickClassDay($event)" />
      </label>
      @if (classBoard(); as board) {
        @if (board.gymClosed) { <div class="banner">{{ i18n.t('gymClosedDay') }}</div> }
        @for (row of board.classes; track row.sessionId) {
          <p class="section-title">{{ i18n.lang() === 'th' ? row.nameTh : row.name }} · {{ i18n.dmy(row.date) }} · {{ row.startTime }}</p>
          <article class="card">
            <p>{{ row.trainerName }} · {{ row.booked }}/{{ row.capacity }}</p>
            <p class="free-line">{{ freeText(row) }}</p>
            @for (person of row.roster; track person.bookingId) {
              <button class="person" type="button" [disabled]="person.checkedIn" (click)="checkIn(person.bookingId)">
                <span>{{ person.name }}
                  <small>
                    {{ i18n.dmy(row.date) }} · {{ row.startTime }}
                    @if (person.sessionsRemaining !== null) { · {{ i18n.t('sessionsLeft') }} {{ person.sessionsRemaining }} }
                    @if (person.amountDue > 0) { · {{ i18n.t('unpaid') }} {{ i18n.baht(person.amountDue) }} }
                  </small>
                </span>
                <span class="tick">{{ person.checkedIn ? '✓' : '' }}</span>
              </button>
            }
            @if (!row.roster.length) { <p class="empty">{{ i18n.t('empty') }}</p> }
          </article>
        }
        @if (!board.gymClosed && !board.classes.length) { <p class="empty">{{ i18n.t('noClassDay') }}</p> }
      }

      <p class="section-title">{{ i18n.t('privates') }}</p>
      @for (row of day.privates; track row.slotId) {
        <article class="card private">
          <div class="time">{{ row.startTime }}</div>
          <h2>{{ row.studentName || i18n.t('open') }}</h2>
          <p>{{ row.trainerName }} · {{ i18n.status(row.status) }}</p>
          @if (row.status === 'Requested') {
            <div class="row-btns">
              <button class="btn ok" type="button" (click)="accept(row.slotId)">{{ i18n.t('accept') }}</button>
              <button class="btn ghost" type="button" (click)="decline(row.slotId)">{{ i18n.t('decline') }}</button>
            </div>
          }
          @if (row.status === 'Requested' || row.status === 'Accepted') {
            <button class="btn ghost" type="button" (click)="cancel(row.slotId)">{{ i18n.t('cancelSlot') }}</button>
          }
        </article>
      }
      @if (!day.privates.length) { <p class="empty">{{ i18n.t('empty') }}</p> }

      @if (day.unpaid.length) {
      <p class="section-title">{{ i18n.t('unpaid') }}</p>
      <p class="muted">{{ i18n.t('unpaidHint') }}</p>
      @for (row of day.unpaid; track row.paymentId) {
        <article class="card">
          <a class="person" [routerLink]="['/app/pay', row.paymentId]">
            <span>{{ row.studentName }} <small>{{ row.description }}</small></span>
            <span>{{ i18n.baht(row.amount) }}</span>
          </a>
          @if (auth.role() === 'Owner') {
            <button class="btn ghost" type="button" (click)="removeUnpaid(row.paymentId)">{{ i18n.t('removeBooking') }}</button>
          }
        </article>
      }
      }

      <p class="section-title">{{ i18n.t('rooms') }}</p>
      @for (room of day.rooms; track room.roomId) {
        <article class="card room">
          <h2>{{ i18n.lang() === 'th' && room.nameTh ? room.nameTh : room.name }}</h2>
          <p>{{ room.state === 'occupied' ? (room.guestName + ' · ' + i18n.dmy(room.checkIn) + ' – ' + i18n.dmy(room.until)) : i18n.t('available') }}</p>
          @if (room.state === 'occupied' && room.price != null) {
            <p>{{ i18n.baht(room.price) }} · {{ room.paymentStatus === 'Paid' ? i18n.t('paid') : i18n.t('unpaid') }}</p>
          }
          @if (auth.role() === 'Owner' && room.stayId) {
            <button class="btn ghost" type="button" (click)="removeStay(room.stayId)">{{ i18n.t('removeBooking') }}</button>
          }
        </article>
      }

      @if (laterBookings(day).length) {
        <p class="section-title">{{ i18n.t('laterClasses') }}</p>
        @for (row of laterBookings(day); track row.bookingId) {
          <article class="card">
            <h2>{{ row.studentName }}</h2>
            <p>{{ i18n.named(row.className, row.classNameTh) }} · {{ i18n.dmy(row.date) }} · {{ row.startTime }}</p>
            <p>{{ row.paymentStatus === 'Paid' ? i18n.t('paid') : i18n.t('unpaid') }}@if (row.amountDue > 0) { · {{ i18n.baht(row.amountDue) }} }</p>
          </article>
        }
      }

      <p class="section-title">{{ i18n.t('expiring') }}</p>
      @for (row of day.expiring; track row.studentId + row.expiresOn) {
        <a class="person" [routerLink]="['/app/students', row.studentId]">
          <span>{{ row.studentName }} <small>{{ i18n.named(row.packageName, row.packageNameTh) }} · {{ i18n.t('until') }} {{ i18n.dmy(row.expiresOn) }}</small></span>
        </a>
      }
      @if (!day.expiring.length) { <p class="empty">{{ i18n.t('empty') }}</p> }

      <article class="card">
        <p class="kicker">{{ i18n.t('revenue') }}</p>
        <div class="money">{{ i18n.baht(day.monthRevenue) }}</div>
        <div class="pills">
          @for (tier of day.revenueByTier; track tier.tierName) {
            <span class="pill">{{ i18n.tier(tier.tierName) }} {{ i18n.baht(tier.amount) }}</span>
          }
        </div>
        @if (auth.role() === 'Owner') {
          <a class="linkish" routerLink="/app/month">{{ i18n.t('seeMonth') }}</a>
          <button class="btn ghost" type="button" (click)="clearMoney()">{{ i18n.t('clearMoney') }}</button>
        }
      </article>
      @if (auth.role() === 'Owner' && dtv(); as visa) {
        <article class="card">
          <p class="kicker">DTV</p>
          <div class="money">{{ i18n.baht(visa.revenue) }}</div>
          <div class="pills">
            @for (item of visa.byStatus; track item.status) { <span class="pill">{{ i18n.status(item.status) }} {{ item.count }}</span> }
          </div>
          <a class="linkish" routerLink="/app/dtv">{{ i18n.t('dtvApplications') }}</a>
        </article>
      }
    } @else {
      <p class="empty">{{ i18n.t('loading') }}</p>
    }
  `,
})
export class TodayPage {
  readonly i18n = inject(I18n);
  readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly data = signal<Today | null>(null);
  readonly classBoard = signal<Today | null>(null);
  readonly classDay = signal(bangkokToday());
  readonly dtv = signal<{ revenue: number; byStatus: { status: string; count: number }[]; sources: { source: string; started: number; submitted: number; paid: number }[] } | null>(null);
  readonly message = signal<string | null>(null);

  constructor() {
    void this.load();
    if (this.auth.role() === 'Owner') {
      void this.api.get<{ revenue: number; byStatus: { status: string; count: number }[]; sources: { source: string; started: number; submitted: number; paid: number }[] }>('/api/dtv/summary')
        .then((row) => this.dtv.set(row)).catch(() => undefined);
    }
  }

  earliest(): string { return addDays(bangkokToday(), -60); }
  latest(): string { return addDays(bangkokToday(), 14); }
  freeText(row: ClassRow): string {
    const left = Math.max(0, row.capacity - row.booked);
    if (left <= 0) return this.i18n.t('noFreePlaces');
    return `${left} ${this.i18n.t('placesFree')}`;
  }
  async pickClassDay(event: Event): Promise<void> {
    const day = (event.target as HTMLInputElement).value || bangkokToday();
    this.classDay.set(day);
    this.classBoard.set(await this.api.get<Today>(`/api/today?date=${day}`));
  }

  laterBookings(day: Today): ClassBooking[] {
    const today = day.date || day.classes[0]?.date || '';
    return (day.classBookings ?? []).filter((row) => !today || row.date > today);
  }

  async clearMoney(): Promise<void> {
    if (!confirm(this.i18n.t('clearMoneyAsk'))) return;
    await this.api.post('/api/payments/clear');
    this.message.set(this.i18n.t('saved'));
    await this.load();
  }

  async checkIn(bookingId: string): Promise<void> {
    await this.api.post(`/api/checkin/${bookingId}`);
    this.message.set(this.i18n.t('checkedIn'));
    await this.load();
  }

  async accept(id: string): Promise<void> {
    await this.api.post(`/api/privates/${id}/accept`);
    await this.load();
  }

  async decline(id: string): Promise<void> {
    await this.api.post(`/api/privates/${id}/decline`, { reason: '' });
    await this.load();
  }

  async cancel(id: string): Promise<void> {
    await this.api.post(`/api/privates/${id}/cancel`, { reason: '' });
    await this.load();
  }

  async removeUnpaid(paymentId: string): Promise<void> {
    if (!confirm(this.i18n.t('removeBookingAsk'))) return;
    await this.api.post(`/api/payments/${paymentId}/remove`);
    this.message.set(this.i18n.t('removed'));
    await this.load();
  }

  async removeStay(stayId: string): Promise<void> {
    if (!confirm(this.i18n.t('removeBookingAsk'))) return;
    await this.api.post(`/api/rooms/bookings/${stayId}/cancel`);
    this.message.set(this.i18n.t('removed'));
    await this.load();
  }

  private async load(): Promise<void> {
    const day = await this.api.get<Today>('/api/today');
    this.data.set(day);
    if (!this.classDay()) this.classDay.set(day.date || bangkokToday());
    this.classBoard.set(this.classDay() === (day.date || bangkokToday()) ? day : await this.api.get<Today>(`/api/today?date=${this.classDay()}`));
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
