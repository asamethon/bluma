import { GOOGLE_PRIVACY_URL, PRIVACY_POLICY_URL, TERMS_URL, YOUTUBE_TERMS_URL } from '@/constants/config';
import { router } from '@/features/navigation/services/appRouter';
import i18n from '@/i18n';
import { Linking } from 'react-native';

function openLegal(url: string, title: string) {
  router.push(`/webview?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}` as any);
}

export const openPrivacyPolicy = () => openLegal(PRIVACY_POLICY_URL, i18n.t('legal.privacyPolicy'));
export const openTermsOfService = () => openLegal(TERMS_URL, i18n.t('legal.terms'));
// Google metinleri tarayıcıda açılır: okuyucudaki sayfa (modal) açıkken
// uygulama içi WebView modalın arkasında kalırdı.
export const openYouTubeTerms = () => { void Linking.openURL(YOUTUBE_TERMS_URL); };
export const openGooglePrivacy = () => { void Linking.openURL(GOOGLE_PRIVACY_URL); };
