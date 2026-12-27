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
  pass: {
    packages: { name: string; nameTh: string; sessionsRemaining: number | null; expiresOn: string | null; paymentStatus: string; price: number; source: string | null }[];
    upcoming: { title: string; titleTh?: string | null; date: string; startTime: string; paymentStatus?: string; amountDue?: number; checkedIn?: boolean; paymentId?: string | null }[];
    rooms?: { id: string; roomName: string; roomNameTh?: string | null; checkIn: string; checkOut: string; status: string; price: number }[];
    payments?: { id: string; description: string | null; amount: number; status: string }[];
  };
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
      <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
      <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" inputmode="tel" /></label>
      <label class="field">LINE <input [(ngModel)]="lineId" /></label>
      <label class="field">{{ i18n.t('tier') }}
        <select [(ngModel)]="tier">
          <option value="">{{ i18n.t('none') }}</option>
          @for (item of tiers(); track item.id) { <option [value]="item.id">{{ item.name }}</option> }
        </select>
      </label>
      <button class="btn" type="button" (click)="saveStudent()">{{ i18n.t('save') }}</button>
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      @if (error()) { <div class="banner">{{ error() }}</div> }
      <p class="section-title">{{ i18n.t('packages') }}</p>
      @for (pack of row.pass.packages; track pack.nameTh + pack.expiresOn) {
        <article class="card">
          <h2>{{ i18n.named(pack.name, pack.nameTh) }}</h2>
          <p>@if (pack.sessionsRemaining !== null) { {{ i18n.t('sessionsLeft') }} {{ pack.sessionsRemaining }} · } {{ i18n.t('until') }} {{ i18n.dmy(pack.expiresOn) }} · {{ i18n.baht(pack.price) }} · {{ pack.paymentStatus === 'Paid' ? i18n.t('paid') : i18n.t('unpaid') }}</p>
          @if (pack.source) { <span class="pill">{{ pack.source }}</span> }
        </article>
      }
      @if (!row.pass.packages.length) { <p class="empty">{{ i18n.t('empty') }}</p> }
      <p class="section-title">{{ i18n.t('bookingHistory') }}</p>
      @for (item of row.pass.upcoming; track item.date + item.startTime + item.title) {
        <article class="card">
          <div class="time">{{ item.startTime }}</div>
          <h2>{{ i18n.named(item.title, item.titleTh) }}</h2>
          <p>{{ i18n.dmy(item.date) }}@if (item.checkedIn) { · {{ i18n.t('checkedIn') }} }@if ((item.amountDue ?? 0) > 0 && item.paymentStatus !== 'Paid') { · {{ i18n.t('unpaid') }} · {{ i18n.baht(item.amountDue ?? 0) }} } @else if (item.paymentStatus === 'Paid') { · {{ i18n.t('paid') }} }</p>
        </article>
      }
      @for (stay of row.pass.rooms ?? []; track stay.id) {
        <article class="card room">
          <h2>{{ i18n.named(stay.roomName, stay.roomNameTh) }}</h2>
          <p>{{ i18n.dmy(stay.checkIn) }} – {{ i18n.dmy(stay.checkOut) }} · {{ i18n.baht(stay.price) }} · {{ i18n.status(stay.status) }}</p>
        </article>
      }
      @if (!row.pass.upcoming.length && !(row.pass.rooms ?? []).length) { <p class="empty">{{ i18n.t('empty') }}</p> }
      <p class="section-title">{{ i18n.t('paymentHistory') }}</p>
      @for (pay of row.pass.payments ?? []; track pay.id) {
        <a class="person" [routerLink]="['/app/pay', pay.id]">
          <span>{{ pay.description || i18n.t('amount') }} <small>{{ pay.status === 'Paid' ? i18n.t('paid') : i18n.t('unpaid') }}</small></span>
          <span>{{ i18n.baht(pay.amount) }}</span>
        </a>
      }
      @if (!(row.pass.payments ?? []).length) { <p class="empty">{{ i18n.t('empty') }}</p> }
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
  readonly error = signal('');
  name = '';
  phone = '';
  lineId = '';
  tier = '';

  constructor() { void this.load(); }

  async saveStudent(): Promise<void> {
    const row = this.student();
    if (!row) return;
    this.error.set('');
    this.saved.set(false);
    try {
      const saved = await this.api.put<Detail>(`/api/students/${row.id}`, {
        displayName: this.name, phone: this.phone, lineId: this.lineId, email: row.email,
        priceTierId: this.tier || null, notes: row.notes,
      });
      this.student.set(saved);
      this.name = saved.displayName;
      this.phone = saved.phone ?? '';
      this.lineId = saved.lineId ?? '';
      this.tier = saved.priceTierId ?? '';
      this.saved.set(true);
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    const [student, tiers] = await Promise.all([
      this.api.get<Detail>(`/api/students/${id}`),
      this.api.get<Tier[]>('/api/packages/tiers'),
    ]);
    this.student.set(student);
    this.tiers.set(tiers);
    this.name = student.displayName;
    this.phone = student.phone ?? '';
    this.lineId = student.lineId ?? '';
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
    <article class="card">
      <h2>{{ i18n.t('bookStay') }}</h2>
      <label class="field">{{ i18n.t('room') }}
        <select [(ngModel)]="stay.roomId" (ngModelChange)="stay.roomId = $event">
          @for (room of rooms(); track room.id) {
            @if (room.isActive) { <option [value]="room.id">{{ i18n.lang() === 'th' && room.nameTh ? room.nameTh : room.name }}</option> }
          }
        </select>
      </label>
      <label class="field">{{ i18n.t('students') }}
        <select [(ngModel)]="stay.studentId" (ngModelChange)="pickStayStudent($event)">
          <option value="">{{ i18n.t('newStudent') }}</option>
          @for (person of students(); track person.id) {
            <option [value]="person.id">{{ person.displayName }} · {{ person.phone }}</option>
          }
        </select>
      </label>
      @if (!stay.studentId) {
        <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="stay.name" /></label>
        <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="stay.phone" inputmode="tel" /></label>
      }
      <label class="field">{{ i18n.t('checkInDate') }} <input type="date" [(ngModel)]="stay.checkIn" /></label>
      <label class="field">{{ i18n.t('checkOutDate') }} <input type="date" [(ngModel)]="stay.checkOut" /></label>
      @if (stayTotal() > 0) { <p>{{ i18n.t('stayTotal') }} {{ i18n.baht(stayTotal()) }}</p> }
      <label class="checkline"><input type="checkbox" [(ngModel)]="stay.paidNow" /> {{ i18n.t('cash') }}</label>
      <button class="btn" type="button" (click)="bookStay()">{{ i18n.t('bookStay') }}</button>
      @if (savedId() === 'stay') { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    </article>
    @for (room of rooms(); track room.id) {
      <article class="card room">
        @if (room.photo) { <img class="card-photo" [src]="room.photo" [alt]="room.name" /> }
        <label class="btn ghost">{{ i18n.t('changePhoto') }}
          <input hidden type="file" accept="image/*" (change)="photo(room, $event)" />
        </label>
        <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="room.name" /></label>
        <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="room.nameTh" /></label>
        <label class="field">{{ i18n.t('perNight') }} <input type="number" [(ngModel)]="room.publicPricePerNight" /></label>
        <label class="field">{{ i18n.t('priceMonth') }} <input type="number" [(ngModel)]="room.publicPricePerMonth" /></label>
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
      <label class="field">{{ i18n.t('priceMonth') }} <input type="number" [(ngModel)]="draft.month" /></label>
      <label class="field">{{ i18n.t('beds') }} <input type="number" min="1" [(ngModel)]="draft.beds" /></label>
      <button class="btn" type="button" (click)="add()">{{ i18n.t('addRoom') }}</button>
      @if (savedId() === 'new') { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    </article>
    <p class="section-title">{{ i18n.t('occupied') }}</p>
    @for (row of stays(); track row.id) {
      <article class="card room"><h2>{{ row.roomName }}</h2><p>{{ row.guestName }} · {{ i18n.dmy(row.checkIn) }} – {{ i18n.dmy(row.checkOut) }}</p></article>
    }
  `,
})
export class RoomsPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly rooms = signal<RoomEdit[]>([]);
  readonly stays = signal<{ id: string; roomName: string; guestName: string; checkIn: string; checkOut: string }[]>([]);
  readonly students = signal<{ id: string; displayName: string; phone: string }[]>([]);
  readonly savedId = signal('');
  readonly error = signal('');
  readonly errorRoom = signal('');
  draft = { name: '', nameTh: '', night: 0, week: 0, month: 0, beds: 1 };
  stay = { roomId: '', studentId: '', name: '', phone: '', checkIn: '', checkOut: '', paidNow: false };
  pickStayStudent(id: string): void {
    this.stay.studentId = id;
    const person = this.students().find((row) => row.id === id);
    this.stay.name = person?.displayName ?? '';
    this.stay.phone = person?.phone ?? '';
  }
  constructor() { void this.load(); }
  stayTotal(): number {
    const room = this.rooms().find((row) => row.id === this.stay.roomId);
    if (!room || !this.stay.checkIn || !this.stay.checkOut || this.stay.checkOut <= this.stay.checkIn) return 0;
    const nights = Math.round((Date.parse(this.stay.checkOut) - Date.parse(this.stay.checkIn)) / 86400000);
    if (room.publicPricePerMonth > 0 && nights >= 30) return room.publicPricePerMonth * Math.floor(nights / 30) + room.publicPricePerNight * (nights % 30);
    return room.publicPricePerNight * nights;
  }
  async bookStay(): Promise<void> {
    this.error.set('');
    this.errorRoom.set('');
    this.savedId.set('');
    try {
      await this.api.post('/api/rooms/bookings', {
        roomId: this.stay.roomId, studentId: this.stay.studentId || null, displayName: this.stay.name, phone: this.stay.phone,
        checkIn: this.stay.checkIn, checkOut: this.stay.checkOut, period: 'Night',
        markPaid: this.stay.paidNow, method: this.stay.paidNow ? 'Cash' : null,
      });
      this.stay = { roomId: this.stay.roomId, studentId: '', name: '', phone: '', checkIn: this.stay.checkIn, checkOut: this.stay.checkOut, paidNow: false };
      this.savedId.set('stay');
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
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
        publicPricePerNight: Number(room.publicPricePerNight), publicPricePerWeek: Number(room.publicPricePerNight) * 7, publicPricePerMonth: Number(room.publicPricePerMonth),
        photo: room.photo || '',
      });
      this.savedId.set(room.id);
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
  async add(): Promise<void> {
    this.error.set('');
    try {
      await this.api.post('/api/rooms', { name: this.draft.name, nameTh: this.draft.nameTh, type: Number(this.draft.beds) > 1 ? 'Dorm' : 'Private', isActive: true, sortOrder: 0, capacity: Number(this.draft.beds) || 1, publicPricePerNight: Number(this.draft.night), publicPricePerWeek: Number(this.draft.night) * 7, publicPricePerMonth: Number(this.draft.month) });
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
    this.students.set(await this.api.get('/api/students'));
    if (!this.stay.roomId) this.stay.roomId = this.rooms().find((room) => room.isActive)?.id ?? '';
    if (!this.stay.checkIn) this.stay.checkIn = start;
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
