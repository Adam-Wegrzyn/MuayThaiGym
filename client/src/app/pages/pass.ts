import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { Qr } from '../ui/qr';

interface PassItem { id: string; name: string; nameTh: string; sessionsRemaining: number | null; sessionsTotal: number | null; expiresOn: string | null; paymentStatus: string; price: number; amountPaid: number; paymentId: string | null; includesAccommodation: boolean; }
interface Upcoming { bookingId: string; title: string; titleTh?: string | null; date: string; startTime: string; status: string; amountDue: number; paymentId: string | null; checkedIn: boolean; }
interface Stay { id: string; roomName: string; roomNameTh: string | null; checkIn: string; checkOut: string; includedInPackage: boolean; }
interface Pay { id: string; description: string; amount: number; status: string; promptPayPayload: string | null; }
interface Note { id: string; titleTh: string; titleEn: string; bodyTh: string; bodyEn: string; isRead: boolean; }
interface Pass { studentName: string; phone: string; packages: PassItem[]; upcoming: Upcoming[]; rooms: Stay[]; payments: Pay[]; notifications: Note[]; }

@Component({
  selector: 'app-pass',
  imports: [RouterLink, Qr],
  host: { '[class.solo]': 'solo' },
  styles: `
    :host.solo { display: block; width: min(480px, 100%); margin: 0 auto; min-height: 100dvh; background: #12100e; padding: 16px 16px 32px; }
  `,
  template: `
    @if (solo) { <p class="kicker"><a routerLink="/g/muay-thai-gym">{{ i18n.t('camp') }}</a></p> }
    @if (pass(); as card) {
      <p class="kicker">{{ i18n.t('myPass') }}</p>
      <h1>{{ card.studentName }}</h1>
      @for (item of card.packages; track item.id) {
        <article class="card">
          <h2>{{ i18n.named(item.name, item.nameTh) }}</h2>
          @if (item.sessionsRemaining !== null) {
            <div class="money">{{ item.sessionsRemaining }}<span style="font-size:16px"> / {{ item.sessionsTotal }}</span></div>
            <p>{{ i18n.t('sessionsLeft') }}</p>
          }
          <p>@if (item.expiresOn) { {{ i18n.t('until') }} {{ i18n.dmy(item.expiresOn) }} }</p>
          <span class="pill" [class.ok]="item.paymentStatus === 'Paid'" [class.warn]="item.paymentStatus !== 'Paid'">{{ item.paymentStatus === 'Paid' ? i18n.t('paid') : i18n.t('unpaid') }} {{ i18n.baht(item.price) }}</span>
          @if (item.paymentId && item.paymentStatus !== 'Paid') { <p class="muted">{{ i18n.t('unpaid') }} {{ i18n.baht(item.price) }}</p> }
        </article>
      }
      @if (!card.packages.length && !card.rooms.length && !card.upcoming.length) { <p class="empty">{{ i18n.t('empty') }}</p> }
      <p class="section-title">{{ i18n.t('comingUp') }}</p>
      @for (item of card.upcoming; track item.bookingId) {
        <article class="card" [class.private]="item.titleTh === 'ส่วนตัว' || item.title === 'Private' || item.title === 'ส่วนตัว'">
          <div class="time">{{ item.startTime }}</div>
          <h2>{{ i18n.named(item.title, item.titleTh) }}</h2>
          <p>{{ i18n.dmy(item.date) }} · {{ item.checkedIn ? i18n.t('checkedIn') : i18n.status(item.status) }}</p>
        </article>
      }
      <p class="section-title">{{ i18n.t('rooms') }}</p>
      @for (room of card.rooms; track room.id) {
        <article class="card room">
          <h2>{{ i18n.lang() === 'th' && room.roomNameTh ? room.roomNameTh : room.roomName }}</h2>
          <p>{{ i18n.dmy(room.checkIn) }} – {{ i18n.dmy(room.checkOut) }} @if (room.includedInPackage) { · {{ i18n.t('included') }} }</p>
        </article>
      }
      @for (pay of card.payments; track pay.id) {
        @if (pay.status === 'Pending' && pay.promptPayPayload) {
          <article class="card">
            <h2>{{ i18n.baht(pay.amount) }}</h2>
            <p>{{ pay.description }}</p>
            <div class="qr"><app-qr [payload]="pay.promptPayPayload" /></div>
            <p class="muted">{{ pay.promptPayPayload.startsWith('DEMO-REF') ? i18n.t('demoRef') : i18n.t('scan') }}</p>
            @if (pay.promptPayPayload.startsWith('DEMO-REF')) { <p>{{ pay.promptPayPayload }}</p> }
          </article>
        }
      }
      @if (card.notifications.length) {
        <p class="section-title">{{ i18n.t('notifications') }}</p>
        @for (note of card.notifications; track note.id) {
          <article class="card"><h2>{{ i18n.lang() === 'th' ? note.titleTh : note.titleEn }}</h2><p>{{ i18n.lang() === 'th' ? note.bodyTh : note.bodyEn }}</p></article>
        }
      }
    } @else { <p class="empty">{{ error() || i18n.t('loading') }}</p> }
  `,
})
export class PassPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  readonly pass = signal<Pass | null>(null);
  readonly error = signal<string | null>(null);
  readonly solo: boolean;

  constructor() {
    this.solo = !!this.route.snapshot.paramMap.get('token');
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const token = this.route.snapshot.paramMap.get('token');
      const slug = this.route.snapshot.paramMap.get('slug');
      const pass = token && slug
        ? await this.api.get<Pass>(`/api/public/${slug}/passes/${token}`)
        : await this.api.get<Pass>('/api/me/pass');
      this.pass.set(pass);
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }
}
