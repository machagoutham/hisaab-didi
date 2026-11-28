import { Injectable } from '@angular/core';
import { UserProfile } from '../models/profile.model';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  readonly storageKey = 'hisaab-didi-profile';

  getProfile(): UserProfile {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) || '{}');
      if (parsed && typeof parsed === 'object') {
        const value = parsed as Partial<UserProfile>;
        return {
          fullName: typeof value.fullName === 'string' ? value.fullName : '',
          email: typeof value.email === 'string' ? value.email : '',
          profession: typeof value.profession === 'string' ? value.profession : ''
        };
      }
    } catch {
      // Return an empty profile without changing the stored value.
    }
    return { fullName: '', email: '', profession: '' };
  }

  saveProfile(profile: UserProfile): void {
    localStorage.setItem(this.storageKey, JSON.stringify({
      fullName: profile.fullName.trim(),
      email: profile.email.trim(),
      profession: profile.profession.trim()
    }));
  }
}
