import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { beginDemo } from '../core/desk';
import { I18n } from '../core/i18n';
import { Qr } from '../ui/qr';

interface Gym { name: string; slug: string; taglineTh: string; taglineEn: string; address: string; phone: string; lineId: string; }
interface ClassRow { id: string; name: string; nameTh: string; date: string; startTime: string; endTime: string; spotsLeft: number; trainerName: string; status: string; }
interface Pack { id: string; name: string; nameTh: string; description: string; descriptionTh: string; publicPrice: number; includesAccommodation: boolean; durationDays: number | null; sessionCount: number | null; }
interface Room { id: string; name: string; nameTh: string; type: string; pricePerNight: number; pricePerWeek: number; pricePerMonth: number; free: boolean | null; }
interface Slot { id: string; trainerName: string; date: string; startTime: string; endTime: string; }
interface Home { gym: Gym; upcoming: ClassRow[]; packages: Pack[]; rooms: Room[]; slots: Slot[]; }
interface Checkout { passToken: string; amountDue: number; promptPayPayload: string | null; }

@Component({
  selector: 'app-public',
  imports: [FormsModule, RouterLink, Qr],
  template: `
    <div class="phone"><div class="page">
      <div class="top">
        <div class="brand">ค่าย <span>Camp</span></div>
        <button class="lang" type="button" (click)="i18n.toggle()">{{ i18n.lang() === 'th' ? 'EN' : 'TH' }}</button>
      </div>
      <section class="card">
        <p class="kicker">Demo</p>
        <button class="btn ink" type="button" (click)="demo('owner')">{{ i18n.t('tryOwner') }}</button>
        <button class="btn gold" type="button" (click)="demo('trainer')">{{ i18n.t('tryTrainer') }}</button>
        <button class="btn" type="button" (click)="demo('student')">{{ i18n.t('tryStudent') }}</button>
      </section>
      @if (error() && !home()) { <div class="banner">{{ error() }}</div> }
      @if (home(); as gym) {
        <section class="hero">
          <p class="kicker">{{ gym.gym?.address }}</p>
          <h1>{{ gym.gym?.name }}</h1>
          <p>{{ i18n.lang() === 'th' ? gym.gym?.taglineTh : gym.gym?.taglineEn }}</p>
          <p class="kicker">LINE {{ gym.gym?.lineId }} · {{ gym.gym?.phone }}</p>
        </section>
        <div class="seg">
          <button type="button" [class.on]="tab() === 'classes'" (click)="tab.set('classes')">{{ i18n.t('classes') }}</button>
          <button type="button" [class.on]="tab() === 'packages'" (click)="tab.set('packages')">{{ i18n.t('packages') }}</button>
          <button type="button" [class.on]="tab() === 'stay'" (click)="tab.set('stay')">{{ i18n.t('stay') }}</button>
          @if (dtv()) { <a class="chip" [routerLink]="['/g', slug, 'dtv']" [queryParams]="srcQuery()">DTV</a> }
        </div>
        @if (error()) { <div class="banner">{{ error() }}</div> }
        @if (tab() === 'classes') {
          <div class="days">
            @for (day of days(); track day) {
              <button class="chip" type="button" [class.on]="day === selected()" (click)="selected.set(day)">{{ i18n.weekday(day) }} {{ i18n.dmy(day).slice(0, 5) }}</button>
            }
          </div>
          @for (row of classesOn(); track row.id) {
            <article class="card">
              <div class="time">{{ row.startTime }}</div>
              <h2>{{ i18n.lang() === 'th' ? row.nameTh : row.name }}</h2>
              <p>{{ row.trainerName }} · {{ row.endTime }} · {{ i18n.t('spots') }} {{ row.spotsLeft }}</p>
              <button class="btn" type="button" [disabled]="row.spotsLeft === 0" (click)="beginClass(row)">{{ row.spotsLeft === 0 ? i18n.t('full') : i18n.t('book') }}</button>
            </article>
          }
          @for (slot of slotsOn(); track slot.id) {
            <article class="card private">
              <div class="time">{{ slot.startTime }}</div>
              <h2>{{ i18n.t('privates') }}</h2>
              <p>{{ slot.trainerName }} · {{ slot.endTime }}</p>
              <button class="btn gold" type="button" (click)="beginPrivate(slot)">{{ i18n.t('request') }}</button>
            </article>
          }
          @if (!classesOn().length && !slotsOn().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
        }
        @if (tab() === 'packages') {
          @for (pack of gym.packages; track pack.id) {
            <article class="card">
              <h2>{{ i18n.lang() === 'th' ? pack.nameTh : pack.name }}</h2>
              <div class="money">{{ i18n.baht(pack.publicPrice) }}</div>
              <p>{{ i18n.lang() === 'th' ? pack.descriptionTh : pack.description }}
                @if (pack.includesAccommodation) { · {{ i18n.t('includesRoom') }} }
              </p>
              <button class="btn" type="button" (click)="beginPack(pack)">{{ i18n.t('buy') }}</button>
            </article>
          }
        }
        @if (tab() === 'stay') {
          @for (room of gym.rooms; track room.id) {
            <article class="card room">
              <h2>{{ i18n.lang() === 'th' && room.nameTh ? room.nameTh : room.name }}</h2>
              <p>{{ i18n.baht(room.pricePerNight) }} / {{ i18n.baht(room.pricePerWeek) }} / {{ i18n.baht(room.pricePerMonth) }}</p>
              <p>{{ room.free === false ? i18n.t('occupied') : i18n.t('free') }}</p>
            </article>
          }
        }
        <p><a class="linkish" routerLink="/login">{{ i18n.t('staffLogin') }}</a>
          @if (savedPass()) { · <a class="linkish" [routerLink]="['/g', slug, 'pass', savedPass()]">{{ i18n.t('seePass') }}</a> }
        </p>
      } @else {
        <p class="empty">{{ error() || i18n.t('loading') }}</p>
      }
    </div></div>

    @if (sheet()) {
      <div class="sheet-back" (click)="close()">
        <div class="sheet" (click)="$event.stopPropagation()">
          <div class="handle"></div>
          @if (done(); as result) {
            <h2>{{ sheetKind === 'private' ? i18n.t('requestSent') : i18n.t('booked') }}</h2>
            @if (result.amountDue > 0) {
              <p>{{ i18n.t('unpaid') }}</p>
              <div class="money">{{ i18n.baht(result.amountDue) }}</div>
              <div class="qr"><app-qr [payload]="result.promptPayPayload" /></div>
              <p class="muted">{{ i18n.t('scan') }}</p>
            }
            <a class="btn" [routerLink]="['/g', slug, 'pass', result.passToken]">{{ i18n.t('seePass') }}</a>
            <button class="btn ghost" type="button" (click)="close()">{{ i18n.t('close') }}</button>
          } @else {
            <h2>{{ sheetTitle() }}</h2>
            <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
            <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" inputmode="tel" /></label>
            <label class="field">{{ i18n.t('line') }} <input [(ngModel)]="line" /></label>
            @if (pack()) {
              <label class="field">{{ i18n.t('discount') }} <input [(ngModel)]="code" /></label>
              @if (pack()!.includesAccommodation) {
                <label class="field">{{ i18n.t('room') }}
                  <select [(ngModel)]="roomId">
                    @for (room of freeRooms(); track room.id) { <option [value]="room.id">{{ room.name }}</option> }
                  </select>
                </label>
                <label class="field">{{ i18n.t('checkInDate') }} <input type="date" [(ngModel)]="checkIn" /></label>
                <label class="field">{{ i18n.t('checkOutDate') }} <input type="date" [(ngModel)]="checkOut" /></label>
              }
            }
            @if (error()) { <div class="banner">{{ error() }}</div> }
            <button class="btn" type="button" [disabled]="busy()" (click)="submit()">{{ i18n.t('confirm') }}</button>
          }
        </div>
      </div>
    }
  `,
})
export class PublicPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  slug = '';
  readonly home = signal<Home | null>(null);
  readonly tab = signal<'classes' | 'packages' | 'stay'>('classes');
  readonly dtv = signal(false);
  readonly selected = signal('');
  readonly error = signal<string | null>(null);
  readonly sheet = signal(false);
  readonly done = signal<Checkout | null>(null);
  readonly busy = signal(false);
  readonly savedPass = signal(sessionStorage.getItem('camp-pass'));
  name = '';
  phone = '';
  line = '';
  code = '';
  roomId = '';
  checkIn = '';
  checkOut = '';
  private classId = '';
  private slotId = '';
  readonly pack = signal<Pack | null>(null);
  sheetKind: 'class' | 'private' | 'pack' = 'class';

  constructor() {
    this.slug = this.route.snapshot.paramMap.get('slug') ?? '';
    const src = this.route.snapshot.queryParamMap.get('src');
    if (src) sessionStorage.setItem('camp-src', src);
    void this.load();
    void this.api.get<{ offered: boolean }>(`/api/public/${this.slug}/dtv`).then((row) => this.dtv.set(row.offered)).catch(() => this.dtv.set(false));
  }

  srcQuery(): Record<string, string> {
    const src = sessionStorage.getItem('camp-src');
    return src ? { src } : {};
  }

  days(): string[] {
    const set = new Set<string>();
    for (const row of this.home()?.upcoming ?? []) set.add(row.date);
    for (const row of this.home()?.slots ?? []) set.add(row.date);
    return [...set];
  }

  classesOn(): ClassRow[] {
    return (this.home()?.upcoming ?? []).filter((row) => row.date === this.selected() && row.status === 'Scheduled');
  }

  slotsOn(): Slot[] {
    return (this.home()?.slots ?? []).filter((row) => row.date === this.selected());
  }

  freeRooms(): Room[] {
    return (this.home()?.rooms ?? []).filter((room) => room.free !== false);
  }

  sheetTitle(): string {
    if (this.pack()) return this.i18n.lang() === 'th' ? this.pack()!.nameTh : this.pack()!.name;
    return this.slotId ? this.i18n.t('privates') : this.i18n.t('book');
  }

  demo(role: 'owner' | 'trainer' | 'student'): void {
    this.auth.set(beginDemo(role));
    void this.router.navigateByUrl(role === 'student' ? '/app/me' : '/app/today');
  }

  beginClass(row: ClassRow): void { this.reset(); this.sheetKind = 'class'; this.classId = row.id; this.sheet.set(true); }
  beginPrivate(slot: Slot): void { this.reset(); this.sheetKind = 'private'; this.slotId = slot.id; this.sheet.set(true); }
  beginPack(pack: Pack): void {
    this.sheetKind = 'pack';
    this.reset();
    this.pack.set(pack);
    const today = new Date();
    const start = today.toISOString().slice(0, 10);
    this.checkIn = start;
    if (pack.durationDays) {
      const end = new Date(today);
      end.setDate(end.getDate() + pack.durationDays);
      this.checkOut = end.toISOString().slice(0, 10);
    }
    this.roomId = this.freeRooms()[0]?.id ?? '';
    this.sheet.set(true);
  }

  close(): void { this.sheet.set(false); this.done.set(null); }

  async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    const source = sessionStorage.getItem('camp-src');
    const guest = { displayName: this.name, phone: this.phone, lineId: this.line, source };
    try {
      let result: Checkout;
      if (this.classId) result = await this.api.post(`/api/public/${this.slug}/class-bookings`, { ...guest, classSessionId: this.classId });
      else if (this.slotId) result = await this.api.post(`/api/public/${this.slug}/private-requests`, { ...guest, slotId: this.slotId });
      else {
        const pack = this.pack();
        result = await this.api.post(`/api/public/${this.slug}/package-purchases`, {
          ...guest, packageId: pack?.id, discountCode: this.code || null,
          roomId: pack?.includesAccommodation ? this.roomId : null,
          checkIn: pack?.includesAccommodation ? this.checkIn : null,
          checkOut: pack?.includesAccommodation ? this.checkOut : null,
        });
      }
      sessionStorage.setItem('camp-pass', result.passToken);
      this.savedPass.set(result.passToken);
      this.done.set(result);
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    } finally {
      this.busy.set(false);
    }
  }

  private reset(): void {
    this.classId = '';
    this.slotId = '';
    this.pack.set(null);
    this.done.set(null);
    this.error.set(null);
    this.code = '';
  }

  private async load(): Promise<void> {
    try {
      const home = await this.api.get<Home>(`/api/public/${this.slug}`);
      if (!home?.gym?.name) {
        this.home.set(null);
        this.error.set(this.i18n.t('err.server_error'));
        return;
      }
      this.home.set(home);
      if (!this.selected()) this.selected.set(this.days()[0] ?? '');
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }
}
