import { Button, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { CardAction } from '../hooks/useShareCard';

type Secondary = Exclude<CardAction, 'instagramStory'>;

type Props = {
  /** İkincil düğmeler: lansmanda Gönderi · Mesaj, kartlarda Kaydet · Mesaj, kutlamada Kaydet. */
  secondary: Secondary[];
  busy: CardAction | null;
  onRun: (action: CardAction) => void;
  /** Lansmandaki "Nerede paylaşmak istersin?" başlığı. */
  heading?: string;
};

const SECONDARY = {
  instagramPost: { label: 'launch.instagramPost', icon: 'grid-outline' },
  message: { label: 'shareCards.message', icon: 'paper-plane-outline' },
  save: { label: 'shareCards.save', icon: 'image-outline' },
} as const;

/** Instagram Story birincil; ikinciller yan yana; altta tek satır bağlantı notu. */
export function ShareActions({ secondary, busy, onRun, heading }: Props) {
  const { t } = useTranslation();
  const disabled = (action: CardAction) => !!busy && busy !== action;
  return (
    <View style={styles.root}>
      {heading ? <Text variant="overline" tone="textLight">{heading}</Text> : null}
      <Button
        label={t('launch.instagramStory')}
        icon="logo-instagram"
        fullWidth
        loading={busy === 'instagramStory'}
        disabled={disabled('instagramStory')}
        onPress={() => onRun('instagramStory')}
      />
      <View style={styles.row}>
        {secondary.map(action => (
          <Button
            key={action}
            label={t(SECONDARY[action].label)}
            icon={SECONDARY[action].icon}
            variant="outline"
            loading={busy === action}
            disabled={disabled(action)}
            style={styles.button}
            onPress={() => onRun(action)}
          />
        ))}
      </View>
      <Text variant="caption" tone="textLight" center numberOfLines={2}>{t('shareCards.linkHint')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md },
  button: { flex: 1 },
});
