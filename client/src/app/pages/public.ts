import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { beginDemo } from '../core/desk';
import { I18n } from '../core/i18n';
import { PageImage, PageSection, PublicPage as GymPage } from '../core/page-desk';
import { Qr } from '../ui/qr';

interface ClassRow { id: string; name: string; nameTh: string; date: string; startTime: string; endTime: string; spotsLeft: number; trainerName: string; status: string; started?: boolean; }
interface Pack { id: string; name: string; nameTh: string; description: string; descriptionTh: string; publicPrice: number; includesAccommodation: boolean; durationDays: number | null; sessionCount: number | null; kind?: string; dtvEligible?: boolean; sessionsPerWeek?: number | null; }
interface Room { id: string; name: string; nameTh: string; type: string; pricePerNight: number; pricePerWeek: number; pricePerMonth: number; free: boolean | null; capacity?: number; bedsLeft?: number | null; photo?: string; }
interface Slot { id: string; trainerName: string; date: string; startTime: string; endTime: string; }
interface Home { gym: { name: string; address: string; mapsUrl?: string; phone: string; lineId: string }; upcoming: ClassRow[]; packages: Pack[]; rooms: Room[]; slots: Slot[]; closedDays?: string[]; }
interface Checkout { passToken: string; amountDue: number; promptPayPayload: string | null; }

@Component({
  selector: 'app-public',
  imports: [FormsModule, RouterLink, Qr],
  template: `
    <div class="phone promo"><div class="page">
      <header class="site-bar">
        <div class="bar-row">
          <div class="brand">{{ page()?.name || 'Kontong Muay Thai' }}</div>
          <div class="top-actions">
            @if (!isDemo) {
              <a class="lang" routerLink="/login">{{ i18n.t('staff') }}</a>
            }
            <button class="lang" type="button" (click)="i18n.toggle()">{{ i18n.lang() === 'th' ? 'EN' : 'TH' }}</button>
            <button class="burger" type="button" [attr.aria-expanded]="menu()" aria-label="Menu" (click)="menu.set(!menu())">
              <span></span><span></span><span></span>
            </button>
          </div>
        </div>
        @if (menu()) {
          <nav class="site-menu">
            @for (item of links(); track item.id) {
              <button type="button" (click)="jump(item.id)">{{ item.label }}</button>
            }
          </nav>
        }
      </header>
      @if (error() && !page()) {
        <div class="banner">{{ error() }}</div>
        <button class="btn" type="button" (click)="load()">{{ i18n.t('tryAgain') }}</button>
      }
      @if (!page() && !error()) { <p class="empty">{{ i18n.t('loading') }}</p> }
      @if (isDemo && api.desk() && !hasHero()) {
        <section class="demo-switch">
          <p class="kicker">Demo</p>
          <div class="demo-roles">
            <button class="chip" type="button" (click)="demo('owner')">{{ i18n.t('tryOwner') }}</button>
            <button class="chip" type="button" (click)="demo('trainer')">{{ i18n.t('tryTrainer') }}</button>
            <button class="chip" type="button" (click)="demo('student')">{{ i18n.t('tryStudent') }}</button>
          </div>
        </section>
      }
      @for (section of page()?.sections ?? []; track section.id) {
        @switch (section.templateType) {
          @case ('hero') {
            <section class="hero-block" id="top">
              @if (heroShot(section); as shot) {
                <img [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" />
              }
              <div class="hero-copy">
                <h1>{{ text(section, 'title') }}</h1>
                <p>{{ text(section, 'body') }}</p>
                <div class="pills">
                  @for (chip of chips(section); track chip) { <span class="pill">{{ chip }}</span> }
                </div>
                <div class="row-btns">
                  <button class="btn" type="button" (click)="go('schedule')">{{ i18n.t('bookTraining') }}</button>
                  <button class="btn gold" type="button" (click)="go('rooms')">{{ i18n.t('trainStay') }}</button>
                </div>
                @if (refund()) { <p class="muted">{{ refund() }}</p> }
              </div>
            </section>
            @if (isDemo && api.desk()) {
              <section class="demo-switch">
                <p class="kicker">Demo</p>
                <div class="demo-roles">
                  <button class="chip" type="button" (click)="demo('owner')">{{ i18n.t('tryOwner') }}</button>
                  <button class="chip" type="button" (click)="demo('trainer')">{{ i18n.t('tryTrainer') }}</button>
                  <button class="chip" type="button" (click)="demo('student')">{{ i18n.t('tryStudent') }}</button>
                </div>
              </section>
            }
          }
          @case ('split') {
            <section class="split" [class.flip]="side(section) === 'left'" id="about">
              @if (photos(section)[0]; as shot) { <img [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" /> }
              <div>
                <h2>{{ text(section, 'title') }}</h2>
                <p>{{ text(section, 'body') }}</p>
              </div>
            </section>
          }
          @case ('gallery') {
            <section id="gallery">
              <h2>{{ text(section, 'title') }}</h2>
              <div class="gallery">
                @for (shot of photos(section); track shot.id) {
                  <button type="button" (click)="light.set(shot)"><img [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" /></button>
                }
              </div>
            </section>
          }
          @case ('trainers') {
            <section id="trainers">
              <h2>{{ text(section, 'title') }}</h2>
              @for (person of trainers(section); track person.name) {
                <article class="card">
                  @if (person.photo) { <img class="avatar" [src]="person.photo.url" [alt]="person.photo.altText" [style.object-position]="focus(person.photo)" /> }
                  <h2>{{ person.name }}</h2>
                  <p>{{ person.line }}</p>
                </article>
              }
            </section>
          }
          @case ('packages') {
            <section id="packages">
              <h2>{{ text(section, 'title') }}</h2>
              @for (pack of trainingPacks(); track pack.id; let i = $index) {
                <article class="card">
                  @if (photos(section)[i]; as shot) { <img class="card-photo" [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" /> }
                  <h2>{{ i18n.lang() === 'th' ? pack.nameTh : pack.name }}</h2>
                  <div class="money">{{ i18n.baht(pack.publicPrice) }}</div>
                  <p>{{ i18n.lang() === 'th' ? pack.descriptionTh : pack.description }}</p>
                  @if (pack.kind === 'DropIn') {
                    <p class="muted">{{ i18n.t('dropInHint') }}</p>
                    <button class="btn" type="button" (click)="beginDropIn()">{{ i18n.t('bookClass') }}</button>
                  } @else {
                    <button class="btn" type="button" (click)="beginPack(pack)">{{ i18n.t('book') }}</button>
                  }
                </article>
              }
              @if (refund()) { <p class="muted">{{ refund() }}</p> }
            </section>
          }
          @case ('rooms') {
            <section id="rooms">
              <h2>{{ text(section, 'title') }}</h2>
              <p>{{ text(section, 'body') }}</p>
              @for (room of home()?.rooms ?? []; track room.id; let i = $index) {
                <article class="card room">
                  @if (room.photo) {
                    <img class="card-photo" [src]="room.photo" [alt]="room.name" />
                  } @else if (roomShot(section, room, i); as shot) {
                    <img class="card-photo" [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" />
                  }
                  <h2>{{ i18n.lang() === 'th' && room.nameTh ? room.nameTh : room.name }}</h2>
                  <p>{{ i18n.baht(room.pricePerNight) }} {{ i18n.t('perNight') }}@if (room.pricePerMonth) { · {{ i18n.baht(room.pricePerMonth) }} {{ i18n.t('perMonth') }}}</p>
                  <p>{{ roomLabel(room) }}</p>
                  <button class="btn gold" type="button" (click)="beginRoom(room)">{{ i18n.t('trainStay') }}</button>
                </article>
              }
              @if (refund()) { <p class="muted">{{ refund() }}</p> }
            </section>
          }
          @case ('schedule') {
            <section id="schedule">
              <h2>{{ text(section, 'title') }}</h2>
              <div class="days">
                @for (day of days(); track day) {
                  <button class="chip" type="button" [class.on]="day === selected()" (click)="selected.set(day)">{{ i18n.weekday(day) }} {{ i18n.dmy(day).slice(0, 5) }}</button>
                }
              </div>
              @if (closedOn(selected())) { <div class="banner">{{ i18n.t('gymClosedDay') }}</div> }
              @for (row of classesOn(); track row.id) {
                <button class="slot" type="button" [disabled]="!canBook(row)" (click)="beginClass(row)">
                  <b>{{ row.startTime }}</b>
                  <span>{{ i18n.lang() === 'th' ? row.nameTh : row.name }}<small>{{ i18n.dmy(row.date) }}@if (row.trainerName) { · {{ row.trainerName }} }</small><small class="free">{{ freeText(row) }}</small></span>
                  <em>{{ classAction(row) }}</em>
                </button>
              }
              @if (!closedOn(selected()) && !classesOn().length && !slotsOn().length) { <p class="empty">{{ i18n.t('noClassDay') }}</p> }
              @if (!closedOn(selected()) && classesOn().length && !classesOn().some((row) => canBook(row))) { <p class="empty">{{ i18n.t('noFreePlaces') }}</p> }
              @for (slot of slotsOn(); track slot.id) {
                <button class="slot private" type="button" (click)="beginPrivate(slot)">
                  <b>{{ slot.startTime }}</b>
                  <span>{{ i18n.t('privates') }}<small>{{ i18n.dmy(slot.date) }} · {{ slot.trainerName }}</small></span>
                  <em>{{ i18n.t('request') }}</em>
                </button>
              }
            </section>
          }
          @case ('dtv') {
            <section class="card" id="dtv">
              <p class="kicker">DTV</p>
              @if (photos(section)[0]; as shot) { <img class="card-photo" [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" /> }
              <h2>{{ text(section, 'title') }}</h2>
              <p>{{ text(section, 'body') }}</p>
              <ul class="points">
                @for (point of dtvPoints(); track point) { <li>{{ point }}</li> }
              </ul>
              @for (offer of dtvOffers(); track offer.price) {
                <article class="card">
                  @if (offer.badge) { <p class="pill ok">{{ offer.badge }}</p> }
                  <h2>{{ offer.name }}</h2>
                  <div class="money">{{ i18n.baht(offer.price) }}</div>
                  <p>{{ offer.per }}</p>
                </article>
              }
              @if (!dtvOffers().length) { <p class="empty">{{ i18n.lang() === 'th' ? 'เจ้าของยังไม่ได้เปิดแพ็กเกจ DTV' : 'No DTV package is listed yet.' }}</p> }
              <p class="muted">{{ i18n.lang() === 'th' ? 'ที่พักและอาหารไม่รวม' : 'Accommodation and meals are not included.' }}</p>
              <p class="muted">{{ i18n.t('dtvUnverified') }}</p>
              <a class="btn ink" [routerLink]="['/g', slug, 'dtv']" [queryParams]="srcQuery()">{{ i18n.t('dtvPapers') }}</a>
            </section>
          }
          @case ('faq') {
            <section id="faq">
              <h2>{{ text(section, 'title') }}</h2>
              @for (item of faqs(section); track item.q) {
                <article class="card"><h2>{{ item.q }}</h2><p>{{ item.a }}</p></article>
              }
            </section>
          }
          @case ('banner') {
            <section class="hero-block banner-shot">
              @if (photos(section)[0]; as shot) { <img [src]="shot.url" [alt]="shot.altText" [style.object-position]="focus(shot)" /> }
              <div class="hero-copy">
                <h2>{{ text(section, 'title') }}</h2>
                <button class="btn" type="button" (click)="go(action(section))">{{ i18n.t('bookTraining') }}</button>
              </div>
            </section>
          }
          @case ('contact') {
            <section id="contact">
              <h2>{{ text(section, 'title') }}</h2>
              <p>{{ hours(section) }}</p>
              <p>{{ home()?.gym?.address }}</p>
              @if (home()?.gym?.phone) { <p><a class="linkish" [href]="'tel:' + home()!.gym.phone">{{ home()!.gym.phone }}</a></p> }
              <p>LINE {{ home()?.gym?.lineId }}</p>
              @if (whatsapp(section); as wa) { <p><a class="linkish" [href]="'https://wa.me/' + wa.replace(/[^0-9]/g, '')">WhatsApp</a></p> }
              <p><a class="linkish" [href]="home()?.gym?.mapsUrl || ('https://www.openstreetmap.org/search?query=' + encode(home()?.gym?.address || ''))" target="_blank" rel="noopener">{{ i18n.lang() === 'th' ? 'เปิดหมุดแผนที่' : 'Open the map pin' }}</a></p>
            </section>
          }
        }
      }
      @if (page()?.reviews?.length) {
        <section>
          <h2>{{ i18n.lang() === 'th' ? 'เสียงจากคนฝึก' : 'From people who trained' }}</h2>
          @for (quote of page()!.reviews; track quote.id) {
            <article class="card"><p>“{{ i18n.lang() === 'th' && quote.quoteTh ? quote.quoteTh : quote.quote }}”</p><p>{{ quote.author }}</p></article>
          }
        </section>
      }
      @if (page()) {
        <p class="muted">Gym photos from the Kontong Google Maps listing. Room photos from Wikimedia Commons.</p>
        <article class="card">
          <h2>{{ i18n.t('openBooking') }}</h2>
          <p class="muted">{{ i18n.t('openBookingHint') }}</p>
          <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="lookupPhone" inputmode="tel" /></label>
          @if (lookupError()) { <div class="banner">{{ lookupError() }}</div> }
          <button class="btn" type="button" [disabled]="lookupBusy()" (click)="openBooking()">{{ i18n.t('openBooking') }}</button>
        </article>
        <p><a class="linkish" routerLink="/login">{{ i18n.t('staffLogin') }}</a>
          @if (savedPass()) { · <a class="linkish" [routerLink]="['/g', slug, 'pass', savedPass()]">{{ i18n.t('seePass') }}</a> }
        </p>
      }
    </div>
    @if (showBookbar() && !sheet() && !light()) {
      <div class="bookbar">
        <button type="button" (click)="go('schedule')">{{ i18n.t('bookTraining') }}</button>
        <button type="button" (click)="go('rooms')">{{ i18n.t('trainStay') }}</button>
      </div>
    }
    </div>

    @if (light(); as shot) {
      <div class="sheet-back lightbox" (click)="light.set(null)">
        <button class="text-btn lightbox-close" type="button" (click)="light.set(null)">{{ i18n.t('close') }}</button>
        <img class="full" [src]="shot.url" [alt]="shot.altText" (click)="$event.stopPropagation()" />
      </div>
    }
    @if (sheet()) {
      <div class="sheet-back" (click)="close()">
        <div class="sheet" (click)="$event.stopPropagation()">
          <div class="handle"></div>
          <button class="text-btn sheet-close" type="button" (click)="close()">{{ i18n.t('close') }}</button>
          @if (done(); as result) {
            <h2>{{ i18n.t('booked') }}</h2>
            @if (bookedWhen()) { <p>{{ bookedWhen() }}</p> }
            @if (result.amountDue > 0) {
              <p>{{ i18n.t('unpaid') }}</p>
              <div class="money">{{ i18n.baht(result.amountDue) }}</div>
              @if (result.promptPayPayload) { <div class="qr"><app-qr [payload]="result.promptPayPayload" /></div> }
              <p class="muted">{{ i18n.t('scan') }}</p>
            }
            @if (refund()) { <p class="muted">{{ refund() }}</p> }
            <p>{{ i18n.t('keepPass') }}</p>
            <a class="btn" [routerLink]="['/g', slug, 'pass', result.passToken]">{{ i18n.t('seePass') }}</a>
            <button class="btn ghost" type="button" (click)="close()">{{ i18n.t('close') }}</button>
          } @else {
            <h2>{{ sheetTitle() }}</h2>
            @if (classDate) {
              <label class="field">{{ i18n.t('classDate') }} <input type="date" [ngModel]="classDate" (ngModelChange)="pickClassDate($event)" [min]="firstDay()" [max]="lastDay()" /></label>
              <p>{{ i18n.dmy(classDate) }}</p>
              @if (classChoices().length) {
                <label class="field">{{ i18n.t('classes') }}
                  <select [ngModel]="classId || slotId" (ngModelChange)="pickClass($event)">
                    @for (choice of classChoices(); track choice.id) {
                      <option [value]="choice.id">{{ choice.label }}</option>
                    }
                  </select>
                </label>
              }
              @if (whenLabel()) { <p>{{ whenLabel() }}</p> }
              @if (selectedClass(); as row) { <p class="muted">{{ freeText(row) }}</p> }
            }
            <label class="field">{{ i18n.t('yourName') }} <input [(ngModel)]="name" /></label>
            <label class="field">{{ i18n.t('phone') }} <input [(ngModel)]="phone" inputmode="tel" /></label>
            <label class="field">{{ i18n.t('line') }} <input [(ngModel)]="line" /></label>
            @if (room()) {
              <label class="field">{{ i18n.t('checkInDate') }} <input type="date" [(ngModel)]="checkIn" /></label>
              <label class="field">{{ i18n.t('checkOutDate') }} <input type="date" [(ngModel)]="checkOut" /></label>
              <p>{{ i18n.t('stayTotal') }} {{ i18n.baht(stayTotal()) }}</p>
            }
            @if (pack()?.includesAccommodation) {
              <label class="field">{{ i18n.t('room') }}
                <select [(ngModel)]="roomId">
                  @for (item of freeRooms(); track item.id) { <option [value]="item.id">{{ item.name }}</option> }
                </select>
              </label>
              <label class="field">{{ i18n.t('checkInDate') }} <input type="date" [(ngModel)]="checkIn" /></label>
              <label class="field">{{ i18n.t('checkOutDate') }} <input type="date" [(ngModel)]="checkOut" /></label>
            }
            @if (error()) { <div class="banner">{{ error() }}</div> }
            @if (refund()) { <p class="muted">{{ refund() }}</p> }
            <button class="btn" type="button" [disabled]="busy()" (click)="submit()">{{ i18n.t('confirm') }}</button>
          }
        </div>
      </div>
    }
  `,
})
export class PublicPage implements OnDestroy {
  readonly isDemo = environment.demo;
  readonly i18n = inject(I18n);
  readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  slug = '';
  readonly page = signal<GymPage | null>(null);
  readonly home = signal<Home | null>(null);
  readonly selected = signal('');
  readonly error = signal<string | null>(null);
  readonly sheet = signal(false);
  readonly done = signal<Checkout | null>(null);
  readonly busy = signal(false);
  readonly savedPass = signal(localStorage.getItem('camp-pass') || sessionStorage.getItem('camp-pass'));
  readonly lookupError = signal<string | null>(null);
  readonly lookupBusy = signal(false);
  lookupPhone = '';
  readonly bookedWhen = signal('');
  readonly light = signal<PageImage | null>(null);
  readonly menu = signal(false);
  readonly showBookbar = signal(false);
  readonly heroIndex = signal(0);
  readonly pack = signal<Pack | null>(null);
  readonly room = signal<Room | null>(null);
  name = '';
  phone = '';
  line = '';
  code = '';
  roomId = '';
  checkIn = '';
  checkOut = '';
  period = 'Night';
  classId = '';
  slotId = '';
  classDate = '';
  private timer = 0;

  constructor() {
    document.title = 'Kontong Muay Thai';
    this.i18n.bind('student');
    this.slug = this.route.snapshot.paramMap.get('slug') ?? '';
    const src = this.route.snapshot.queryParamMap.get('src');
    if (src) sessionStorage.setItem('camp-src', src);
    void this.load();
    this.timer = window.setInterval(() => this.heroIndex.update((n) => n + 1), 5000);
    window.addEventListener('scroll', this.onScroll, { passive: true });
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    window.removeEventListener('scroll', this.onScroll);
  }

  private readonly onScroll = (): void => {
    if (!this.page()) { this.showBookbar.set(false); return; }
    const hero = document.getElementById('top');
    this.showBookbar.set(!hero || hero.getBoundingClientRect().bottom < 88);
  };

  hasHero(): boolean {
    return (this.page()?.sections ?? []).some((section) => section.templateType === 'hero');
  }

  photos(section: PageSection): PageImage[] { return section.images.filter((image) => image.url); }
  roomShot(section: PageSection, room: Room, index: number): PageImage | null {
    const shots = this.photos(section);
    const label = `${room.name} ${room.nameTh ?? ''}`.toLowerCase();
    const file = room.type === 'Dorm' || label.includes('dorm') ? 'room-dorm'
      : label.includes('fan') || room.type === 'Shared' ? 'room-fan'
      : label.includes('bungalow') ? 'room-bungalow'
      : label.includes('private') || label.includes('fan') ? 'room-private'
      : '';
    return shots.find((shot) => file && shot.url.includes(file)) ?? shots[index] ?? shots[0] ?? null;
  }
  heroShot(section: PageSection): PageImage | null {
    const list = this.photos(section);
    return list.length ? list[this.heroIndex() % list.length] : null;
  }
  focus(image: PageImage): string { return `${image.focusX}% ${image.focusY}%`; }
  text(section: PageSection, field: 'title' | 'body'): string {
    return this.i18n.lang() === 'th' ? (section[field === 'title' ? 'titleTh' : 'bodyTh'] || section[field]) : section[field];
  }
  refund(): string {
    const page = this.page();
    if (!page) return '';
    return this.i18n.lang() === 'th' ? (page.refundTh || page.refundEn) : page.refundEn;
  }
  chips(section: PageSection): string[] {
    const json = this.json(section);
    const list = this.i18n.lang() === 'th' ? json['chipsTh'] : json['chips'];
    return Array.isArray(list) ? list.map(String).slice(0, 4) : [];
  }
  side(section: PageSection): string { return String(this.json(section)['side'] ?? 'right'); }
  faqs(section: PageSection): { q: string; a: string }[] {
    const items = this.json(section)['items'];
    if (!Array.isArray(items)) return [];
    return items.map((item) => {
      const row = item as { q?: string; a?: string; qTh?: string; aTh?: string };
      return this.i18n.lang() === 'th'
        ? { q: row.qTh || row.q || '', a: row.aTh || row.a || '' }
        : { q: row.q || '', a: row.a || '' };
    });
  }
  trainers(section: PageSection): { name: string; line: string; photo: PageImage | null }[] {
    const people = this.json(section)['people'];
    const list = Array.isArray(people) ? people as { name?: string; line?: string; lineTh?: string }[] : [];
    return list.map((person, index) => ({
      name: person.name || '',
      line: this.i18n.lang() === 'th' ? (person.lineTh || person.line || '') : (person.line || ''),
      photo: this.photos(section)[index] ?? null,
    }));
  }
  hours(section: PageSection): string {
    const json = this.json(section);
    return this.i18n.lang() === 'th' ? String(json['hoursTh'] || json['hours'] || '') : String(json['hours'] || '');
  }
  whatsapp(section: PageSection): string { return String(this.json(section)['whatsapp'] || ''); }
  action(section: PageSection): string { return String(this.json(section)['action'] || 'schedule'); }
  encode(value: string): string { return encodeURIComponent(value); }
  srcQuery(): Record<string, string> {
    const src = sessionStorage.getItem('camp-src');
    return src ? { src } : {};
  }
  days(): string[] {
    const set = new Set<string>();
    for (const row of this.home()?.upcoming ?? []) set.add(row.date);
    for (const row of this.home()?.slots ?? []) set.add(row.date);
    for (const day of this.home()?.closedDays ?? []) set.add(day);
    return [...set].sort();
  }
  classesOn(): ClassRow[] { return (this.home()?.upcoming ?? []).filter((row) => row.date === this.selected() && row.status === 'Scheduled'); }
  closedOn(day: string): boolean { return (this.home()?.closedDays ?? []).includes(day); }
  canBook(row: ClassRow): boolean { return !row.started && row.spotsLeft > 0; }
  freeText(row: ClassRow): string {
    if (row.started) return this.i18n.t('bookingClosed');
    if (row.spotsLeft <= 0) return this.i18n.t('noFreePlaces');
    return `${row.spotsLeft} ${this.i18n.t('placesFree')}`;
  }
  classAction(row: ClassRow): string {
    if (row.started) return this.i18n.t('bookingClosed');
    if (row.spotsLeft <= 0) return this.i18n.t('full');
    return this.i18n.t('book');
  }
  selectedClass(): ClassRow | undefined { return (this.home()?.upcoming ?? []).find((row) => row.id === this.classId); }
  slotsOn(): Slot[] { return (this.home()?.slots ?? []).filter((row) => row.date === this.selected()); }
  freeRooms(): Room[] { return (this.home()?.rooms ?? []).filter((room) => room.free !== false); }
  stayTotal(): number {
    const room = this.room();
    if (!room || !this.checkIn || !this.checkOut || this.checkOut <= this.checkIn) return 0;
    const nights = Math.round((Date.parse(this.checkOut) - Date.parse(this.checkIn)) / 86400000);
    if (room.pricePerMonth > 0 && nights >= 30) return room.pricePerMonth * Math.floor(nights / 30) + room.pricePerNight * (nights % 30);
    return room.pricePerNight * nights;
  }
  roomLabel(room: Room): string {
    if (room.free === false) return this.i18n.t('occupied');
    if ((room.capacity ?? 1) > 1 && room.bedsLeft != null) return `${room.bedsLeft} ${this.i18n.t('bedsLeft')}`;
    return this.i18n.t('available');
  }
  links(): { id: string; label: string }[] {
    const names: Record<string, { id: string; th: string; en: string }> = {
      packages: { id: 'packages', th: 'แพ็กเกจ', en: 'Training' },
      schedule: { id: 'schedule', th: 'ตาราง', en: 'Schedule' },
      rooms: { id: 'rooms', th: 'ที่พัก', en: 'Stay' },
      trainers: { id: 'trainers', th: 'ครูฝึก', en: 'Coaches' },
      gallery: { id: 'gallery', th: 'รูป', en: 'Photos' },
      dtv: { id: 'dtv', th: 'DTV', en: 'DTV' },
      faq: { id: 'faq', th: 'คำถาม', en: 'Questions' },
      contact: { id: 'contact', th: 'มาค่าย', en: 'Find the gym' },
    };
    const thai = this.i18n.lang() === 'th';
    return (this.page()?.sections ?? [])
      .filter((section) => names[section.templateType])
      .map((section) => {
        const item = names[section.templateType];
        return { id: item.id, label: thai ? item.th : item.en };
      });
  }
  jump(id: string): void {
    this.menu.set(false);
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 40);
  }
  dtvPoints(): string[] {
    return this.i18n.lang() === 'th'
      ? ['มวยไทยและคิกบ็อกซิ่ง', 'มีครูในเซสชัน', 'ใช้อุปกรณ์ในค่ายได้', 'คุณยื่นวีซ่าเอง ค่ายไม่ตัดสิน']
      : ['Muay Thai and kickboxing', 'A coach in the session', 'Gym and equipment included', 'You apply for the visa yourself'];
  }
  trainingPacks(): Pack[] { return (this.home()?.packages ?? []).filter((pack) => !pack.dtvEligible); }
  dtvOffers(): { name: string; price: number; per: string; badge: string }[] {
    const thai = this.i18n.lang() === 'th';
    const rows = (this.home()?.packages ?? []).filter((pack) => pack.dtvEligible);
    const busiest = rows.reduce((max, pack) => Math.max(max, pack.sessionsPerWeek ?? 0), 0);
    return rows.map((pack) => {
      const months = Math.max(1, Math.round((pack.durationDays ?? 30) / 30));
      const monthly = Math.round(pack.publicPrice / months);
      return {
        name: thai && pack.nameTh ? pack.nameTh : pack.name,
        price: pack.publicPrice,
        per: `${this.i18n.baht(monthly)} ${thai ? 'ต่อเดือน' : 'a month'}`,
        badge: rows.length > 1 && (pack.sessionsPerWeek ?? 0) === busiest && busiest > 0 ? (thai ? 'คุ้มสุด' : 'Best value') : '',
      };
    });
  }
  go(target: string): void {
    if (target === 'dtv') { void this.router.navigate(['/g', this.slug, 'dtv']); return; }
    document.getElementById(target === 'stay' ? 'rooms' : target)?.scrollIntoView({ behavior: 'smooth' });
  }
  demo(role: 'owner' | 'trainer' | 'student'): void {
    if (!this.isDemo) return;
    this.auth.set(beginDemo(role));
    void this.router.navigateByUrl(role === 'student' ? '/app/me' : '/app/today');
  }
  beginDropIn(): void {
    const row = (this.home()?.upcoming ?? []).find((item) => item.status === 'Scheduled' && this.canBook(item));
    if (!row) {
      this.jump('schedule');
      return;
    }
    this.beginClass(row);
  }
  beginClass(row: ClassRow): void {
    if (!this.canBook(row)) return;
    this.reset();
    this.classId = row.id;
    this.classDate = row.date;
    this.selected.set(row.date);
    this.sheet.set(true);
  }
  beginPrivate(slot: Slot): void {
    this.reset();
    this.slotId = slot.id;
    this.classDate = slot.date;
    this.selected.set(slot.date);
    this.sheet.set(true);
  }
  firstDay(): string { return this.days()[0] ?? this.classDate; }
  lastDay(): string { const days = this.days(); return days[days.length - 1] ?? this.classDate; }
  classChoices(): { id: string; label: string }[] {
    if (this.slotId) {
      return (this.home()?.slots ?? []).filter((row) => row.date === this.classDate).map((row) => ({
        id: row.id, label: `${row.startTime} · ${row.trainerName}`,
      }));
    }
    return this.classesOnDate(this.classDate).map((row) => ({
      id: row.id,
      label: `${row.startTime} · ${this.i18n.lang() === 'th' ? row.nameTh : row.name} · ${this.freeText(row)}`,
    }));
  }
  classesOnDate(day: string): ClassRow[] {
    return (this.home()?.upcoming ?? []).filter((row) => row.date === day && row.status === 'Scheduled' && this.canBook(row));
  }
  pickClassDate(day: string): void {
    this.classDate = day;
    this.error.set(null);
    if (this.slotId) {
      const slots = (this.home()?.slots ?? []).filter((row) => row.date === day);
      const current = (this.home()?.slots ?? []).find((row) => row.id === this.slotId);
      const match = slots.find((row) => row.startTime === current?.startTime) ?? slots[0];
      if (!match) { this.slotId = ''; this.error.set(this.i18n.t('noClassDay')); return; }
      this.slotId = match.id;
      this.selected.set(day);
      return;
    }
    const current = (this.home()?.upcoming ?? []).find((row) => row.id === this.classId);
    const choices = this.classesOnDate(day);
    const match = choices.find((row) => row.startTime === current?.startTime && row.name === current?.name) ?? choices[0];
    if (!match) { this.classId = ''; this.error.set(this.closedOn(day) ? this.i18n.t('gymClosedDay') : this.i18n.t('noFreePlaces')); return; }
    this.classId = match.id;
    this.selected.set(day);
  }
  pickClass(id: string): void {
    if (this.slotId) this.slotId = id;
    else this.classId = id;
    this.error.set(null);
  }
  whenLabel(): string {
    if (this.classId) {
      const row = (this.home()?.upcoming ?? []).find((item) => item.id === this.classId);
      if (!row) return '';
      return `${this.i18n.dmy(row.date)} · ${row.startTime} · ${this.i18n.lang() === 'th' ? row.nameTh : row.name}`;
    }
    if (this.slotId) {
      const slot = (this.home()?.slots ?? []).find((item) => item.id === this.slotId);
      if (!slot) return '';
      return `${this.i18n.dmy(slot.date)} · ${slot.startTime} · ${slot.trainerName}`;
    }
    return '';
  }
  beginPack(pack: Pack): void {
    this.reset();
    this.pack.set(pack);
    const today = new Date();
    this.checkIn = today.toISOString().slice(0, 10);
    if (pack.durationDays) {
      const end = new Date(today);
      end.setDate(end.getDate() + pack.durationDays);
      this.checkOut = end.toISOString().slice(0, 10);
    }
    this.roomId = this.freeRooms()[0]?.id ?? '';
    this.sheet.set(true);
  }
  beginRoom(room: Room): void {
    this.reset();
    this.room.set(room);
    const today = new Date();
    this.checkIn = today.toISOString().slice(0, 10);
    const end = new Date(today);
    end.setDate(end.getDate() + 1);
    this.checkOut = end.toISOString().slice(0, 10);
    this.sheet.set(true);
  }
  close(): void { this.sheet.set(false); this.done.set(null); }
  async openBooking(): Promise<void> {
    this.lookupBusy.set(true);
    this.lookupError.set(null);
    try {
      const found = await this.api.post<{ passToken: string }>(`/api/public/${this.slug}/passes/lookup`, { phone: this.lookupPhone });
      localStorage.setItem('camp-pass', found.passToken);
      this.savedPass.set(found.passToken);
      await this.router.navigate(['/g', this.slug, 'pass', found.passToken]);
    } catch (err) {
      this.lookupError.set(this.i18n.error(err));
    } finally {
      this.lookupBusy.set(false);
    }
  }
  sheetTitle(): string {
    if (this.room()) return this.i18n.lang() === 'th' && this.room()!.nameTh ? this.room()!.nameTh : this.room()!.name;
    if (this.pack()) return this.i18n.lang() === 'th' ? this.pack()!.nameTh : this.pack()!.name;
    return this.slotId ? this.i18n.t('privates') : this.i18n.t('bookTraining');
  }

  async submit(): Promise<void> {
    if ((this.classId || this.slotId) && !this.whenLabel()) {
      this.error.set(this.i18n.t('noClassDay'));
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const when = this.whenLabel();
    const source = sessionStorage.getItem('camp-src');
    const guest = { displayName: this.name, phone: this.phone, lineId: this.line, source };
    try {
      let result: Checkout;
      if (this.room()) {
        result = await this.api.post(`/api/public/${this.slug}/room-bookings`, {
          ...guest, roomId: this.room()!.id, checkIn: this.checkIn, checkOut: this.checkOut, period: 'Night',
        });
      } else if (this.classId) result = await this.api.post(`/api/public/${this.slug}/class-bookings`, { ...guest, classSessionId: this.classId });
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
      localStorage.setItem('camp-pass', result.passToken);
      this.savedPass.set(result.passToken);
      this.bookedWhen.set(when);
      this.done.set(result);
    } catch (err) {
      this.error.set(this.i18n.error(err));
    } finally {
      this.busy.set(false);
    }
  }

  private json(section: PageSection): Record<string, unknown> {
    try { return JSON.parse(section.settingsJson) as Record<string, unknown>; } catch { return {}; }
  }
  private reset(): void {
    this.classId = '';
    this.slotId = '';
    this.classDate = '';
    this.bookedWhen.set('');
    this.pack.set(null);
    this.room.set(null);
    this.done.set(null);
    this.error.set(null);
  }
  async load(): Promise<void> {
    this.error.set(null);
    try {
      const [page, home] = await Promise.all([
        this.api.get<GymPage>(`/api/public/${this.slug}/page`),
        this.api.get<Home>(`/api/public/${this.slug}`),
      ]);
      this.page.set(page);
      this.home.set(home);
      if (!this.selected()) this.selected.set(this.days()[0] ?? '');
      requestAnimationFrame(() => this.onScroll());
    } catch (err) {
      this.error.set(this.i18n.error(err));
    }
  }
}
