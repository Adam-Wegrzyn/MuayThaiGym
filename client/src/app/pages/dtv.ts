import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { DTV_DISCLAIMER, DTV_UNVERIFIED } from '../core/dtv-desk';
import { I18n } from '../core/i18n';

const EMBASSIES = ['generic', 'london', 'los-angeles', 'singapore', 'paris'];

interface Program { id: string; name: string; durationDays: number | null; sessionsPerWeek: number | null; publicPrice: number; }
interface PublicDtv { offered: boolean; turnaroundEn: string; refundEn: string; programs: Program[]; }
interface Created { id: string; token: string; amountDue: number; promptPayPayload: string | null; }
interface Row { id: string; name: string; status: string; programName: string; referenceNumber: string; price: number; amountPaid: number; source: string | null; }
interface Doc { id: string; kind: string; version: number; fileName: string; }
interface Check { id?: string; titleEn: string; titleTh: string; verified: boolean; sourceUrl: string | null; lastReviewed: string | null; }
interface Detail {
  id: string; status: string; referenceNumber: string; firstName: string; lastName: string; email: string; phone: string;
  nationality: string; passportNumber: string; embassyCode: string; programName: string; programNameTh: string;
  sessionsPerWeek: number | null; price: number; amountPaid: number; source: string | null; token: string;
  programStart: string; programEnd: string; comments: string | null;
  timeline: { fromStatus: string | null; toStatus: string; note: string | null; actor: string; atUtc?: string }[];
  documents: Doc[]; checklist: Check[];
}
interface Summary { byStatus: { status: string; count: number }[]; revenue: number; sources: { source: string; started: number; submitted: number; paid: number }[]; }
interface Settings {
  satCertified: boolean; satCertificateNumber: string; offerDtvPrograms: boolean; canOffer: boolean;
  legalName: string; signatoryName: string; dtvTurnaroundEn: string; dtvTurnaroundTh: string;
  dtvRefundEn: string; dtvRefundTh: string; passportRetentionDays: number;
}

@Component({
  selector: 'app-dtv-apply',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="phone"><div class="page">
      <p class="kicker"><a routerLink="/g/{{ slug }}">Camp</a></p>
      <h1>DTV training program</h1>
      <div class="banner">{{ disclaimer }}</div>
      <p class="muted">{{ unverified }}</p>
      @if (info(); as page) {
        @if (!page.offered) { <p class="empty">This gym is not offering DTV programs.</p> }
        @else if (done(); as result) {
          <h2>Application received</h2>
          <p>Payment is still open. The spot in the program is requested, not a visa.</p>
          <div class="money">{{ i18n.baht(result.amountDue) }}</div>
          @if (result.promptPayPayload) { <p class="muted">{{ result.promptPayPayload }}</p> }
          <a class="btn" [routerLink]="['/g', slug, 'dtv', result.token]">See status</a>
        } @else {
          <p>{{ page.turnaroundEn }}</p>
          <label class="field">Program
            <select [(ngModel)]="packageId">
              @for (item of page.programs; track item.id) {
                <option [value]="item.id">{{ item.name }} · {{ item.sessionsPerWeek || '—' }} / week · {{ i18n.baht(item.publicPrice) }}</option>
              }
            </select>
          </label>
          <label class="field">First name <input [(ngModel)]="firstName" /></label>
          <label class="field">Last name <input [(ngModel)]="lastName" /></label>
          <label class="field">Email <input [(ngModel)]="email" type="email" /></label>
          <label class="field">Phone with country code <input [(ngModel)]="phone" placeholder="+1-000-000-0101" /></label>
          <label class="field">Country of origin <input [(ngModel)]="country" /></label>
          <label class="field">Nationality <input [(ngModel)]="nationality" /></label>
          <label class="field">Date of birth <input type="date" [(ngModel)]="dob" /></label>
          <label class="field">Passport number <input [(ngModel)]="passport" /></label>
          <label class="field">Passport expiry <input type="date" [(ngModel)]="passportExpiry" /></label>
          <label class="field">Passport photo page
            <input type="file" accept="image/*" (change)="file = $any($event.target).files?.[0] ?? null" />
          </label>
          <label class="field">Home or legal address <textarea [(ngModel)]="address"></textarea></label>
          <label class="field">Planned arrival <input type="date" [(ngModel)]="arrival" /></label>
          <label class="field">Embassy or consulate
            <select [(ngModel)]="embassy">
              @for (item of embassies; track item) { <option [value]="item">{{ embassyName(item) }}</option> }
            </select>
          </label>
          <label class="field">Currently in Thailand
            <select [(ngModel)]="inThai">
              <option [ngValue]="false">No</option>
              <option [ngValue]="true">Yes</option>
            </select>
          </label>
          @if (inThai) {
            <label class="field">Current visa type <input [(ngModel)]="visaType" /></label>
            <label class="field">Current visa expiry <input type="date" [(ngModel)]="visaExpiry" /></label>
          }
          <label class="field">Questions <textarea [(ngModel)]="comments"></textarea></label>
          <p>{{ page.refundEn }}</p>
          <label class="checkline"><input type="checkbox" [(ngModel)]="terms" /> I accept the gym's letter timing and refund policy. This is not a visa approval.</label>
          @if (error()) { <div class="banner">{{ error() }}</div> }
          <button class="btn" type="button" [disabled]="busy()" (click)="submit()">Submit and pay</button>
        }
      } @else { <p class="empty">Loading</p> }
    </div></div>
  `,
})
export class DtvApplyPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly disclaimer = DTV_DISCLAIMER;
  readonly unverified = DTV_UNVERIFIED;
  readonly embassies = EMBASSIES;
  slug = '';
  readonly info = signal<PublicDtv | null>(null);
  readonly done = signal<Created | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  packageId = '';
  firstName = '';
  lastName = '';
  email = '';
  phone = '';
  country = '';
  nationality = '';
  dob = '';
  passport = '';
  passportExpiry = '';
  address = '';
  arrival = '';
  embassy = 'generic';
  inThai = false;
  visaType = '';
  visaExpiry = '';
  comments = '';
  terms = false;
  file: File | null = null;
  private started = false;

  embassyName(code: string): string {
    const names: Record<string, string> = { generic: 'No specific embassy', london: 'London', 'los-angeles': 'Los Angeles', singapore: 'Singapore', paris: 'Paris' };
    return names[code] ?? code;
  }

  constructor() {
    document.title = 'DTV training program';
    this.i18n.bind('student');
    this.slug = this.route.snapshot.paramMap.get('slug') ?? '';
    const src = this.route.snapshot.queryParamMap.get('src');
    if (src) sessionStorage.setItem('camp-src', src);
    void this.api.get<PublicDtv>(`/api/public/${this.slug}/dtv`).then((row) => {
      this.info.set(row);
      this.packageId = row.programs[0]?.id ?? '';
    }).catch((err) => this.error.set(String(err instanceof Error ? err.message : err)));
  }

  async submit(): Promise<void> {
    if (!this.started) {
      this.started = true;
      const src = sessionStorage.getItem('camp-src') ?? '';
      await this.api.post(`/api/public/${this.slug}/dtv/start?src=${encodeURIComponent(src)}`).catch(() => undefined);
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const src = sessionStorage.getItem('camp-src') ?? '';
      const created = await this.api.post<Created>(`/api/public/${this.slug}/dtv/applications`, {
        firstName: this.firstName, lastName: this.lastName, email: this.email, phone: this.phone,
        countryOfOrigin: this.country, nationality: this.nationality, dateOfBirth: this.dob,
        passportNumber: this.passport, passportExpiry: this.passportExpiry, homeAddress: this.address,
        plannedArrival: this.arrival, embassyCode: this.embassy, currentlyInThailand: this.inThai,
        currentVisaType: this.visaType, currentVisaExpiry: this.visaExpiry, comments: this.comments,
        termsAccepted: this.terms, packageId: this.packageId, source: src,
      });
      if (this.file) await this.api.upload(`/api/public/${this.slug}/dtv/applications/${created.id}/passport`, this.file).catch(() => undefined);
      this.done.set(created);
    } catch (err) {
      this.error.set(this.explain(err));
    } finally {
      this.busy.set(false);
    }
  }

  private explain(err: unknown): string {
    const code = err instanceof Error ? err.message : '';
    const map: Record<string, string> = {
      passport_window: 'Passport expiry must be at least 6 months after the planned arrival.',
      terms: 'Accept the gym letter timing and refund policy to continue.',
      current_visa: 'If you are in Thailand, add the current visa type and expiry.',
      email: 'Enter an email address.',
      first_name: 'First and last name are required.',
      sat_required: 'This gym has not switched on DTV programs.',
    };
    return map[code] ?? 'Check the form and try again.';
  }
}

@Component({
  selector: 'app-dtv-status',
  imports: [RouterLink],
  template: `
    <div class="phone"><div class="page">
      <p class="kicker"><a [routerLink]="['/g', slug]">Camp</a></p>
      <h1>DTV status</h1>
      <div class="banner">{{ disclaimer }}</div>
      @if (row(); as item) {
        <p class="kicker">{{ item.referenceNumber }}</p>
        <h2>{{ item.firstName }} {{ item.lastName }}</h2>
        <p>{{ label(item.status) }}</p>
        <p>{{ next(item.status) }}</p>
        <article class="card">
          <h2>Checklist</h2>
          <p class="muted">{{ unverified }}</p>
          @for (check of item.checklist; track check.id || check.titleEn) {
            <p>{{ check.titleEn }} @if (!check.verified) { · {{ unverified }} }</p>
          }
        </article>
        @if (item.documents.length) { <p class="section-title">Documents</p> }
        @for (doc of item.documents; track doc.id) {
          <button class="person" type="button" (click)="open(doc)"><span>{{ doc.fileName }} <small>v{{ doc.version }} · {{ doc.kind }}</small></span></button>
        }
        @if (text()) { <pre class="card">{{ text() }}</pre> }
        @if (item.status === 'LetterIssued') {
          <button class="btn" type="button" (click)="report('AppliedAtEmbassy')">I applied at the embassy</button>
        }
        @if (item.status === 'AppliedAtEmbassy') {
          <button class="btn ok" type="button" (click)="report('Approved')">I was approved</button>
          <button class="btn ghost" type="button" (click)="report('Refused')">I was refused</button>
        }
        @if (item.status === 'Approved') {
          <button class="btn" type="button" (click)="report('Arrived')">I arrived and started training</button>
        }
      } @else { <p class="empty">{{ error() || 'Loading' }}</p> }
    </div></div>
  `,
})
export class DtvStatusPage {
  private readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly disclaimer = DTV_DISCLAIMER;
  readonly unverified = DTV_UNVERIFIED;
  slug = '';
  token = '';
  readonly row = signal<Detail | null>(null);
  readonly text = signal('');
  readonly error = signal('');

  label(status: string): string {
    const names: Record<string, string> = {
      PaymentPending: 'Payment pending', Paid: 'Paid', DocumentsInProgress: 'Documents in progress',
      LetterIssued: 'Letter issued', ExtraDocumentsRequested: 'Extra documents requested',
      AppliedAtEmbassy: 'Applied at embassy', Approved: 'Approved', Refused: 'Refused', Arrived: 'Arrived', Cancelled: 'Cancelled', Submitted: 'Submitted',
    };
    return names[status] ?? status;
  }

  constructor() {
    document.title = 'DTV status';
    this.i18n.bind('student');
    this.slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    void this.load();
  }

  next(status: string): string {
    const steps: Record<string, string> = {
      PaymentPending: 'Next: pay the gym. The embassy has not received anything yet.',
      Paid: 'Next: the gym prepares the enrollment letter.',
      DocumentsInProgress: 'Next: wait for the gym to issue the letter.',
      LetterIssued: 'Next: you can tell us when you apply at the embassy. Check that embassy yourself.',
      ExtraDocumentsRequested: 'Next: send the gym the extra documents they asked for.',
      AppliedAtEmbassy: 'Next: tell us the embassy result when you have it. That result is not the gym\'s decision.',
      Approved: 'Next: tell us when you arrive and start training.',
      Arrived: 'You are marked as training. The visa itself was decided by Thai authorities.',
      Refused: 'You reported a refusal. The gym cannot change that decision.',
      Cancelled: 'This application is closed.',
    };
    return steps[status] ?? 'The gym will update this page.';
  }

  async report(status: string): Promise<void> {
    this.row.set(await this.api.post<Detail>(`/api/public/${this.slug}/dtv/status/${this.token}/report`, { status }));
  }

  async open(doc: Doc): Promise<void> {
    const file = await this.api.get<{ fileName: string; body: string }>(`/api/public/${this.slug}/dtv/status/${this.token}/documents/${doc.id}`);
    this.text.set(file.body);
    const blob = new Blob([file.body], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file.fileName.replace(/\.pdf$/, '.txt');
    link.click();
  }

  private async load(): Promise<void> {
    try { this.row.set(await this.api.get<Detail>(`/api/public/${this.slug}/dtv/status/${this.token}`)); }
    catch (err) { this.error.set(err instanceof Error ? err.message : 'Not found'); }
  }
}

@Component({
  selector: 'app-dtv-list',
  imports: [FormsModule, RouterLink],
  template: `
    <p class="kicker"><a routerLink="/app/today">{{ i18n.t('today') }}</a></p>
    <h1>{{ i18n.t('dtvApplications') }}</h1>
    <div class="banner">{{ i18n.t('dtvDisclaimer') }}</div>
    <p class="muted">{{ i18n.t('dtvUnverified') }}</p>
    <a class="linkish" routerLink="/g/muay-thai-gym/dtv/demo-dtv-narin">{{ i18n.t('dtvSample') }}</a>
    <label class="field">{{ i18n.t('dtvStatus') }}
      <select [(ngModel)]="status" (ngModelChange)="load()">
        <option value="">{{ i18n.t('dtvAll') }}</option>
        @for (item of statuses; track item) { <option [value]="item">{{ i18n.status(item) }}</option> }
      </select>
    </label>
    @for (row of rows(); track row.id) {
      <a class="person" [routerLink]="['/app/dtv', row.id]">
        <span>{{ row.name }} <small>{{ row.referenceNumber }} · {{ i18n.status(row.status) }} · {{ row.source }}</small></span>
        <span>{{ i18n.baht(row.price) }}</span>
      </a>
    }
    @if (!rows().length) { <p class="empty">{{ i18n.t('empty') }}</p> }
  `,
})
export class DtvListPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly rows = signal<Row[]>([]);
  readonly statuses = ['PaymentPending', 'Paid', 'DocumentsInProgress', 'LetterIssued', 'ExtraDocumentsRequested', 'AppliedAtEmbassy', 'Approved', 'Refused', 'Arrived', 'Cancelled'];
  status = '';
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.rows.set(await this.api.get<Row[]>(`/api/dtv/applications?status=${encodeURIComponent(this.status)}`));
  }
}

@Component({
  selector: 'app-dtv-detail',
  imports: [FormsModule, RouterLink],
  template: `
    @if (row(); as item) {
      <p class="kicker"><a routerLink="/app/dtv">{{ i18n.t('dtvApplications') }}</a></p>
      <h1>{{ item.firstName }} {{ item.lastName }}</h1>
      <div class="banner">{{ i18n.t('dtvDisclaimer') }}</div>
      <p>{{ item.referenceNumber }} · {{ i18n.status(item.status) }}</p>
      <p>{{ i18n.lang() === 'th' ? item.programNameTh : item.programName }} · {{ i18n.baht(item.amountPaid) }} / {{ i18n.baht(item.price) }}</p>
      <p>{{ item.email }} · {{ item.phone }} · {{ item.nationality }} · {{ item.passportNumber }}</p>
      <p>{{ embassyName(item.embassyCode) }} · {{ item.programStart }} – {{ item.programEnd }}</p>
      <p class="section-title">{{ i18n.t('dtvNote') }}</p>
      @for (event of item.timeline; track event.atUtc + event.toStatus) {
        <p>{{ i18n.status(event.toStatus) }} · {{ event.actor }} @if (event.note) { · {{ event.note }} }</p>
      }
      <label class="field">{{ i18n.t('dtvStatus') }}
        <select [(ngModel)]="next">
          <option value="">{{ i18n.lang() === 'th' ? 'เลือกสถานะใหม่' : 'Choose a new status' }}</option>
          @for (status of statuses; track status) { <option [value]="status">{{ i18n.status(status) }}</option> }
        </select>
      </label>
      <label class="field">{{ i18n.t('dtvNote') }} <input [(ngModel)]="note" /></label>
      <button class="btn ink" type="button" (click)="change()">{{ i18n.t('dtvChange') }}</button>
      <button class="btn" type="button" (click)="issue()">{{ i18n.t('dtvIssue') }}</button>
      <button class="btn ghost" type="button" (click)="extra()">{{ i18n.t('dtvExtra') }}</button>
      <button class="btn ghost" type="button" (click)="wipe()">{{ i18n.t('dtvDeletePassport') }}</button>
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      @if (error()) { <div class="banner">{{ error() }}</div> }
      <p class="section-title">{{ i18n.t('dtvUnverified') }}</p>
      @for (check of item.checklist; track check.id || check.titleEn) {
        <p>{{ i18n.lang() === 'th' ? check.titleTh : check.titleEn }}
          @if (!check.verified) { · {{ i18n.t('dtvUnverified') }} }
        </p>
      }
      @for (doc of item.documents; track doc.id) {
        <p>{{ doc.fileName }} · v{{ doc.version }}</p>
      }
    } @else { <p class="empty">{{ i18n.t('loading') }}</p> }
  `,
})
export class DtvDetailPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly row = signal<Detail | null>(null);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly statuses = ['PaymentPending', 'Paid', 'DocumentsInProgress', 'LetterIssued', 'ExtraDocumentsRequested', 'Cancelled'];
  next = '';
  note = '';

  embassyName(code: string): string {
    const names: Record<string, string> = { generic: 'No specific embassy', london: 'London', 'los-angeles': 'Los Angeles', singapore: 'Singapore', paris: 'Paris' };
    return this.i18n.lang() === 'th'
      ? ({ generic: 'ไม่ระบุสถานทูต', london: 'ลอนดอน', 'los-angeles': 'ลอสแอนเจลิส', singapore: 'สิงคโปร์', paris: 'ปารีส' }[code] ?? code)
      : (names[code] ?? code);
  }

  constructor() { void this.load(); }

  async change(): Promise<void> {
    await this.send(`/status`, { status: this.next, note: this.note });
  }
  async issue(): Promise<void> {
    await this.send(`/issue`, {});
  }
  async extra(): Promise<void> {
    await this.send(`/status`, { status: 'ExtraDocumentsRequested', note: this.note || 'Extra documents' });
  }
  async wipe(): Promise<void> {
    const id = this.row()?.id;
    if (!id) return;
    await this.api.delete(`/api/dtv/applications/${id}/passport`);
    this.saved.set(true);
    await this.load();
  }

  private async send(path: string, body: unknown): Promise<void> {
    const id = this.row()?.id;
    if (!id) return;
    this.error.set('');
    try {
      this.row.set(await this.api.post<Detail>(`/api/dtv/applications/${id}${path}`, body));
      this.saved.set(true);
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    const row = await this.api.get<Detail>(`/api/dtv/applications/${id}`);
    this.row.set(row);
    this.next = '';
  }
}

@Component({
  selector: 'app-dtv-settings',
  imports: [FormsModule],
  template: `
    <h2>DTV</h2>
    <p class="muted">{{ i18n.t('dtvStudentsEnglish') }}</p>
    <div class="banner">{{ i18n.t('dtvDisclaimer') }}</div>
    <p>{{ i18n.t('dtvUnverified') }}</p>
    @if (form(); as row) {
      <label class="checkline"><input type="checkbox" [(ngModel)]="row.satCertified" /> {{ i18n.t('dtvSat') }}</label>
      <label class="field">{{ i18n.t('dtvSatNo') }} <input [(ngModel)]="row.satCertificateNumber" /></label>
      <label class="checkline"><input type="checkbox" [(ngModel)]="row.offerDtvPrograms" /> {{ i18n.t('dtvOffer') }}</label>
      <label class="field">{{ i18n.t('dtvLegal') }} <input [(ngModel)]="row.legalName" /></label>
      <label class="field">{{ i18n.t('dtvSignatory') }} <input [(ngModel)]="row.signatoryName" /></label>
      <label class="field">{{ i18n.t('dtvTurnaround') }} <textarea [(ngModel)]="row.dtvTurnaroundEn"></textarea></label>
      <label class="field">{{ i18n.t('dtvTurnaroundTh') }} <textarea [(ngModel)]="row.dtvTurnaroundTh"></textarea></label>
      <label class="field">{{ i18n.t('dtvRefund') }} <textarea [(ngModel)]="row.dtvRefundEn"></textarea></label>
      <label class="field">{{ i18n.t('dtvRefundTh') }} <textarea [(ngModel)]="row.dtvRefundTh"></textarea></label>
      <label class="field">{{ i18n.t('dtvKeep') }} <input type="number" [(ngModel)]="row.passportRetentionDays" /></label>
      @if (error()) { <div class="banner">{{ error() }}</div> }
      @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      <button class="btn" type="button" (click)="save(row)">{{ i18n.t('save') }}</button>
    }
  `,
})
export class DtvSettingsPanel {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly form = signal<Settings | null>(null);
  readonly saved = signal(false);
  readonly error = signal('');
  constructor() { void this.api.get<Settings>('/api/dtv/settings').then((row) => this.form.set(row)).catch((err) => this.error.set(this.i18n.error(err))); }
  async save(row: Settings): Promise<void> {
    this.error.set('');
    try {
      this.form.set(await this.api.put<Settings>('/api/dtv/settings', row));
      this.saved.set(true);
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }
}

export type { Summary, Settings };
