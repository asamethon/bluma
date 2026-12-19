import { Slider, Switch, Text } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ReaderMood } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AMBIENCE_ICONS } from '../../../services/ambience/ambienceCatalog';
import { changeAmbienceVolume, previewAmbienceVolume, startAmbience, stopAmbience } from '../../../services/ambience/ambienceEngine';
import { trackAmbiencePlay } from '../../../services/readerEvents';
import type { ReaderColors } from '../types';

type Props = { sound: ReaderMood; colors: ReaderColors; suggested: boolean; divider: boolean };

/** Ses panelinde bir ambiyans: ikon, ad, "Bölüme uygun" rozeti, anahtar; açıkken seviye. */
export const AmbienceRow = memo(function AmbienceRow({ sound, colors, suggested, divider }: Props) {
  const { t } = useTranslation();
  const channel = useAppSelector(state => state.readerAudio.ambience[sound]);
  const stored = useAppSelector(state => state.readerAudio.volumes[sound]);
  // Sürüklerken yüzde etiketi için geçici değer; bırakınca store'daki değer döner.
  const [preview, setPreview] = useState<number | null>(null);
  const volume = preview ?? stored;
  const on = !!channel;
  const name = t(`reader.moods.${sound}`);

  const toggle = (value: boolean) => {
    if (!value) return stopAmbience(sound);
    trackAmbiencePlay(sound, 'panel');
    void startAmbience(sound);
  };

  return (
    <View style={[styles.row, divider && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: on ? colors.accentSoft : colors.background }]}>
          <Ionicons name={AMBIENCE_ICONS[sound]} size={20} color={on ? colors.accent : colors.textSecondary} />
        </View>
        <View style={styles.name}>
          <Text variant="subheading" color={colors.text}>{name}</Text>
          {suggested ? (
            <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
              <Text variant="labelSm" color={colors.onAccentSoft}>{t('reader.moodMatches')}</Text>
            </View>
          ) : null}
        </View>
        {channel === 'loading' ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
        <Switch checked={on} tint={colors.accent} onChange={toggle} />
      </View>
      {on ? (
        <View style={styles.level}>
          <Ionicons name="volume-low-outline" size={14} color={colors.textSecondary} />
          <View style={styles.slider}>
            <Slider
              value={stored}
              onPreview={value => {
                setPreview(value);
                previewAmbienceVolume(sound, value);
              }}
              onChange={value => {
                setPreview(null);
                changeAmbienceVolume(sound, value);
              }}
              accessibilityLabel={t('reader.ambienceVolume', { sound: name })}
              fill={colors.accent}
              track={colors.border}
              thumb={colors.surface}
              thumbBorder={colors.border}
            />
          </View>
          <Text variant="caption" color={colors.textSecondary} style={styles.percent} numberOfLines={1}>
            {`%${Math.round(volume * 100)}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 40, height: 40, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minWidth: 0 },
  badge: { height: 22, paddingHorizontal: 7, borderRadius: 6, justifyContent: 'center' },
  level: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 52, marginTop: Spacing.xs },
  slider: { flex: 1 },
  // En büyük yazı boyutunda "%100" iki satıra kırılmasın: genişlik metinle büyür.
  percent: { minWidth: 36, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
