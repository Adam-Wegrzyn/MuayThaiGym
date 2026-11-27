import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

interface ClassRow { id: string; name: string; nameTh: string; date: string; startTime: string; endTime: string; spotsLeft: number; trainerName: string; }
interface Slot { id: string; trainerName: string; date: string; startTime: string; }
interface Home { upcoming: ClassRow[]; slots: Slot[]; }
interface Checkout { paymentId: string | null; amountDue: number; }
interface Upcoming { date: string; startTime: string; title: string; }

@Component({
  selector: 'app-book',
  template: `
    <h1>{{ i18n.t('book') }}</h1>
    @if (message()) { <div class="banner ok">{{ message() }}</div> }
    @if (error()) { <div class="banner">{{ error() }}</div> }
    <div class="days">
      @for (day of days(); track day) {
        <button class="chip" type="button" [class.on]="day === selected()" (click)="selected.set(day)">{{ i18n.weekday(day) }}</button>
      }
    </div>
    @for (row of classesOn(); track row.id) {
      <article class="card">
        <div class="time">{{ row.startTime }}</div>
        <h2>{{ i18n.lang() === 'th' ? row.nameTh : row.name }}</h2>
        <p>{{ row.trainerName }} · {{ i18n.t('spots') }} {{ row.spotsLeft }}</p>
        <button class="btn" type="button" [disabled]="row.spotsLeft === 0 || busy() || taken(row)" (click)="bookClass(row)">{{ taken(row) ? i18n.t('booked') : i18n.t('book') }}</button>
      </article>
    }
    @for (slot of slotsOn(); track slot.id) {
      <article class="card private">
        <div class="time">{{ slot.startTime }}</div>
        <h2>{{ slot.trainerName }}</h2>
        <button class="btn gold" type="button" [disabled]="busy()" (click)="bookPrivate(slot)">{{ i18n.t('request') }}</button>
      </article>
    }
  `,
})
export class BookPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  readonly home = signal<Home | null>(null);
  readonly selected = signal('');
  readonly message = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly upcoming = signal<Upcoming[]>([]);

  constructor() { void this.load(); }

  days(): string[] {
    const set = new Set<string>();
    for (const row of this.home()?.upcoming ?? []) set.add(row.date);
    for (const row of this.home()?.slots ?? []) set.add(row.date);
    return [...set];
  }
  classesOn(): ClassRow[] { return (this.home()?.upcoming ?? []).filter((row) => row.date === this.selected()); }
  taken(row: ClassRow): boolean {
    return this.upcoming().some((item) => item.date === row.date && item.startTime === row.startTime && (item.title === row.nameTh || item.title === row.name));
  }
  slotsOn(): Slot[] { return (this.home()?.slots ?? []).filter((row) => row.date === this.selected()); }

  async bookClass(row: ClassRow): Promise<void> { await this.send('/api/bookings/classes', { classSessionId: row.id }); }
  async bookPrivate(slot: Slot): Promise<void> { await this.send('/api/bookings/privates', { slotId: slot.id }); }

  private async send(path: string, body: object): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await this.api.post<Checkout>(path, { ...body, source: sessionStorage.getItem('camp-src') });
      if (result.amountDue > 0 && result.paymentId) await this.router.navigate(['/app/pay', result.paymentId]);
      else this.message.set(this.i18n.t('booked'));
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    const slug = this.auth.session()?.gymSlug;
    if (!slug) return;
    const [home, pass] = await Promise.all([
      this.api.get<Home>(`/api/public/${slug}`),
      this.api.get<{ upcoming: Upcoming[] }>('/api/me/pass').catch(() => ({ upcoming: [] as Upcoming[] })),
    ]);
    this.home.set(home);
    this.upcoming.set(pass.upcoming);
    if (!this.selected()) this.selected.set(this.days()[0] ?? '');
  }
}
