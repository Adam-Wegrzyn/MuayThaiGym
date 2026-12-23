import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';

interface Week { from: number; to: number; amount: number; }
interface Slice { key: string; amount: number; }
interface PayRow {
  paymentId: string; studentName: string; description: string; descriptionTh: string;
  amount: number; status: string; method: string; bucket: string; tierName: string; date: string;
}
interface MonthReport {
  year: number; month: number; received: number; open: number;
  weeks: Week[]; products: Slice[]; tiers: { tierName: string; amount: number }[]; methods: Slice[]; payments: PayRow[];
}

@Component({
  selector: 'app-month',
  imports: [RouterLink],
  template: `
    <p class="kicker"><a routerLink="/app/today">{{ i18n.t('today') }}</a></p>
    <div class="top">
      <button class="chip" type="button" (click)="shift(-1)" [attr.aria-label]="i18n.t('earlier')">‹</button>
      <h1>{{ title() }}</h1>
      <button class="chip" type="button" (click)="shift(1)" [disabled]="isCurrent()" [attr.aria-label]="i18n.t('later')">›</button>
    </div>
    @if (report(); as row) {
      <article class="card">
        <p class="kicker">{{ i18n.t('received') }}</p>
        <div class="money">{{ i18n.baht(row.received) }}</div>
        <p>{{ i18n.t('stillOpen') }} {{ i18n.baht(row.open) }}</p>
        <button class="btn ghost" type="button" (click)="clearBook()">{{ i18n.t('clearMoney') }}</button>
        @if (cleared()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
        @if (isCurrent() && dtv(); as visa) {
          <p>{{ i18n.t('dtvRevenue') }} {{ i18n.baht(visa.revenue) }}</p>
          <p class="muted">{{ i18n.t('dtvDisclaimer') }}</p>
        }
      </article>

      <p class="section-title">{{ i18n.t('byWeek') }}</p>
      <article class="card">
        @for (week of row.weeks; track week.from) {
          <div class="bar">
            <span>{{ week.from }}–{{ week.to }}</span>
            <span class="bar-track"><span class="bar-fill" [style.width.%]="share(week.amount, row.weeks)"></span></span>
            <span>{{ i18n.baht(week.amount) }}</span>
          </div>
        }
      </article>

      <p class="section-title">{{ i18n.t('byProduct') }}</p>
      <article class="card">
        @for (item of row.products; track item.key) {
          <div class="bar">
            <span>{{ i18n.t('bucket.' + item.key) }}</span>
            <span class="bar-track"><span class="bar-fill" [style.width.%]="share(item.amount, row.products)"></span></span>
            <span>{{ i18n.baht(item.amount) }}</span>
          </div>
        }
      </article>

      <p class="section-title">{{ i18n.t('byTier') }}</p>
      <div class="pills">
        @for (tier of row.tiers; track tier.tierName) {
          <span class="pill">{{ i18n.tier(tier.tierName) }} {{ i18n.baht(tier.amount) }}</span>
        }
        @if (!row.tiers.length) { <p class="empty">{{ i18n.t('empty') }}</p> }
      </div>

      <p class="section-title">{{ i18n.t('byMethod') }}</p>
      <div class="pills">
        @for (item of row.methods; track item.key) {
          <span class="pill">{{ method(item.key) }} {{ i18n.baht(item.amount) }}</span>
        }
      </div>

      <p class="section-title">{{ i18n.t('payments') }}</p>
      @for (item of row.payments; track item.paymentId) {
        <article class="card">
          <a class="person" [routerLink]="['/app/pay', item.paymentId]">
            <span>{{ item.studentName }}
              <small>{{ i18n.named(item.description, item.descriptionTh) }} · {{ i18n.dmy(item.date) }} · {{ i18n.tier(item.tierName) }}</small>
            </span>
            <span>{{ i18n.baht(item.amount) }}
              @if (item.status !== 'Paid') { <small class="due">{{ i18n.t('unpaid') }}</small> }
            </span>
          </a>
          <button class="btn ghost" type="button" (click)="remove(item.paymentId)">{{ i18n.t('removeBooking') }}</button>
        </article>
      }
      @if (!row.payments.length) { <p class="empty">{{ i18n.t('empty') }}</p> }
    } @else if (error()) {
      <div class="banner">{{ error() }}</div>
    } @else {
      <p class="empty">{{ i18n.t('loading') }}</p>
    }
  `,
})
export class MonthPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly report = signal<MonthReport | null>(null);
  readonly dtv = signal<{ revenue: number } | null>(null);
  readonly error = signal('');
  readonly cleared = signal(false);
  year = 0;
  month = 0;

  constructor() {
    const now = this.bangkok();
    this.year = now.year;
    this.month = now.month;
    void this.load();
    void this.api.get<{ revenue: number }>('/api/dtv/summary').then((row) => this.dtv.set(row)).catch(() => undefined);
  }

  title(): string {
    const date = new Date(Date.UTC(this.year, this.month - 1, 1));
    return new Intl.DateTimeFormat(this.i18n.lang() === 'th' ? 'th-TH-u-ca-gregory' : 'en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }

  isCurrent(): boolean {
    const now = this.bangkok();
    return this.year === now.year && this.month === now.month;
  }

  shift(delta: number): void {
    const next = new Date(this.year, this.month - 1 + delta, 1);
    const year = next.getFullYear();
    const month = next.getMonth() + 1;
    const now = this.bangkok();
    if (year > now.year || (year === now.year && month > now.month)) return;
    this.year = year;
    this.month = month;
    void this.load();
  }

  share(amount: number, rows: { amount: number }[]): number {
    const peak = Math.max(...rows.map((row) => row.amount), 0);
    return peak > 0 ? Math.round((amount / peak) * 100) : 0;
  }

  method(key: string): string {
    if (key === 'PromptPay') return this.i18n.t('tookPromptPay');
    if (key === 'Gateway') return this.i18n.t('tookCard');
    return this.i18n.t('tookCash');
  }

  async clearBook(): Promise<void> {
    if (!confirm(this.i18n.t('clearMoneyAsk'))) return;
    this.cleared.set(false);
    try {
      await this.api.post('/api/payments/clear');
      this.cleared.set(true);
      await this.load();
      this.dtv.set(await this.api.get<{ revenue: number }>('/api/dtv/summary').catch(() => null));
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  async remove(paymentId: string): Promise<void> {
    if (!confirm(this.i18n.t('removeBookingAsk'))) return;
    try {
      await this.api.post(`/api/payments/${paymentId}/remove`);
      await this.load();
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private async load(): Promise<void> {
    this.error.set('');
    this.report.set(null);
    try {
      this.report.set(await this.api.get<MonthReport>(`/api/reports/month?year=${this.year}&month=${this.month}`));
      if (this.report()) {
        this.year = this.report()!.year;
        this.month = this.report()!.month;
      }
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }

  private bangkok(): { year: number; month: number } {
    const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date()).split('-').map(Number);
    return { year, month };
  }
}
