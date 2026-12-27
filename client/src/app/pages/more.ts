import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { DtvSettingsPanel } from './dtv';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-more',
  imports: [RouterLink],
  template: `
    <h1>{{ i18n.t('more') }}</h1>
    <p class="muted">{{ auth.session()?.displayName }}</p>
    <a class="person" routerLink="/app/students">{{ i18n.t('students') }}</a>
    <a class="person" routerLink="/app/trainers">{{ i18n.t('trainers') }}</a>
    <a class="person" routerLink="/app/packages">{{ i18n.t('packages') }}</a>
    <a class="person" routerLink="/app/rooms">{{ i18n.t('rooms') }}</a>
    <a class="person" routerLink="/app/notifications">{{ i18n.t('notifications') }}</a>
    @if (auth.role() === 'Owner') { <a class="person" routerLink="/app/month">{{ i18n.t('month') }}</a> }
    @if (auth.role() === 'Owner') { <a class="person" routerLink="/app/dtv">{{ i18n.t('dtvApplications') }}</a> }
    @if (auth.role() === 'Owner') { <a class="person" routerLink="/app/page">{{ i18n.t('pageEdit') }}</a> }
    @if (auth.role() === 'Owner') { <a class="person" routerLink="/app/settings">{{ i18n.t('settings') }}</a> }
    <button class="btn ghost" type="button" (click)="logout()">{{ i18n.t('logout') }}</button>
  `,
})
export class MorePage {
  readonly i18n = inject(I18n);
  readonly auth = inject(Auth);
  private readonly router = inject(Router);
  logout(): void { this.auth.clear(); void this.router.navigateByUrl('/g/muay-thai-gym'); }
}

interface Note { id: string; titleTh: string; titleEn: string; bodyTh: string; bodyEn: string; isRead: boolean; }

@Component({
  selector: 'app-notes',
  template: `
    <h1>{{ i18n.t('notifications') }}</h1>
    @for (note of notes(); track note.id) {
      <button class="person" type="button" (click)="read(note)">
        <span>{{ i18n.lang() === 'th' ? note.titleTh : note.titleEn }}
          <small>{{ i18n.lang() === 'th' ? note.bodyTh : note.bodyEn }}</small>
        </span>
      </button>
    }
    @if (!notes().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
  `,
})
export class NotesPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly notes = signal<Note[]>([]);
  constructor() { void this.load(); }
  async read(note: Note): Promise<void> {
    await this.api.post(`/api/notifications/${note.id}/read`);
    await this.load();
  }
  private async load(): Promise<void> { this.notes.set(await this.api.get('/api/notifications')); }
}

interface Settings {
  name: string; phone: string; lineId: string; promptPayId: string; promptPayIdType: string;
  cancellationNoticeHours: number; noShowCountsAsUsed: boolean; lateCancelCountsAsUsed: boolean;
  privateSessionPrice: number; merchantName: string; city: string; taglineTh: string; taglineEn: string;
  address: string; email: string; defaultLanguage: string;
}

@Component({
  selector: 'app-settings',
  imports: [FormsModule, DtvSettingsPanel],
  template: `
    <h1>{{ i18n.t('settings') }}</h1>
    <h2>{{ i18n.t('owners') }}</h2>
    <p class="muted">{{ i18n.t('ownerHint') }}</p>
    @for (owner of owners(); track owner.id) {
      <article class="card"><h2>{{ owner.displayName }}</h2><p>{{ owner.email }}</p></article>
    }
    <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="ownerName" /></label>
    <label class="field">{{ i18n.t('email') }} <input [(ngModel)]="ownerEmail" autocomplete="off" /></label>
    <label class="field">{{ i18n.t('password') }} <input [(ngModel)]="ownerPassword" type="password" autocomplete="new-password" /></label>
    <p class="muted">{{ i18n.t('passwordRule') }}</p>
    <button class="btn ink" type="button" (click)="addOwner()">{{ i18n.t('addOwner') }}</button>
    @if (ownerSaved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    @if (ownerError()) { <div class="banner">{{ ownerError() }}</div> }
    <h2 style="margin-top:22px">{{ i18n.t('changePassword') }}</h2>
    <label class="field">{{ i18n.t('currentPassword') }} <input [(ngModel)]="currentPassword" type="password" autocomplete="current-password" /></label>
    <label class="field">{{ i18n.t('newPassword') }} <input [(ngModel)]="newPassword" type="password" autocomplete="new-password" /></label>
    <button class="btn" type="button" (click)="changePassword()">{{ i18n.t('changePassword') }}</button>
    @if (passwordSaved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    @if (passwordError()) { <div class="banner">{{ passwordError() }}</div> }
    <p class="kicker" style="margin-top:22px">{{ i18n.t('hiddenPrice') }} · Local</p>
    <p class="muted">{{ i18n.t('localPriceHint') }}</p>
    @if (form(); as row) {
      @if (!row.phone || !row.promptPayId) { <div class="banner">{{ i18n.t('contactMissing') }}</div> }
      <label class="field">{{ i18n.t('promptPayId') }} <input [(ngModel)]="row.promptPayId" /></label>
      <p class="muted">{{ i18n.t('promptPayHint') }}</p>
      <label class="field">{{ i18n.t('privatePrice') }} <input type="number" [(ngModel)]="row.privateSessionPrice" /></label>
      <label class="field">{{ i18n.t('cancelHours') }} <input type="number" [(ngModel)]="row.cancellationNoticeHours" /></label>
      <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="row.phone" /></label>
      <p class="muted">{{ i18n.t('phoneHint') }}</p>
      <label class="field">LINE <input [(ngModel)]="row.lineId" /></label>
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      <button class="btn" type="button" (click)="save(row)">{{ i18n.t('save') }}</button>
    }
    <app-dtv-settings />
  `,
})
export class SettingsPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly form = signal<Settings | null>(null);
  readonly owners = signal<{ id: string; displayName: string; email: string }[]>([]);
  readonly saved = signal(false);
  readonly ownerSaved = signal(false);
  readonly ownerError = signal('');
  readonly passwordSaved = signal(false);
  readonly passwordError = signal('');
  ownerName = '';
  ownerEmail = '';
  ownerPassword = '';
  currentPassword = '';
  newPassword = '';
  constructor() {
    void this.api.get<Settings>('/api/settings').then((row) => this.form.set(row));
    void this.loadOwners();
  }
  async save(row: Settings): Promise<void> {
    this.form.set(await this.api.put<Settings>('/api/settings', row));
    this.saved.set(true);
  }
  async addOwner(): Promise<void> {
    this.ownerError.set('');
    this.ownerSaved.set(false);
    this.passwordError.set('');
    this.passwordSaved.set(false);
    try {
      await this.api.post('/api/settings/owners', { displayName: this.ownerName, email: this.ownerEmail, password: this.ownerPassword });
      this.ownerName = '';
      this.ownerEmail = '';
      this.ownerPassword = '';
      this.ownerSaved.set(true);
      await this.loadOwners();
    } catch (err) { this.ownerError.set(this.i18n.error(err)); }
  }
  async changePassword(): Promise<void> {
    this.passwordError.set('');
    this.passwordSaved.set(false);
    this.ownerError.set('');
    this.ownerSaved.set(false);
    try {
      await this.api.put('/api/auth/password', { currentPassword: this.currentPassword, newPassword: this.newPassword });
      this.currentPassword = '';
      this.newPassword = '';
      this.passwordSaved.set(true);
    } catch (err) { this.passwordError.set(this.i18n.error(err)); }
  }
  private async loadOwners(): Promise<void> {
    this.owners.set(await this.api.get('/api/settings/owners'));
  }
}

interface TierPrice { priceTierId: string; tierName: string; mode: string; amount: number; resolvedPrice: number; }
interface Pack {
  id: string; name: string; nameTh: string; description: string; descriptionTh: string; kind: string;
  sessionCount: number | null; durationDays: number | null; includesAccommodation: boolean;
  publicPrice: number; isActive: boolean; sortOrder: number; tierPrices: TierPrice[];
  dtvEligible?: boolean; sessionsPerWeek?: number | null;
}

@Component({
  selector: 'app-packages',
  imports: [FormsModule],
  template: `
    <h1>{{ i18n.t('packages') }}</h1>
    <p class="muted">{{ i18n.t('packageListHint') }}</p>
    @for (pack of packs(); track pack.id) {
      <button class="person" type="button" (click)="open.set(open() === pack.id ? '' : pack.id)">
        <span>{{ i18n.named(pack.name, pack.nameTh) }}
          <small>{{ i18n.baht(pack.publicPrice) }}@if (pack.durationDays) { · {{ pack.durationDays }} {{ pack.durationDays === 1 ? i18n.t('dayOne') : i18n.t('durationDays') }} }@if (!pack.isActive) { · {{ i18n.t('hidden') }} }</small>
        </span>
      </button>
      @if (open() === pack.id) {
        <article class="card">
          <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="pack.name" /></label>
          <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="pack.nameTh" /></label>
          <label class="field">{{ i18n.t('publicPrice') }} <input type="number" [(ngModel)]="pack.publicPrice" /></label>
          <label class="field">{{ i18n.t('durationDays') }} <input type="number" [(ngModel)]="pack.durationDays" /></label>
          <label class="field">{{ i18n.t('sessionCount') }} <input type="number" [(ngModel)]="pack.sessionCount" /></label>
          <label class="field">{{ i18n.t('dtvPerWeek') }} <input type="number" [(ngModel)]="pack.sessionsPerWeek" /></label>
          <label class="checkline"><input type="checkbox" [(ngModel)]="pack.includesAccommodation" /> {{ i18n.t('includesRoom') }}</label>
          <label class="checkline"><input type="checkbox" [(ngModel)]="pack.dtvEligible" /> {{ i18n.t('dtvEligible') }}</label>
          <label class="checkline"><input type="checkbox" [(ngModel)]="pack.isActive" /> {{ i18n.t('showOnPage') }}</label>
          @for (tier of pack.tierPrices; track tier.priceTierId) {
            <label class="field">{{ i18n.t('hiddenPrice') }} · {{ tier.tierName }} <input type="number" [(ngModel)]="tier.amount" /></label>
          }
          <button class="btn ink" type="button" (click)="save(pack)">{{ i18n.t('save') }}</button>
          @if (savedId() === pack.id) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
        </article>
      }
    }
    <article class="card">
      <h2>{{ i18n.t('addPackage') }}</h2>
      <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="draft.name" /></label>
      <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="draft.nameTh" /></label>
      <label class="field">{{ i18n.t('publicPrice') }} <input type="number" [(ngModel)]="draft.publicPrice" /></label>
      <label class="field">{{ i18n.t('durationDays') }} <input type="number" [(ngModel)]="draft.durationDays" /></label>
      <label class="checkline"><input type="checkbox" [(ngModel)]="draft.dtvEligible" /> {{ i18n.t('dtvEligible') }}</label>
      <button class="btn" type="button" (click)="add()">{{ i18n.t('addPackage') }}</button>
      @if (savedId() === 'new') { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    </article>
    @if (error()) { <div class="banner">{{ error() }}</div> }
  `,
})
export class PackagesPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly packs = signal<Pack[]>([]);
  readonly open = signal('');
  readonly savedId = signal('');
  readonly error = signal('');
  draft = { name: '', nameTh: '', publicPrice: 0, durationDays: 30, dtvEligible: false };
  constructor() { void this.load(); }
  async load(): Promise<void> { this.packs.set(await this.api.get<Pack[]>('/api/packages')); }
  async save(pack: Pack): Promise<void> {
    this.error.set('');
    try {
      await this.api.put(`/api/packages/${pack.id}`, {
        name: pack.name, nameTh: pack.nameTh, description: pack.description, descriptionTh: pack.descriptionTh,
        kind: pack.kind, sessionCount: pack.sessionCount === null ? null : Number(pack.sessionCount), durationDays: pack.durationDays === null ? null : Number(pack.durationDays),
        includesAccommodation: pack.includesAccommodation, publicPrice: Number(pack.publicPrice),
        isActive: pack.isActive, sortOrder: pack.sortOrder, dtvEligible: Boolean(pack.dtvEligible), sessionsPerWeek: pack.sessionsPerWeek == null ? null : Number(pack.sessionsPerWeek),
        tierPrices: pack.tierPrices.map((tier) => ({ priceTierId: tier.priceTierId, mode: tier.mode, amount: Number(tier.amount) })),
      });
      this.savedId.set(pack.id);
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
  async add(): Promise<void> {
    this.error.set('');
    try {
      await this.api.post('/api/packages', { ...this.draft, publicPrice: Number(this.draft.publicPrice), durationDays: Number(this.draft.durationDays), isActive: true });
      this.draft = { name: '', nameTh: '', publicPrice: 0, durationDays: 30, dtvEligible: false };
      this.savedId.set('new');
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }
}
