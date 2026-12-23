import { deleteDoc, doc, getFirestore, setDoc } from '@react-native-firebase/firestore';
import { getAuth } from '@react-native-firebase/auth';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { logger } from '@/utils/logger';
import { isLocalFirebase, simulatesPushDevice } from '@/constants/firebaseEnvironment';
import i18n from '@/i18n';

/**
 * `prompt`: sistem penceresini açar (geçici izindeyse tam izne yükseltir).
 * `provisional`: iOS geçici iznini sessizce ister (pencere çıkmaz).
 */
export type PushTokenOptions = { prompt?: boolean; provisional?: boolean };

/** iOS geçici izni (`UNAuthorizationStatus.provisional`); expo genel durumu 'undetermined' döndürür. */
const IOS_PROVISIONAL = 3;

type Permissions = Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;
const delivers = (permissions: Permissions) =>
  permissions.status === 'granted' || permissions.ios?.status === IOS_PROVISIONAL;

function requestPermissions(current: Permissions, options: PushTokenOptions): Promise<Permissions> {
  if (options.prompt && current.status !== 'granted') {
    // Varsayılan seçenekler (uyarı, rozet, ses): geçici izinde iOS tam izin penceresini gösterir.
    return Notifications.requestPermissionsAsync();
  }
  if (options.provisional && !delivers(current)) {
    return Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true, allowProvisional: true },
    });
  }
  return Promise.resolve(current);
}

class PushNotificationService {
  private registrationVersion = 0;

  /**
   * Seçeneksiz çağrı izin penceresini ASLA açmaz; yalnızca izin zaten
   * verilmişse (geçici izin dahil) token alır. Pencere eskiden oturum açılır
   * açılmaz çıkıyordu: kullanıcı neden izin vereceğini bilmeden "hayır"
   * diyordu ve iOS bir daha sordurmuyordu (898 kayıtlıdan 503'ünde token
   * yoktu). İzin artık değer anında, önce bizim kartımızla isteniyor
   * (bkz. features/notifications/services/pushPermission.ts).
   */
  async getExpoPushToken(options: PushTokenOptions = {}): Promise<string | null> {
    if (isLocalFirebase && !simulatesPushDevice) return null;
    try {
      if (!Device.isDevice && !simulatesPushDevice) {
        logger.debug('Simulator\'da push notification çalışmaz');
        return null;
      }

      const permissions = await requestPermissions(await Notifications.getPermissionsAsync(), options);
      if (!delivers(permissions)) {
        logger.debug('Push notification izni reddedildi');
        return null;
      }

      const token = await Notifications.getExpoPushTokenAsync({
        projectId: '48225aed-f559-49db-af13-d65c9d2518f0',
      });

      return token.data;
    } catch (error) {
      logger.error('Expo Push Token alınırken hata:', error);
      return null;
    }
  }

  async saveUserPushToken(userId: string, options: PushTokenOptions = {}): Promise<boolean> {
    const version = this.registrationVersion;
    try {
      const token = await this.getExpoPushToken(options);
      if (!token) return false;
      // Çıkış sırasında başlamış eski kayıt yeni oturumun token'ını ele geçirmesin.
      if (version !== this.registrationVersion || getAuth().currentUser?.uid !== userId) return false;

      const db = getFirestore();
      const tokenRef = doc(db, 'userPushTokens', userId);
      await setDoc(tokenRef, {
        userId,
        expoPushToken: token,
        platform: Platform.OS,
        // Toplu duyurularda dil filtresi için (announce.js --locale): güncel arayüz dili.
        language: i18n.language,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Yazma çıkışla yarıştıysa eski hesabın kaydını sonradan temizle.
      if (version !== this.registrationVersion && getAuth().currentUser?.uid !== userId) {
        await deleteDoc(tokenRef);
        return false;
      }

      return true;
    } catch (error) {
      logger.error('Push token kaydedilirken hata:', error);
      return false;
    }
  }

  async removeUserPushToken(userId: string): Promise<void> {
    this.registrationVersion += 1;
    try {
      await deleteDoc(doc(getFirestore(), 'userPushTokens', userId));
    } catch (error) {
      logger.debug('Push token silinirken hata (non-critical):', error);
    }
  }
}

export const pushNotificationService = new PushNotificationService();
