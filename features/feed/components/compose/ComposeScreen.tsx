import { Screen } from '@/components/ui';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useKeyboardLift } from '@/features/story/hooks/useKeyboardLift';
import { useComposer } from '../../hooks/useComposer';
import { bodyLength, initialDraft, toolEnabled, type ComposeParams, type Tool } from '../../utils/composeDraft';
import { ChapterLinkFields } from './ChapterLinkFields';
import { ChapterLinkSheet } from './ChapterLinkSheet';
import { ComposeBody } from './ComposeBody';
import { ComposeHeader } from './ComposeHeader';
import { QuoteBlock } from '../cards/QuoteBlock';
import { SongCard } from '../cards/SongCard';
import { StoryAttachment } from '../cards/StoryAttachment';
import { ComposeToolbar } from './ComposeToolbar';
import { MediaStrip } from './MediaStrip';
import { PollEditor } from './PollEditor';
import { SongSheet } from './SongSheet';
import { StoryPickerSheet } from './StoryPickerSheet';
import { toFeedStory } from '../../utils/toFeedStory';
import { useTextSuggestions } from '../../hooks/useTextSuggestions';
import { SuggestionList } from './SuggestionList';

const POST_TOOLS: Tool[] = ['image', 'gif', 'story', 'song', 'poll', 'chapter'];
const REPLY_TOOLS: Tool[] = ['image', 'gif'];
type SheetName = 'story' | 'song' | 'chapter';

/** Yeni gönderi / yanıt (?replyTo=), etiketle (?tag=) ya da teori olarak (?theoryStory=&chapterId=…): başlık, metin + ekler, klavyenin üstünde araç şeridi. */
export default function ComposeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<ComposeParams>();
  const { replyTo } = params;
  const composer = useComposer({ replyTo, initial: initialDraft(params) });
  const { draft } = composer;
  const suggest = useTextSuggestions(draft.body, composer.setBody);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const closeSheet = () => setSheet(null);
  const keyboard = useKeyboardLift();

  const onTool = (tool: Tool) => {
    if (tool === 'image') void composer.addImages();
    else if (tool === 'gif') void composer.addGif();
    else if (tool === 'poll') composer.startPoll();
    else setSheet(tool);
  };
  const storyCard = draft.story
    ? <StoryAttachment story={draft.story} onRemove={() => composer.setStory(null)} />
    : null;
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
      {/* KAV dışta kalır: iOS'ta kendi konumunu üst öğeye göre ölçer, araya kap girerse az kalkar.
          Android edge-to-edge: pencere klavyeyle küçülmez; içteki `resizeInset` gövdeyi klavye kadar
          daraltır (iOS'ta 0). Araç şeridi ve metin klavyenin üstünde kalır. */}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View style={[styles.root, keyboard.resizeInset]}>
        <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ComposeBody
            body={draft.body}
            onChange={composer.setBody}
            onSelectionChange={suggest.onSelectionChange}
            selection={suggest.selection}
            placeholder={t(replyTo ? 'feed.compose.replyPlaceholder' : 'feed.compose.placeholder')}
          >
            {draft.media ? (
              <MediaStrip
                media={draft.media}
                onRemove={composer.removeMedia}
                onAlt={composer.setAlt}
                footer={storyCard}
              />
            ) : storyCard ? <View style={styles.story}>{storyCard}</View> : null}
            {draft.quote ? (
              <View style={styles.story}>
                <QuoteBlock text={draft.quote.text} story={null} onRemove={composer.removeQuote} />
              </View>
            ) : null}
            {draft.song ? (
              <View style={styles.story}><SongCard song={draft.song} onRemove={() => composer.setSong(null)} /></View>
            ) : null}
            {draft.poll ? (
              <PollEditor
                options={draft.poll.options}
                duration={draft.poll.durationHours}
                onOption={composer.setPollOption}
                onDuration={composer.setPollDuration}
                onRemove={composer.removePoll}
              />
            ) : null}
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
        <SuggestionList items={suggest.suggestions} onPick={suggest.pick} />
        <ComposeToolbar
          tools={replyTo ? REPLY_TOOLS : POST_TOOLS}
          isEnabled={tool => toolEnabled(draft, tool)}
          onTool={onTool}
          length={bodyLength(draft.body)}
        />
      </Animated.View>
      </KeyboardAvoidingView>
      <ChapterLinkSheet
        visible={sheet === 'chapter'}
        preferredStoryId={draft.chapterLink?.storyId ?? draft.story?.id ?? null}
        onLink={composer.setChapterLink}
        onClose={closeSheet}
      />
      <SongSheet visible={sheet === 'song'} selectedId={draft.song?.trackId ?? null} onPick={composer.setSong} onClose={closeSheet} />
      <StoryPickerSheet visible={sheet === 'story'} onPick={story => composer.setStory(toFeedStory(story))} onClose={closeSheet} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 24 },
  story: { marginTop: 12 },
});
