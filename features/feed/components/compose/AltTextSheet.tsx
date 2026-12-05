import { Button, Sheet, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

const ALT_MAX = 300;

/** Görsel açıklaması: ekran okuyucular için kısa tarif. */
export function AltTextSheet({ initial, onSave, onClose }: {
  initial: string | null; onSave: (alt: string) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial ?? '');
  // Sayfa her açılışta yeniden kurulur (key ile); metin açılan görselden gelir.
  return (
    <Sheet visible={initial !== null} onClose={onClose} title={t('feed.compose.alt.title')} subtitle={t('feed.compose.alt.subtitle')}>
      <View style={styles.body}>
        <TextField
          value={text}
          onChangeText={setText}
          placeholder={t('feed.compose.alt.placeholder')}
          multiline
          minHeight={96}
          maxLength={ALT_MAX}
          autoFocus
        />
        <Button label={t('common.save')} fullWidth onPress={() => { onSave(text.trim()); onClose(); }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { gap: Spacing.md } });
