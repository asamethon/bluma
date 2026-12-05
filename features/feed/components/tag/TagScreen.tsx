import { IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buildAppShareUrl } from '@/utils/deepLinks';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { discoverActions } from '../../services/discoverActions';
import { listKeys } from '../../utils/listKeys';
import { EmptyTag } from './EmptyTag';
import { PostListView } from '../PostListView';
import { UndoToast } from '@/features/safety/components/UndoToast';
import { TagHeaderBlock, type TagSort } from './TagHeaderBlock';

/** Etiket sayfası (/tag/[tag]): başlık, Popüler / Yeni, gönderiler. */
export default function TagScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tag: string }>();
  // Sunucu etiketi küçük harfe indirir; başlık ve liste anahtarı aynı biçimde.
  const tag = String(params.tag ?? '').replace(/^#/, '').toLocaleLowerCase('tr');
  const [sort, setSort] = useState<TagSort>('popular');
  const share = () => void Share.share({ message: t('feed.tag.shareMessage', { tag, url: buildAppShareUrl() }) });

  return (
    <Screen edges={['top']} style={styles.root}>
      <View style={styles.bar}>
        <IconButton icon="arrow-back" size={44} variant="outline" onPress={() => router.back()} accessibilityLabel={t('common.back')} />
        <IconButton icon="share-outline" size={44} variant="outline" onPress={share} accessibilityLabel={t('feed.actions.share')} />
      </View>
      <PostListView
        key={sort}
        list={listKeys.tag(tag, sort)}
        fetchPage={discoverActions.tagFetcher(tag, sort)}
        header={<TagHeaderBlock tag={tag} sort={sort} onSortChange={setSort} />}
        empty={<EmptyTag tag={tag} />}
        bottomInset={bottom}
      />
      <UndoToast clearance={16} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: Spacing.screenX, paddingTop: Spacing.sm },
});
