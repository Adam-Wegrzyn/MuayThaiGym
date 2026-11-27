import { Injectable, inject } from '@angular/core';
import { Auth } from './auth';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly auth = inject(Auth);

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
    const data = new FormData();
    data.append('file', file);
    const headers: Record<string, string> = {};
    const token = this.auth.token();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(path, { method: 'POST', headers, body: data });
    return this.read(response);
  }

  private send<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    if (init.body) headers['Content-Type'] = 'application/json';
    const token = this.auth.token();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return fetch(path, { ...init, headers }).then((response) => this.read(response));
  }

  private async read<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const code = typeof body.code === 'string' ? body.code : 'server_error';
      throw new Error(code);
    }
    return body as T;
  }
}
