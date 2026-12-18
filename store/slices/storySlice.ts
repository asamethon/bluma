import { Comment, Story } from '@/types';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface StoryState {
  stories: Story[];
  followingStories: Story[];
  userStories: Story[];
  publishedUserStories: Story[];
  savedStories: Story[];
  likedStories: Story[];
  offlineStories: Story[];
  currentStory: Story | null;
  storyComments: Comment[];
  storyCommentsHasMore: boolean;
  /**
   * Silinen ya da silinmekte olan yorumlar: listelerden anında gizlenir. Başarıda kayıt
   * kalır (belge yok; dinleyici yeni listeyi geç getirse de eski hâl bir an bile görünmez),
   * hata olursa silinir ve yorum geri gelir.
   */
  deletingComments: Record<string, true>;
  /** Okurun beğendiği yorumlar (kalp dolu): yorum dinleyicisi `likes/{uid}` kaydından okur. */
  likedComments: Record<string, true>;
  /** Yorum listesinin hikâyesinin yazarı: "Yazar" etiketi. */
  storyCommentsAuthorId: string | null;
  isLoading: boolean;
  storiesLoaded: boolean;
  continueReading: { story: Story; chapterIndex: number }[];
  continueReadingLoaded: boolean;
  isDownloading: { [storyId: string]: number };
  error: string | null;
}

const initialState: StoryState = {
  stories: [],
  followingStories: [],
  userStories: [],
  publishedUserStories: [],
  savedStories: [],
  likedStories: [],
  offlineStories: [],
  currentStory: null,
  storyComments: [],
  storyCommentsHasMore: false,
  deletingComments: {},
  likedComments: {},
  storyCommentsAuthorId: null,
  isLoading: false,
  storiesLoaded: false,
  continueReading: [],
  continueReadingLoaded: false,
  isDownloading: {},
  error: null,
};

const storySlice = createSlice({
  name: 'story',
  initialState,
  reducers: {
    patchStory(state, action: PayloadAction<Partial<StoryState>>) {
      Object.assign(state, action.payload);
    },
    setDownloadProgress(state, action: PayloadAction<{ storyId: string; progress: number }>) {
      state.isDownloading[action.payload.storyId] = action.payload.progress;
    },
    clearDownloadProgress(state, action: PayloadAction<string>) {
      delete state.isDownloading[action.payload];
    },
    commentDeleteStarted(state, action: PayloadAction<string>) {
      state.deletingComments[action.payload] = true;
    },
    commentDeleteFailed(state, action: PayloadAction<string>) {
      delete state.deletingComments[action.payload];
    },
    commentLikesLoaded(state, action: PayloadAction<string[]>) {
      for (const id of action.payload) state.likedComments[id] = true;
    },
    commentLikeSet(state, action: PayloadAction<{ id: string; liked: boolean }>) {
      if (action.payload.liked) state.likedComments[action.payload.id] = true;
      else delete state.likedComments[action.payload.id];
    },
  },
});

export const {
  patchStory, setDownloadProgress, clearDownloadProgress, commentDeleteStarted, commentDeleteFailed,
  commentLikesLoaded, commentLikeSet,
} = storySlice.actions;
export default storySlice.reducer;
