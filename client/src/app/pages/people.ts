import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';

interface Student { id: string; displayName: string; phone: string; lineId: string; priceTierName: string | null; passSummary: string | null; packageName?: string | null; packageNameTh?: string | null; }
interface Tier { id: string; name: string; nameTh: string; }
interface Detail {
  id: string; displayName: string; phone: string; lineId: string; email: string; notes: string;
  priceTierId: string | null; priceTierName: string | null;
  pass: { packages: { name: string; nameTh: string; sessionsRemaining: number | null; expiresOn: string | null; paymentStatus: string; price: number; source: string | null }[]; upcoming: { title: string; titleTh?: string | null; date: string; startTime: string }[] };
}

@Component({
  selector: 'app-students',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>{{ i18n.t('students') }}</h1>
    <label class="field">{{ i18n.t('search') }} <input [(ngModel)]="query" (ngModelChange)="search()" /></label>
    @for (row of rows(); track row.id) {
      <a class="person" [routerLink]="['/app/students', row.id]">
        <span>{{ row.displayName }} <small>{{ row.phone }} · {{ i18n.named(row.packageName, row.packageNameTh) || row.passSummary || row.priceTierName || '' }}</small></span>
      </a>
    }
    @if (!rows().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
    <h2 style="margin-top:18px">{{ i18n.t('students') }}</h2>
    <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
    <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" /></label>
    <button class="btn ink" type="button" (click)="add()">{{ i18n.t('save') }}</button>
  `,
})
export class StudentsPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly rows = signal<Student[]>([]);
  query = '';
  name = '';
  phone = '';
  constructor() { void this.search(); }
  async search(): Promise<void> {
    this.rows.set(await this.api.get<Student[]>(`/api/students?q=${encodeURIComponent(this.query)}`));
  }
  async add(): Promise<void> {
    await this.api.post('/api/students', { displayName: this.name, phone: this.phone });
    this.name = '';
    this.phone = '';
    await this.search();
  }
}

@Component({
  selector: 'app-student',
  imports: [FormsModule, RouterLink],
  template: `
    @if (student(); as row) {
      <p class="kicker"><a routerLink="/app/students">{{ i18n.t('students') }}</a></p>
      <h1>{{ row.displayName }}</h1>
      <p>{{ row.phone }} · {{ row.lineId }}</p>
      <label class="field">{{ i18n.t('tier') }}
        <select [(ngModel)]="tier" (ngModelChange)="saveTier()">
          <option value="">{{ i18n.t('none') }}</option>
          @for (item of tiers(); track item.id) { <option [value]="item.id">{{ item.name }}</option> }
        </select>
      </label>
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      @for (pack of row.pass.packages; track pack.nameTh + pack.expiresOn) {
        <article class="card">
          <h2>{{ i18n.named(pack.name, pack.nameTh) }}</h2>
          <p>@if (pack.sessionsRemaining !== null) { {{ i18n.t('sessionsLeft') }} {{ pack.sessionsRemaining }} · } {{ i18n.t('until') }} {{ i18n.dmy(pack.expiresOn) }} · {{ i18n.baht(pack.price) }}</p>
          @if (pack.source) { <span class="pill">{{ pack.source }}</span> }
        </article>
      }
      @for (item of row.pass.upcoming; track item.date + item.startTime) {
        <article class="card"><div class="time">{{ item.startTime }}</div><h2>{{ i18n.named(item.title, item.titleTh) }}</h2><p>{{ i18n.dmy(item.date) }}</p></article>
      }
    } @else { <p class="empty">{{ i18n.t('loading') }}</p> }
  `,
})
export class StudentPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly student = signal<Detail | null>(null);
  readonly tiers = signal<Tier[]>([]);
  readonly saved = signal(false);
  tier = '';

  constructor() { void this.load(); }

  async saveTier(): Promise<void> {
    const row = this.student();
    if (!row) return;
    await this.api.put(`/api/students/${row.id}/tier`, { priceTierId: this.tier || null });
    this.saved.set(true);
  }

  private async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    const [student, tiers] = await Promise.all([
      this.api.get<Detail>(`/api/students/${id}`),
      this.api.get<Tier[]>('/api/packages/tiers'),
    ]);
    this.student.set(student);
    this.tiers.set(tiers);
    this.tier = student.priceTierId ?? '';
  }
}

@Component({
  selector: 'app-rooms',
  template: `
    <h1>{{ i18n.t('rooms') }}</h1>
    @for (room of rooms(); track room.id) {
      <article class="card room">
        <h2>{{ i18n.lang() === 'th' && room.nameTh ? room.nameTh : room.name }}</h2>
        <p>{{ i18n.baht(room.publicPricePerNight) }} · {{ i18n.baht(room.publicPricePerWeek) }} · {{ i18n.baht(room.publicPricePerMonth) }}</p>
      </article>
    }
    <p class="section-title">{{ i18n.t('occupied') }}</p>
    @for (stay of stays(); track stay.id) {
      <article class="card room"><h2>{{ stay.roomName }}</h2><p>{{ stay.guestName }} · {{ i18n.dmy(stay.checkIn) }} – {{ i18n.dmy(stay.checkOut) }}</p></article>
    }
  `,
})
export class RoomsPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly rooms = signal<{ id: string; name: string; nameTh: string; publicPricePerNight: number; publicPricePerWeek: number; publicPricePerMonth: number }[]>([]);
  readonly stays = signal<{ id: string; roomName: string; guestName: string; checkIn: string; checkOut: string }[]>([]);
  constructor() { void this.load(); }
  private async load(): Promise<void> {
    const start = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
    this.rooms.set(await this.api.get('/api/rooms'));
    this.stays.set(await this.api.get(`/api/rooms/occupancy?from=${start}&to=2027-12-31`));
  }
}
