import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { readerStyles as styles } from '../../styles/readerStyles';
import type { ReaderColors } from './types';

/**
 * Android, harf aralıklı (overline) künyeyi ölçtüğünden birkaç piksel dar bir
 * kutuda diziyor; sığmayan son parça ikinci satıra kayıyor ve tek satırlık
 * künyede görünmüyordu ("BÖLÜM 11 / 12" → "BÖLÜM 11 /" ya da "/ 1"). Boşluklar
 * bölünmez yazılır (boşluktan kırılmasın) ve sona bir bölünmez boşluk eklenir:
 * açık kapanmazsa satırdan düşen yalnız bu görünmez boşluk olur.
 */
const unbreakable = (value: string) => `${value.replace(/ /g, '\u00A0')}\u00A0`;

type Props = {
  colors: ReaderColors;
  index: number;
  total: number;
  /** Yazarın verdiği bölüm başlığı; yoksa künye tek başına yeter. */
  title: string | null;
  minutes: number;
  onOpenChapters: () => void;
};

/** Her bölümün açılış künyesi: sıra numarası, başlık ve okuma süresi. */
export function ReaderChapterHeader(props: Props) {
  const { colors, fonts } = useTheme();
  const { t } = useTranslation();
  const multi = props.total > 1;
  const meta = t('time.minutesShort', { count: props.minutes });

  return (
    <Pressable
      style={styles.chapterHead}
      accessibilityRole="button"
      accessibilityLabel={t('reader.chapters')}
      disabled={!multi}
      onPress={props.onOpenChapters}
    >
      {multi && (
        <View style={styles.chapterKicker}>
          <Text variant="overline" color={colors.primary}>
            {unbreakable(t('story.chapterN', { number: props.index + 1 }))}
          </Text>
          <Text variant="overline" color={props.colors.textSecondary}>
            {unbreakable(`/ ${props.total}`)}
          </Text>
          <Ionicons name="list" size={13} color={props.colors.textSecondary} />
        </View>
      )}
      {props.title && (
        <Text style={[styles.chapterHeadTitle, { color: props.colors.text, fontFamily: fonts.serif }]}>
          {props.title}
        </Text>
      )}
      <Text variant="caption" color={props.colors.textSecondary} style={styles.chapterHeadMeta}>
        {meta}
      </Text>
    </Pressable>
  );
}
