import { Fonts, Radius, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput } from 'react-native';

const OPTION_MAX = 80;

type Props = {
  options: string[];
  onOption: (index: number, text: string) => void;
  /** Yayındaki bölümün anketi: seçenekler okunur, değiştirilemez. */
  editable?: boolean;
};

/**
 * Anket seçenek alanları (2-4). Akış gönderisinin anketi ve bölüm sonu
 * anketi (editör) aynı alanları kullanır; çevreleyen kart çağıranındır.
 */
export function PollOptionInputs({ options, onOption, editable = true }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return options.map((option, index) => (
    <TextInput
      key={index}
      value={option}
      onChangeText={text => onOption(index, text)}
      editable={editable}
      placeholder={t('feed.compose.poll.option', { number: index + 1 })}
      placeholderTextColor={colors.textLight}
      maxLength={OPTION_MAX}
      returnKeyType="next"
      style={[
        styles.option,
        { color: editable ? colors.text : colors.textSecondary, borderColor: colors.border, borderWidth: borders.thin },
        !editable && { backgroundColor: colors.surfaceVariant },
      ]}
      selectionColor={colors.primary}
    />
  ));
}

const styles = StyleSheet.create({
  option: {
    height: 44, borderRadius: Radius.lg, paddingHorizontal: 14,
    fontFamily: Fonts.sansRegular, fontSize: 16,
  },
});
