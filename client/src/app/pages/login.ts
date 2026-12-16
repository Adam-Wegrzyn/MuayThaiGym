import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';
import { Api } from '../core/api';
import { Auth, Session } from '../core/auth';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="phone"><div class="page">
      <div class="top"><a class="brand" routerLink="/g/muay-thai-gym">Kontong</a>
        <button class="lang" type="button" (click)="i18n.toggle()">{{ i18n.lang() === 'th' ? 'EN' : 'TH' }}</button>
      </div>
      <h1>{{ i18n.t('login') }}</h1>
      @if (isDemo) { <p class="muted">Demo · praew@muaythaigym.test · muay123</p> }
      <label class="field">{{ i18n.t('email') }} <input [(ngModel)]="email" autocomplete="username" /></label>
      <label class="field">{{ i18n.t('password') }} <input [(ngModel)]="password" type="password" autocomplete="current-password" /></label>
      @if (error()) { <div class="banner">{{ error() }}</div> }
      <button class="btn" type="button" [disabled]="busy()" (click)="submit()">{{ i18n.t('login') }}</button>
    </div></div>
  `,
})
export class LoginPage {
  readonly isDemo = environment.demo;
  readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  email = '';
  password = '';
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const session = await this.api.post<Session>('/api/auth/login', { email: this.email, password: this.password });
      this.auth.set(session);
      this.i18n.set(session.preferredLanguage);
      await this.router.navigateByUrl(session.role === 'Student' ? '/app/me' : '/app/today');
    } catch (err) {
      this.error.set(this.i18n.error(err));
    } finally {
      this.busy.set(false);
    }
  }
}
