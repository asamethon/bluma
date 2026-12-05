import { Button, Text, TextField } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { safetyActions } from '../../services/safetyActions';

/** "+ Etiket sessize al": dokununca satır içi alan açılır; # yazmak isteğe bağlı. */
export function AddTagMute() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const tag = text.trim().replace(/^#+/, '').toLocaleLowerCase('tr');

  const add = () => {
    if (!tag) return;
    void safetyActions.muteTag(tag);
    setText('');
    setOpen(false);
  };

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={({ pressed }) => [styles.link, { opacity: pressed ? Motion.pressOpacity : 1 }]}>
        <Ionicons name="add" size={20} color={colors.primary} />
        <Text variant="subheading" tone="primary">{t('safety.muted.addTag')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.form}>
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('safety.muted.tagPlaceholder')}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={add}
        containerStyle={styles.field}
      />
      <Button label={t('safety.muted.addTagConfirm')} size="sm" onPress={add} disabled={!tag} />
    </View>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg },
  form: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.md },
  field: { flex: 1 },
});
