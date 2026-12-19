import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { Auth } from './core/auth';
import { beginDemo, resetDemo } from './core/desk';
import { I18n } from './core/i18n';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="phone">
      <div class="page">
        <div class="top">
          <div class="brand">Kontong</div>
          <button class="lang" type="button" (click)="i18n.toggle()">{{ i18n.lang() === 'th' ? 'EN' : 'TH' }}</button>
        </div>
        @if (isDemo && auth.token() === 'demo-view') {
          <div class="demo-switch">
            <p class="kicker">Demo – data stays on this phone</p>
            <div class="demo-roles">
              <button class="chip" type="button" (click)="demo('owner')">{{ i18n.t('tryOwner') }}</button>
              <button class="chip" type="button" (click)="demo('trainer')">{{ i18n.t('tryTrainer') }}</button>
              <button class="chip" type="button" (click)="demo('student')">{{ i18n.t('tryStudent') }}</button>
              <button class="chip" type="button" (click)="reset()">{{ i18n.t('resetDemo') }}</button>
            </div>
          </div>
        }
        <router-outlet />
      </div>
      <nav class="nav">
        @if (auth.role() === 'Student') {
          <a routerLink="/app/me" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h5"/></svg>{{ i18n.t('myPass') }}</a>
          <a routerLink="/app/book" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>{{ i18n.t('book') }}</a>
          <a routerLink="/app/notifications" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9a6 6 0 0 1 12 0c0 7 3 7 3 7H3s3 0 3-7"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>{{ i18n.t('notifications') }}</a>
          <a routerLink="/login" (click)="auth.clear()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6H5v12h4M10 12h9M16 9l3 3-3 3"/></svg>{{ i18n.t('logout') }}</a>
        } @else {
          <a routerLink="/app/today" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>{{ i18n.t('today') }}</a>
          <a routerLink="/app/checkin" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5L20 7"/></svg>{{ i18n.t('checkin') }}</a>
          <a routerLink="/app/schedule" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h10"/></svg>{{ i18n.t('schedule') }}</a>
          <a routerLink="/app/more" routerLinkActive="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>{{ i18n.t('more') }}</a>
        }
      </nav>
    </div>
  `,
})
export class Shell {
  readonly isDemo = environment.demo;
  readonly i18n = inject(I18n);
  readonly auth = inject(Auth);
  private readonly router = inject(Router);

  constructor() { this.i18n.bind('staff'); }

  demo(role: 'owner' | 'trainer' | 'student'): void {
    if (!this.isDemo) return;
    this.auth.set(beginDemo(role));
    void this.router.navigateByUrl(role === 'student' ? '/app/me' : '/app/today');
  }

  reset(): void {
    if (!this.isDemo) return;
    resetDemo();
    this.auth.clear();
    void this.router.navigateByUrl('/g/muay-thai-gym');
  }
}
