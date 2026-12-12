import type {
  FirstReaderAward, MessagesPage, PremiereMessage, PremiereMoment, PremiereSummary, RoomView,
} from '@/features/premiere/types';
import { mergeMessages, settlePending } from '@/features/premiere/utils/messages';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Prömiyer odaları (v4 Faz 4, PR 4.9). `missing`: oda yok ya da görünmez (404);
 * `disabled`: sunucuda `premiere` bayrağı kapalı (Faz 3'ün "yakında"sı).
 */
export type RoomStatus = 'loading' | 'ready' | 'missing' | 'disabled' | 'error';

interface RoomEntry {
  status: RoomStatus;
  view: RoomView | null;
}

interface PremiereState {
  rooms: Record<string, RoomEntry>;
  /** Oda → mesajlar, eskiden yeniye. */
  messages: Record<string, PremiereMessage[]>;
  /** Oda → kişinin şikâyet ettiği (kendisinden gizlenen) mesajlar. */
  hidden: Record<string, string[]>;
  summaries: Record<string, { status: 'loading' | 'ready' | 'error'; data: PremiereSummary | null }>;
  /** Özetin Firestore parçası (yorum sayısı, en çok konuşulan an). */
  moments: Record<string, PremiereMoment>;
  /** Bölüm sonunda gösterilecek "İlk okurlardan" sayfası. */
  firstReader: FirstReaderAward | null;
}

const initialState: PremiereState = { rooms: {}, messages: {}, hidden: {}, summaries: {}, moments: {}, firstReader: null };

const premiereSlice = createSlice({
  name: 'premiere',
  initialState,
  reducers: {
    roomRequested(state, action: PayloadAction<string>) {
      const entry = state.rooms[action.payload];
      if (entry) entry.status = entry.view ? entry.status : 'loading';
      else state.rooms[action.payload] = { status: 'loading', view: null };
    },
    roomReceived(state, action: PayloadAction<RoomView>) {
      state.rooms[action.payload.chapterId] = { status: 'ready', view: action.payload };
    },
    roomFailed(state, action: PayloadAction<{ chapterId: string; status: Exclude<RoomStatus, 'loading' | 'ready'> }>) {
      const entry = state.rooms[action.payload.chapterId];
      // Geçici ağ hatası eldeki odayı silmez; yoklama sürer.
      if (entry?.view && action.payload.status === 'error') return;
      state.rooms[action.payload.chapterId] = { status: action.payload.status, view: null };
    },
    messagesReceived(state, action: PayloadAction<{ chapterId: string; page: MessagesPage }>) {
      const { chapterId, page } = action.payload;
      const current = state.messages[chapterId] ?? [];
      // Boş yoklama listeyi yeniden kurmaz: liste (ve FlatList) her 4 sn'de boşuna çizilmez.
      const changed = page.messages.length > 0 || page.removedIds.some(id => current.some(item => item.id === id));
      if (changed || !state.messages[chapterId]) state.messages[chapterId] = mergeMessages(current, page.messages, page.removedIds);
      const view = state.rooms[chapterId]?.view;
      if (view) {
        view.inRoom = page.inRoom;
        view.messageCount = page.messageCount;
        if (page.state !== 'locked') view.state = page.state;
        view.closed = page.state === 'closed';
        if (view.closed) view.moveNoticeKey = null;
      }
    },
    messageAdded(state, action: PayloadAction<{ chapterId: string; message: PremiereMessage }>) {
      const { chapterId, message } = action.payload;
      state.messages[chapterId] = mergeMessages(state.messages[chapterId] ?? [], [message]);
    },
    messageSettled(state, action: PayloadAction<{ chapterId: string; pendingId: string; message: PremiereMessage }>) {
      const { chapterId, pendingId, message } = action.payload;
      state.messages[chapterId] = settlePending(state.messages[chapterId] ?? [], pendingId, message);
    },
    messageRemoved(state, action: PayloadAction<{ chapterId: string; id: string }>) {
      const { chapterId, id } = action.payload;
      state.messages[chapterId] = (state.messages[chapterId] ?? []).filter(item => item.id !== id);
    },
    messageHidden(state, action: PayloadAction<{ chapterId: string; id: string; hidden: boolean }>) {
      const { chapterId, id, hidden } = action.payload;
      const rest = (state.hidden[chapterId] ?? []).filter(item => item !== id);
      state.hidden[chapterId] = hidden ? [...rest, id] : rest;
    },
    summaryRequested(state, action: PayloadAction<string>) {
      const entry = state.summaries[action.payload];
      state.summaries[action.payload] = { status: entry?.data ? 'ready' : 'loading', data: entry?.data ?? null };
    },
    summaryReceived(state, action: PayloadAction<PremiereSummary>) {
      state.summaries[action.payload.chapterId] = { status: 'ready', data: action.payload };
    },
    summaryFailed(state, action: PayloadAction<string>) {
      const entry = state.summaries[action.payload];
      if (!entry?.data) state.summaries[action.payload] = { status: 'error', data: null };
    },
    momentReceived(state, action: PayloadAction<{ chapterId: string; moment: PremiereMoment }>) {
      state.moments[action.payload.chapterId] = action.payload.moment;
    },
    firstReaderAwarded(state, action: PayloadAction<FirstReaderAward | null>) {
      state.firstReader = action.payload;
    },
  },
  // Oturum değişince (çıkış, hesap değişimi) önceki kişinin odaları ve mesajları kalmaz.
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const {
  roomRequested, roomReceived, roomFailed, messagesReceived, messageAdded, messageSettled, messageRemoved,
  messageHidden, summaryRequested, summaryReceived, summaryFailed, momentReceived, firstReaderAwarded,
} = premiereSlice.actions;
export default premiereSlice.reducer;
