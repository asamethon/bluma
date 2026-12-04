import * as Updates from 'expo-updates';

const INTERNAL_CHANNELS = new Set(['development', 'preview']);

/**
 * Gizli test araçları yalnız geliştirme ve preview build'lerinde açılır.
 * Kanal build profilinden binary'ye gömülür; production ve
 * production-candidate kanalında bu değer her zaman false'tur.
 */
export const isInternalBuild = __DEV__ || INTERNAL_CHANNELS.has(Updates.channel ?? '');
