import { Screen } from '@/components/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useComposer } from '../../hooks/useComposer';
import { bodyLength, toolEnabled, type Tool } from '../../utils/composeDraft';
import { ChapterLinkFields } from './ChapterLinkFields';
import { ComposeBody } from './ComposeBody';
import { ComposeHeader } from './ComposeHeader';
import { ComposeToolbar } from './ComposeToolbar';

const POST_TOOLS: Tool[] = ['image', 'gif', 'story', 'song', 'poll', 'chapter'];
const REPLY_TOOLS: Tool[] = ['image', 'gif'];
type SheetName = 'story' | 'song' | 'chapter';

/** Yeni gönderi / yanıt: başlık, metin + ekler, klavyenin üstünde araç şeridi. */
export default function ComposeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { replyTo } = useLocalSearchParams<{ replyTo?: string }>();
  const composer = useComposer({ replyTo });
  const { draft } = composer;
  const [, setSheet] = useState<SheetName | null>(null);

  const onTool = (tool: Tool) => {
    if (tool === 'image') void composer.addImages();
    else if (tool === 'gif') void composer.addGif();
    else if (tool === 'poll') composer.startPoll();
    else setSheet(tool);
  };
  const submit = async () => {
    if (await composer.submit()) router.back();
  };

  return (
    <Screen edges={['top', 'bottom']} style={styles.root}>
      <ComposeHeader
        title={t(replyTo ? 'feed.compose.replyTitle' : 'feed.compose.title')}
        ready={composer.ready}
        sending={composer.sending}
        onCancel={() => router.back()}
        onSubmit={submit}
      />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ComposeBody
            body={draft.body}
            onChange={composer.setBody}
            placeholder={t(replyTo ? 'feed.compose.replyPlaceholder' : 'feed.compose.placeholder')}
          >
            {draft.chapterLink ? (
              <ChapterLinkFields
                link={draft.chapterLink}
                onRemove={() => composer.setChapterLink(null)}
                onSpoiler={composer.setSpoiler}
                onTheory={composer.setTheory}
              />
            ) : null}
          </ComposeBody>
        </ScrollView>
        <ComposeToolbar
          tools={replyTo ? REPLY_TOOLS : POST_TOOLS}
          isEnabled={tool => toolEnabled(draft, tool)}
          onTool={onTool}
          length={bodyLength(draft.body)}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 24 },
});
