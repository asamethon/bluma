import { configureStore } from '@reduxjs/toolkit';
import appIconReducer from './slices/appIconSlice';
import authReducer from './slices/authSlice';
import authorScheduleReducer from './slices/authorScheduleSlice';
import challengeReducer from './slices/challengeSlice';
import chatReducer from './slices/chatSlice';
import conversationReducer from './slices/conversationSlice';
import feedReducer from './slices/feedSlice';
import feedThreadsReducer from './slices/feedThreadSlice';
import spoilerReducer from './slices/spoilerSlice';
import discoverReducer from './slices/discoverSlice';
import engagersReducer from './slices/engagersSlice';
import safetyReducer from './slices/safetySlice';
import flagsReducer from './slices/flagsSlice';
import loyalReducer from './slices/loyalSlice';
import messagingReducer from './slices/messagingSlice';
import milestoneReducer from './slices/milestoneSlice';
import moderationReducer from './slices/moderationSlice';
import notificationReducer from './slices/notificationSlice';
import preferencesReducer from './slices/preferencesSlice';
import premiereReducer from './slices/premiereSlice';
import presenceReducer from './slices/presenceSlice';
import questionsReducer from './slices/questionsSlice';
import privacyReducer from './slices/privacySlice';
import readerAudioReducer from './slices/readerAudioSlice';
import readerExtrasReducer from './slices/readerExtrasSlice';
import readerSelectionReducer from './slices/readerSelectionSlice';
import readerSongReducer from './slices/readerSongSlice';
import readingListReducer from './slices/readingListSlice';
import storyReducer from './slices/storySlice';
import storyDraftReducer from './slices/storyDraftSlice';
import storyPageReducer from './slices/storyPageSlice';
import wrappedReducer from './slices/wrappedSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    story: storyReducer,
    storyDraft: storyDraftReducer,
    storyPage: storyPageReducer,
    authorSchedule: authorScheduleReducer,
    appIcon: appIconReducer,
    preferences: preferencesReducer,
    premiere: premiereReducer,
    presence: presenceReducer,
    questions: questionsReducer,
    readingList: readingListReducer,
    readerExtras: readerExtrasReducer,
    readerSelection: readerSelectionReducer,
    readerAudio: readerAudioReducer,
    readerSong: readerSongReducer,
    moderation: moderationReducer,
    privacy: privacyReducer,
    challenge: challengeReducer,
    chat: chatReducer,
    notification: notificationReducer,
    conversation: conversationReducer,
    messaging: messagingReducer,
    milestone: milestoneReducer,
    flags: flagsReducer,
    loyal: loyalReducer,
    feed: feedReducer,
    feedThreads: feedThreadsReducer,
    engagers: engagersReducer,
    spoiler: spoilerReducer,
    discover: discoverReducer,
    safety: safetyReducer,
    wrapped: wrappedReducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
