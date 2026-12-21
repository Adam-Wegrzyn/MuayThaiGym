import { Injectable, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Auth } from './auth';
import { deskHandle } from './desk';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly auth = inject(Auth);
  readonly desk = signal(false);

  get<T>(path: string): Promise<T> {
    return this.send(path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.send(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.send(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) });
  }

  delete(path: string): Promise<void> {
    return this.send(path, { method: 'DELETE' });
  }

  async upload<T>(path: string, file: File): Promise<T> {
    if (environment.demo && this.auth.token() === 'demo-view') {
      this.desk.set(true);
      return deskHandle(path, 'POST', JSON.stringify({ fileName: file.name }), 'demo-view') as T;
    }
    const data = new FormData();
    data.append('file', file);
    const headers: Record<string, string> = {};
    const token = this.auth.token();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(path, { method: 'POST', headers, body: data });
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('json') && response.status !== 204) {
      if (!environment.useDesk) throw new Error('server_error');
      return deskHandle(path, 'POST', JSON.stringify({ fileName: file.name }), this.auth.token()) as T;
    }
    return this.interpret(path, 'POST', null, response);
  }

  private send<T>(path: string, init: RequestInit = {}): Promise<T> {
    const method = init.method ?? 'GET';
    if (environment.demo && this.auth.token() === 'demo-view') {
      this.desk.set(true);
      return Promise.resolve(deskHandle(path, method, init.body, 'demo-view') as T);
    }
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    if (init.body) headers['Content-Type'] = 'application/json';
    const token = this.auth.token();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return this.fetchReady(path, { ...init, headers }, method).then((response) => this.interpret(path, method, init.body, response));
  }

  private async fetchReady(path: string, init: RequestInit, method: string): Promise<Response> {
    const attempts = method === 'GET' ? 4 : 1;
    let last: Response | null = null;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetch(path, init);
        const type = response.headers.get('content-type') ?? '';
        const retry = response.status >= 500 || (response.status !== 204 && !type.includes('json') && !response.ok);
        if (!retry || attempt === attempts - 1) return response;
        last = response;
      } catch (err) {
        if (attempt === attempts - 1) throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
    return last ?? fetch(path, init);
  }

  private async interpret<T>(path: string, method: string, rawBody: BodyInit | null | undefined, response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('json')) {
      if (!environment.useDesk) throw new Error('server_error');
      this.desk.set(true);
      return deskHandle(path, method, rawBody, this.auth.token()) as T;
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const code = typeof body.code === 'string' ? body.code : 'server_error';
      throw new Error(code);
    }
    return body as T;
  }
}
