import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { PrivacySettings } from '@/types';

export interface User {
  id: string;
  email: string;
  displayName: string;
  username?: string;
  /** Eski kullanıcı adları (son 5) — bkz. features/auth/utils/usernameHistory.ts */
  previousUsernames?: string[];
  bio?: string;
  interests?: string[];
  website?: string;
  location?: string;
  authProvider: 'email' | 'google' | 'apple';
  appleUserId?: string;
  followersCount?: number;
  followingCount?: number;
  storiesCount?: number;
  /** Kayıt sırası; yalnızca admin script'i yazar (scripts/milestone-1k.cjs). */
  memberNumber?: number;
  /** Kişiye özel süreli rozet; yalnızca admin script'i yazar (scripts/celebration). */
  celebration?: unknown;
  profileImage?: string;
  coverImage?: string | null;
  privacy?: PrivacySettings;
  /** Sadık Okur listelerinde görün (Ayarlar › Gizlilik, PR 4.11). Yoksa açık; sync aynası `users.show_in_loyal_readers`. */
  showInLoyalReaders?: boolean;
  lastActiveAt?: any;
  createdAt?: any;
  updatedAt?: any;
  // Kayıt anının bağlamı — yalnızca kullanıcı ilk oluşturulurken yazılır.
  signupPlatform?: 'ios' | 'android' | 'web';
  signupOsVersion?: string;
  signupAppVersion?: string;
  signupDeviceModel?: string;
  signupLanguage?: string;
  signupRegion?: string;
  intent?: 'reader' | 'writer' | 'both';
}

interface AuthState {
  /** Herhangi bir auth işlemi (giriş, çıkış, profil yazımı) sürüyor mu. */
  isLoading: boolean;
  /**
   * "Kimse giriş yapmış mı" sorusu kesin olarak cevaplandı mı. Açılışta native
   * katman zamanında cevap vermezse `isAuthenticated: false` "çıkış yapılmış"
   * DEĞİL "henüz bilinmiyor" demektir; bu bayrak ikisini ayırır.
   */
  sessionResolved: boolean;
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  isGuest: boolean;
  user: User | null;
  token: string | null;
}

const initialState: AuthState = {
  isLoading: true,
  sessionResolved: false,
  isAuthenticated: false,
  hasCompletedOnboarding: false,
  isGuest: false,
  user: null,
  token: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    patchAuth(state, action: PayloadAction<Partial<AuthState>>) {
      Object.assign(state, action.payload);
    },
    patchUser(state, action: PayloadAction<Partial<User>>) {
      if (state.user) Object.assign(state.user, action.payload);
    },
  },
});

export const { patchAuth, patchUser } = authSlice.actions;
export default authSlice.reducer;
