import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { environment } from '../../environments/environment';

export interface Session {
  token: string;
  role: string;
  displayName: string;
  gymId: string | null;
  gymSlug: string | null;
  preferredLanguage: string;
  studentId: string | null;
  trainerId: string | null;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  readonly session = signal<Session | null>(read());

  token(): string | null {
    return this.session()?.token ?? null;
  }

  role(): string {
    return this.session()?.role ?? '';
  }

  set(session: Session): void {
    localStorage.setItem('camp-session', JSON.stringify(session));
    this.session.set(session);
  }

  clear(): void {
    localStorage.removeItem('camp-session');
    this.session.set(null);
  }
}

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.token() ? true : inject(Router).createUrlTree(['/login']);
};

export const staffGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.role() === 'Student' ? inject(Router).createUrlTree(['/app/me']) : true;
};

export const ownerGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.role() === 'Owner' ? true : inject(Router).createUrlTree(['/app/today']);
};

function read(): Session | null {
  const raw = localStorage.getItem('camp-session');
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as Session;
    if (!environment.demo && session.token === 'demo-view') {
      localStorage.removeItem('camp-session');
      return null;
    }
    return session;
  } catch {
    return null;
  }
}
