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

interface RoomEdit { id: string; name: string; nameTh: string; type: string; sortOrder: number; capacity: number; publicPricePerNight: number; publicPricePerWeek: number; publicPricePerMonth: number; isActive: boolean; occupied: boolean; photo: string; }

@Component({
  selector: 'app-rooms',
  imports: [FormsModule],
  template: `
    <h1>{{ i18n.t('rooms') }}</h1>
    @if (error() && !errorRoom()) { <div class="banner">{{ error() }}</div> }
    @for (room of rooms(); track room.id) {
      <article class="card room">
        @if (room.photo) { <img class="card-photo" [src]="room.photo" [alt]="room.name" /> }
        <label class="btn ghost">{{ i18n.t('changePhoto') }}
          <input hidden type="file" accept="image/*" (change)="photo(room, $event)" />
        </label>
        <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="room.name" /></label>
        <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="room.nameTh" /></label>
        <label class="field">{{ i18n.t('perNight') }} <input type="number" [(ngModel)]="room.publicPricePerNight" /></label>
        <label class="field">{{ i18n.t('perWeek') }} <input type="number" [(ngModel)]="room.publicPricePerWeek" /></label>
        <label class="field">{{ i18n.t('perMonth') }} <input type="number" [(ngModel)]="room.publicPricePerMonth" /></label>
        <label class="field">{{ i18n.t('beds') }} <input type="number" min="1" [(ngModel)]="room.capacity" /></label>
        <label class="checkline"><input type="checkbox" [(ngModel)]="room.isActive" [disabled]="room.occupied && room.isActive" /> {{ i18n.t('showOnPage') }}</label>
        @if (room.occupied) { <p class="muted">{{ i18n.t('roomBusy') }}</p> }
        <button class="btn ink" type="button" (click)="save(room)">{{ i18n.t('save') }}</button>
        <button class="btn ghost" type="button" (click)="remove(room)">{{ i18n.t('deleteRoom') }}</button>
        @if (savedId() === room.id) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
        @if (error() && errorRoom() === room.id) { <div class="banner">{{ error() }}</div> }
      </article>
    }
    <article class="card">
      <h2>{{ i18n.t('addRoom') }}</h2>
      <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="draft.name" /></label>
      <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="draft.nameTh" /></label>
      <label class="field">{{ i18n.t('perNight') }} <input type="number" [(ngModel)]="draft.night" /></label>
      <label class="field">{{ i18n.t('perWeek') }} <input type="number" [(ngModel)]="draft.week" /></label>
      <label class="field">{{ i18n.t('perMonth') }} <input type="number" [(ngModel)]="draft.month" /></label>
      <label class="field">{{ i18n.t('beds') }} <input type="number" min="1" [(ngModel)]="draft.beds" /></label>
      <button class="btn" type="button" (click)="add()">{{ i18n.t('addRoom') }}</button>
      @if (savedId() === 'new') { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    </article>
    <p class="section-title">{{ i18n.t('occupied') }}</p>
    @for (stay of stays(); track stay.id) {
      <article class="card room"><h2>{{ stay.roomName }}</h2><p>{{ stay.guestName }} · {{ i18n.dmy(stay.checkIn) }} – {{ i18n.dmy(stay.checkOut) }}</p></article>
    }
  `,
})
export class RoomsPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly rooms = signal<RoomEdit[]>([]);
  readonly stays = signal<{ id: string; roomName: string; guestName: string; checkIn: string; checkOut: string }[]>([]);
  readonly savedId = signal('');
  readonly error = signal('');
  readonly errorRoom = signal('');
  draft = { name: '', nameTh: '', night: 0, week: 0, month: 0, beds: 1 };
  constructor() { void this.load(); }
  async photo(room: RoomEdit, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set('');
    try {
      room.photo = await compress(file);
      await this.save(room);
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
  async save(room: RoomEdit): Promise<void> {
    this.error.set('');
    try {
      await this.api.put(`/api/rooms/${room.id}`, {
        name: room.name, nameTh: room.nameTh, type: room.type || 'Private', isActive: room.isActive, sortOrder: room.sortOrder || 0, capacity: Number(room.capacity) || 1,
        publicPricePerNight: Number(room.publicPricePerNight), publicPricePerWeek: Number(room.publicPricePerWeek), publicPricePerMonth: Number(room.publicPricePerMonth),
        photo: room.photo || '',
      });
      this.savedId.set(room.id);
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
  async add(): Promise<void> {
    this.error.set('');
    try {
      await this.api.post('/api/rooms', { name: this.draft.name, nameTh: this.draft.nameTh, type: Number(this.draft.beds) > 1 ? 'Dorm' : 'Private', isActive: true, sortOrder: 0, capacity: Number(this.draft.beds) || 1, publicPricePerNight: Number(this.draft.night), publicPricePerWeek: Number(this.draft.week), publicPricePerMonth: Number(this.draft.month) });
      this.draft = { name: '', nameTh: '', night: 0, week: 0, month: 0, beds: 1 };
      this.savedId.set('new');
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
  async remove(room: RoomEdit): Promise<void> {
    if (!confirm(this.i18n.t('deleteRoomAsk'))) return;
    this.error.set('');
    this.errorRoom.set('');
    this.savedId.set('');
    try {
      await this.api.delete(`/api/rooms/${room.id}`);
      await this.load();
    } catch (err) {
      this.errorRoom.set(room.id);
      this.error.set(this.i18n.error(err));
    }
  }
  private async load(): Promise<void> {
    const start = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
    this.rooms.set(await this.api.get('/api/rooms'));
    this.stays.set(await this.api.get(`/api/rooms/occupancy?from=${start}&to=2027-12-31`));
  }
}

function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/webp', 0.72);
      if (url.length > 1_500_000) reject(new Error('invalid_file'));
      else resolve(url);
    };
    image.onerror = () => reject(new Error('invalid_file'));
    image.src = URL.createObjectURL(file);
  });
}
