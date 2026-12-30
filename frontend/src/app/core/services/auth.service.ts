import { Injectable, inject, signal } from '@angular/core';
import { AuthUser, Permission } from '../models/auth.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly permissions = signal<ReadonlySet<string>>(new Set());
  readonly user = signal<AuthUser>({ name: null, admin: false });

  load() {
    this.api.currentUser().subscribe({
      next: (res) => {
        this.user.set({ name: res.name ?? null, admin: Boolean(res.groups?.includes('admins')) });
        this.permissions.set(new Set(res.permissions));
      },
      error: () => undefined, // stays a guest without permissions
    });
  }

  /** Reads a signal, so templates update once the user is known. */
  can(permission: Permission): boolean {
    return this.permissions().has(permission);
  }
}
