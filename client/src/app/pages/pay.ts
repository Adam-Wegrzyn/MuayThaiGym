import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { Qr } from '../ui/qr';

interface Payment {
  id: string; studentName: string; description: string; amount: number; status: string;
  promptPayPayload: string | null; parentDue: number; parentPaid: number; hasSlip: boolean;
}

@Component({
  selector: 'app-pay',
  imports: [FormsModule, Qr],
  template: `
    @if (payment(); as row) {
      <p class="kicker">{{ row.studentName }}</p>
      <h1>{{ i18n.baht(row.amount) }}</h1>
      <p>{{ row.description }}</p>
      <p class="muted">{{ i18n.t('paid') }} {{ i18n.baht(row.parentPaid) }} / {{ i18n.baht(row.parentDue) }}</p>
      @if (row.status === 'Pending' && row.promptPayPayload) {
        <div class="qr"><app-qr [payload]="row.promptPayPayload" /></div>
        <p class="muted">{{ row.promptPayPayload.startsWith('DEMO-REF') ? i18n.t('demoRef') : i18n.t('scan') }}</p>
        @if (row.promptPayPayload.startsWith('DEMO-REF')) { <p>{{ row.promptPayPayload }}</p> }
      }
      @if (done()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
      @if (row.status === 'Pending') {
        <label class="field">{{ i18n.t('amount') }} <input type="number" [(ngModel)]="amount" /></label>
        <button class="btn ok" type="button" (click)="mark('Cash')">{{ i18n.t('cash') }}</button>
        <button class="btn" type="button" (click)="mark('PromptPay')">{{ i18n.t('promptpay') }}</button>
        <label class="btn ghost">{{ i18n.t('slip') }}
          <input type="file" accept="image/*" capture="environment" hidden (change)="slip($event)" />
        </label>
      } @else {
        <div class="banner ok">{{ i18n.t('paid') }}</div>
      }
    } @else { <p class="empty">{{ i18n.t('loading') }}</p> }
  `,
})
export class PayPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly payment = signal<Payment | null>(null);
  readonly done = signal(false);
  amount = 0;

  constructor() { void this.load(); }

  async mark(method: string): Promise<void> {
    const row = this.payment();
    if (!row) return;
    const updated = await this.api.post<Payment>(`/api/payments/${row.id}/mark-paid`, { method, amount: Number(this.amount) });
    this.payment.set(updated);
    this.done.set(true);
    if (updated.status === 'Pending') this.amount = updated.amount;
  }

  async slip(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    const row = this.payment();
    if (!file || !row) return;
    this.payment.set(await this.api.upload<Payment>(`/api/payments/${row.id}/slip`, file));
    this.done.set(true);
  }

  private async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    const row = await this.api.get<Payment>(`/api/payments/${id}`);
    this.payment.set(row);
    this.amount = row.amount;
  }
}
