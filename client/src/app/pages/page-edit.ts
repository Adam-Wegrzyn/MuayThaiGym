import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { PageImage, PageSection, PublicPage } from '../core/page-desk';

const hints: Record<string, { th: string; en: string }> = {
  hero: { th: 'รูปใหญ่ หัวข้อสั้น ปุ่มจอง', en: 'Large photo, short headline, book buttons' },
  split: { th: 'รูปหนึ่งใบกับข้อความสั้น', en: 'One photo and a short paragraph' },
  gallery: { th: '3 ถึง 12 รูป', en: '3 to 12 photos' },
  trainers: { th: 'รูป ชื่อ และหนึ่งบรรทัด', en: 'Photo, name, and one line' },
  packages: { th: 'ดึงแพ็กเกจจากระบบ', en: 'Packages come from the system' },
  rooms: { th: 'ดึงห้องจากระบบ จองได้เอง', en: 'Rooms come from the system and can be booked' },
  schedule: { th: 'ดึงตารางจากระบบ', en: 'Classes come from the system' },
  dtv: { th: 'แสดงเมื่อเปิด DTV', en: 'Shown only when DTV is on' },
  faq: { th: 'คำถามและคำตอบ', en: 'Questions and answers' },
  banner: { th: 'รูปพื้นหลังกับปุ่มเดียว', en: 'Background photo and one button' },
  contact: { th: 'เวลา LINE โทร แผนที่', en: 'Hours, LINE, phone, map' },
};

const labels: Record<string, { th: string; en: string }> = {
  hero: { th: 'หัวหน้าเพจ', en: 'Top photo' },
  split: { th: 'รูปกับข้อความ', en: 'Photo and text' },
  gallery: { th: 'แกลเลอรี', en: 'Photo gallery' },
  trainers: { th: 'ครูผู้สอน', en: 'Trainers' },
  packages: { th: 'แพ็กเกจ', en: 'Packages' },
  rooms: { th: 'ห้องพัก', en: 'Rooms' },
  schedule: { th: 'ตารางเรียน', en: 'Class times' },
  dtv: { th: 'วีซ่า DTV', en: 'DTV visa' },
  faq: { th: 'คำถามที่พบบ่อย', en: 'Questions' },
  banner: { th: 'แบนเนอร์', en: 'Banner' },
  contact: { th: 'ติดต่อ', en: 'Contact' },
};

@Component({
  selector: 'app-page-edit',
  imports: [FormsModule, RouterLink],
  template: `
    <p class="kicker"><a routerLink="/app/more">{{ i18n.t('more') }}</a></p>
    <h1>{{ i18n.t('pageEdit') }}</h1>
    @if (saved()) { <div class="banner ok">{{ i18n.t('saved') }}</div> }
    @if (page(); as gym) {
    <a class="btn ink" [routerLink]="['/g', gym.slug]">{{ i18n.t('previewStudent') }}</a>
      <label class="field">{{ i18n.t('refundNote') }} (EN, 400)
        <textarea maxlength="400" [(ngModel)]="gym.refundEn"></textarea>
      </label>
      <label class="field">{{ i18n.t('refundNote') }} (TH, 400)
        <textarea maxlength="400" [(ngModel)]="gym.refundTh"></textarea>
      </label>
      <button class="btn ghost" type="button" (click)="saveTrust(gym)">{{ i18n.t('save') }}</button>
      @for (section of gym.sections; track section.id; let i = $index) {
        <article class="card">
          <p class="kicker">{{ hint(section.templateType) }}</p>
          <h2>{{ label(section.templateType) }}</h2>
          <div class="row-btns">
            <button class="btn ghost" type="button" (click)="move(section, -1)" [disabled]="i === 0">↑</button>
            <button class="btn ghost" type="button" (click)="move(section, 1)" [disabled]="i === gym.sections.length - 1">↓</button>
            <button class="btn ghost" type="button" (click)="toggle(section)">{{ section.isVisible ? i18n.t('hideSection') : i18n.t('showSection') }}</button>
          </div>
          <label class="field">EN <input maxlength="80" [(ngModel)]="section.title" placeholder="{{ hint(section.templateType) }}" /></label>
          <label class="field">TH <input maxlength="80" [(ngModel)]="section.titleTh" /></label>
          <label class="field">EN <textarea maxlength="400" [(ngModel)]="section.body"></textarea></label>
          <label class="field">TH <textarea maxlength="400" [(ngModel)]="section.bodyTh"></textarea></label>
          @if (section.templateType === 'split') {
            <label class="field">{{ i18n.lang() === 'th' ? 'ฝั่งรูป' : 'Photo side' }}
              <select [ngModel]="side(section)" (ngModelChange)="setSide(section, $event)">
                <option value="left">{{ i18n.lang() === 'th' ? 'ซ้าย' : 'Left' }}</option>
                <option value="right">{{ i18n.lang() === 'th' ? 'ขวา' : 'Right' }}</option>
              </select>
            </label>
          }
          <button class="btn ink" type="button" (click)="save(section)">{{ i18n.t('save') }}</button>
          <div class="gallery">
            @for (image of section.images; track image.id) {
              <div>
                @if (image.url) {
                  <img [src]="image.url" [alt]="image.altText" [style.object-position]="image.focusX + '% ' + image.focusY + '%'" (click)="tapFocus(section, image, $event)" />
                } @else { <p class="empty">{{ i18n.t('addPhoto') }}</p> }
                <label class="btn ghost">{{ i18n.t('changePhoto') }}
                  <input hidden type="file" accept="image/*" (change)="file(section, image, $event)" />
                </label>
                <label class="field">{{ i18n.t('altText') }} <input maxlength="140" [(ngModel)]="image.altText" (change)="focus(image)" /></label>
              </div>
            }
            @if (!section.images.length) { <p class="empty">{{ i18n.t('addPhoto') }}</p> }
          </div>
          <label class="btn ghost">{{ i18n.t('addPhoto') }}
            <input hidden type="file" accept="image/*" (change)="file(section, null, $event)" />
          </label>
        </article>
      }
      <label class="field">{{ i18n.lang() === 'th' ? 'เพิ่มส่วน' : 'Add a section' }}
        <select [(ngModel)]="template">
          @for (item of templates; track item) { <option [value]="item">{{ label(item) }}</option> }
        </select>
      </label>
      <button class="btn" type="button" (click)="add()">{{ i18n.t('save') }}</button>
    }
  `,
})
export class PageEditPage {
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  readonly page = signal<PublicPage | null>(null);
  readonly saved = signal(false);
  readonly templates = ['hero', 'split', 'gallery', 'trainers', 'packages', 'rooms', 'schedule', 'dtv', 'faq', 'banner', 'contact'];
  template = 'banner';

  constructor() { void this.load(); }

  hint(type: string): string {
    const row = hints[type];
    return row ? (this.i18n.lang() === 'th' ? row.th : row.en) : type;
  }
  label(type: string): string {
    const row = labels[type];
    return row ? (this.i18n.lang() === 'th' ? row.th : row.en) : type;
  }
  side(section: PageSection): string {
    try { return String((JSON.parse(section.settingsJson) as { side?: string }).side ?? 'right'); } catch { return 'right'; }
  }
  setSide(section: PageSection, side: string): void {
    section.settingsJson = JSON.stringify({ ...this.json(section), side });
  }

  async save(section: PageSection): Promise<void> {
    this.page.set(await this.api.put(`/api/page/sections/${section.id}`, {
      templateType: section.templateType, isVisible: section.isVisible, title: section.title, titleTh: section.titleTh,
      body: section.body, bodyTh: section.bodyTh, settingsJson: section.settingsJson,
    }));
    this.saved.set(true);
  }
  async toggle(section: PageSection): Promise<void> {
    section.isVisible = !section.isVisible;
    await this.save(section);
  }
  async move(section: PageSection, direction: number): Promise<void> {
    this.page.set(await this.api.post(`/api/page/sections/${section.id}/move?direction=${direction}`, {}));
  }
  async add(): Promise<void> {
    this.page.set(await this.api.post(`/api/page/sections?template=${this.template}`, {}));
  }
  async saveTrust(page: PublicPage): Promise<void> {
    await this.api.put('/api/page/trust', { refundEn: page.refundEn, refundTh: page.refundTh, reviews: page.reviews });
    this.saved.set(true);
  }
  async focus(image: PageImage): Promise<void> {
    await this.api.put(`/api/page/images/${image.id}`, { focusX: image.focusX, focusY: image.focusY, altText: image.altText });
  }
  async tapFocus(section: PageSection, image: PageImage, event: MouseEvent): Promise<void> {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    image.focusX = Math.round(((event.clientX - box.left) / box.width) * 100);
    image.focusY = Math.round(((event.clientY - box.top) / box.height) * 100);
    await this.focus(image);
    void section;
  }
  async file(section: PageSection, image: PageImage | null, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const dataUrl = await compress(file);
    if (this.auth.token() === 'demo-view' || this.api.desk()) {
      await this.api.post(`/api/page/sections/${section.id}/images`, { dataUrl, alt: image?.altText ?? '', imageId: image?.id ?? '' });
    } else {
      const blob = await (await fetch(dataUrl)).blob();
      const body = new FormData();
      body.append('file', blob, 'photo.webp');
      body.append('alt', image?.altText ?? '');
      const path = image ? `/api/page/images/${image.id}` : `/api/page/sections/${section.id}/images`;
      await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${this.auth.token()}` }, body });
    }
    await this.load();
  }

  private json(section: PageSection): Record<string, unknown> {
    try { return JSON.parse(section.settingsJson) as Record<string, unknown>; } catch { return {}; }
  }
  private async load(): Promise<void> {
    this.page.set(await this.api.get<PublicPage>('/api/page'));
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
      resolve(canvas.toDataURL('image/webp', 0.72));
    };
    image.onerror = () => reject(new Error('invalid_file'));
    image.src = URL.createObjectURL(file);
  });
}
