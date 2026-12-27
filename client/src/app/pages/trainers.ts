import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

interface Trainer {
  id: string; displayName: string; displayNameTh: string | null; bio: string | null;
  phone: string | null; lineId: string | null; email: string | null; color: string; isActive: boolean;
}

@Component({
  selector: 'app-trainers',
  imports: [FormsModule, RouterLink],
  template: `
    <p class="kicker"><a routerLink="/app/more">{{ i18n.t('more') }}</a></p>
    <h1>{{ i18n.t('trainers') }}</h1>
    <p class="muted">{{ i18n.t('trainerHint') }}</p>
    @for (row of trainers(); track row.id) {
      <button class="person" type="button" (click)="edit(row)">
        <span>{{ i18n.named(row.displayName, row.displayNameTh) }}
          <small>{{ row.phone || row.email || '' }}@if (!row.isActive) { · {{ i18n.t('hidden') }} }</small>
        </span>
      </button>
      @if (open() === row.id) {
        <article class="card">
          <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="draft.displayName" /></label>
          <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="draft.displayNameTh" /></label>
          <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="draft.phone" /></label>
          <label class="field">LINE <input [(ngModel)]="draft.lineId" /></label>
          <label class="field">{{ i18n.t('email') }} <input [(ngModel)]="draft.email" /></label>
          @if (auth.role() === 'Owner' && !row.email) {
            <label class="field">{{ i18n.t('password') }} <input type="password" [(ngModel)]="draft.password" autocomplete="new-password" /></label>
            <p class="muted">{{ i18n.t('trainerLoginHint') }}</p>
          }
          <label class="checkline"><input type="checkbox" [(ngModel)]="draft.isActive" /> {{ i18n.t('trainerOn') }}</label>
          @if (auth.role() === 'Owner') {
            <button class="btn ink" type="button" (click)="save(row.id)">{{ i18n.t('save') }}</button>
          }
          @if (savedId() === row.id) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
        </article>
      }
    }
    @if (!trainers().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
    @if (auth.role() === 'Owner') {
      <p class="section-title">{{ i18n.t('addTrainer') }}</p>
      <label class="field">{{ i18n.t('nameEn') }} <input [(ngModel)]="fresh.displayName" /></label>
      <label class="field">{{ i18n.t('nameTh') }} <input [(ngModel)]="fresh.displayNameTh" /></label>
      <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="fresh.phone" /></label>
      <label class="field">{{ i18n.t('email') }} <input [(ngModel)]="fresh.email" /></label>
      <label class="field">{{ i18n.t('password') }} <input type="password" [(ngModel)]="fresh.password" autocomplete="new-password" /></label>
      <p class="muted">{{ i18n.t('trainerLoginHint') }}</p>
      <button class="btn" type="button" (click)="add()">{{ i18n.t('addTrainer') }}</button>
    }
    @if (error()) { <div class="banner">{{ error() }}</div> }
  `,
})
export class TrainersPage {
  readonly i18n = inject(I18n);
  readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly trainers = signal<Trainer[]>([]);
  readonly open = signal('');
  readonly savedId = signal('');
  readonly error = signal('');
  draft = this.blank();
  fresh = this.blank();

  constructor() { void this.load(); }

  edit(row: Trainer): void {
    this.open.set(this.open() === row.id ? '' : row.id);
    this.draft = {
      displayName: row.displayName, displayNameTh: row.displayNameTh ?? '', bio: row.bio ?? '',
      phone: row.phone ?? '', lineId: row.lineId ?? '', email: row.email ?? '', password: '',
      color: row.color, isActive: row.isActive,
    };
  }

  async save(id: string): Promise<void> {
    this.error.set('');
    try {
      await this.api.put(`/api/trainers/${id}`, this.payload(this.draft));
      this.savedId.set(id);
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }

  async add(): Promise<void> {
    this.error.set('');
    try {
      await this.api.post('/api/trainers', this.payload({ ...this.fresh, isActive: true }));
      this.fresh = this.blank();
      this.savedId.set('new');
      await this.load();
    } catch (err) { this.error.set(this.i18n.error(err)); }
  }

  private payload(row: ReturnType<TrainersPage['blank']>) {
    return {
      displayName: row.displayName, displayNameTh: row.displayNameTh, bio: row.bio, phone: row.phone,
      lineId: row.lineId, email: row.email, password: row.password || null, color: row.color, isActive: row.isActive,
    };
  }

  private blank() {
    return { displayName: '', displayNameTh: '', bio: '', phone: '', lineId: '', email: '', password: '', color: '#D83A2E', isActive: true };
  }

  private async load(): Promise<void> {
    this.trainers.set(await this.api.get<Trainer[]>('/api/trainers'));
  }
}
