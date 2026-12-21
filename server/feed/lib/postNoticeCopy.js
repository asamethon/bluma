// Gönderi etkileşim bildirimlerinin metinleri, 11 dilde. İstemcideki `notifications.post*`
// anahtarlarıyla birebir aynıdır (test/postNotices.test.js karşılaştırır). Sunucu dokümana
// alıcının dilinde başlık/metin yazar: push-worker onu olduğu gibi gönderir, eski istemci
// listede onu gösterir. Yeni istemci metni `data.i18n` tarifinden okuyanın dilinde üretir.
// Yer tutucular i18next biçiminde: {{name}}, {{other}}, {{count}}.

export const POST_NOTICE_COPY = {
  tr: {
    postReplyTitle: 'Yeni yanıt', postReplyMessage: '{{name}} gönderine yanıt verdi.',
    postQuoteTitle: 'Gönderin alıntılandı', postQuoteMessage: '{{name}} gönderini alıntıladı.',
    postMentionTitle: 'Senden bahsedildi', postMentionMessage: '{{name}} bir gönderide senden bahsetti.',
    postLikeTitle: 'Yeni beğeni', postLikeMessage: '{{name}} gönderini beğendi.',
    postLikeTwoMessage: '{{name}} ve {{other}} gönderini beğendi.',
    postLikeManyMessage: '{{name}} ve {{count}} kişi daha gönderini beğendi.',
    postRepostTitle: 'Yeniden paylaşıldı', postRepostMessage: '{{name}} gönderini yeniden paylaştı.',
    postRepostTwoMessage: '{{name}} ve {{other}} gönderini yeniden paylaştı.',
    postRepostManyMessage: '{{name}} ve {{count}} kişi daha gönderini yeniden paylaştı.',
  },
  en: {
    postReplyTitle: 'New reply', postReplyMessage: '{{name}} replied to your post.',
    postQuoteTitle: 'Your post was quoted', postQuoteMessage: '{{name}} quoted your post.',
    postMentionTitle: 'You were mentioned', postMentionMessage: '{{name}} mentioned you in a post.',
    postLikeTitle: 'New like', postLikeMessage: '{{name}} liked your post.',
    postLikeTwoMessage: '{{name}} and {{other}} liked your post.',
    postLikeManyMessage: '{{name}} and {{count}} others liked your post.',
    postRepostTitle: 'Reposted', postRepostMessage: '{{name}} reposted your post.',
    postRepostTwoMessage: '{{name}} and {{other}} reposted your post.',
    postRepostManyMessage: '{{name}} and {{count}} others reposted your post.',
  },
  de: {
    postReplyTitle: 'Neue Antwort', postReplyMessage: '{{name}} hat auf deinen Beitrag geantwortet.',
    postQuoteTitle: 'Dein Beitrag wurde zitiert', postQuoteMessage: '{{name}} hat deinen Beitrag zitiert.',
    postMentionTitle: 'Du wurdest erwähnt', postMentionMessage: '{{name}} hat dich in einem Beitrag erwähnt.',
    postLikeTitle: 'Neues „Gefällt mir“', postLikeMessage: '{{name}} gefällt dein Beitrag.',
    postLikeTwoMessage: '{{name}} und {{other}} gefällt dein Beitrag.',
    postLikeManyMessage: '{{name}} und {{count}} weiteren gefällt dein Beitrag.',
    postRepostTitle: 'Erneut geteilt', postRepostMessage: '{{name}} hat deinen Beitrag erneut geteilt.',
    postRepostTwoMessage: '{{name}} und {{other}} haben deinen Beitrag erneut geteilt.',
    postRepostManyMessage: '{{name}} und {{count}} weitere haben deinen Beitrag erneut geteilt.',
  },
  es: {
    postReplyTitle: 'Nueva respuesta', postReplyMessage: '{{name}} respondió a tu publicación.',
    postQuoteTitle: 'Citaron tu publicación', postQuoteMessage: '{{name}} citó tu publicación.',
    postMentionTitle: 'Te mencionaron', postMentionMessage: '{{name}} te mencionó en una publicación.',
    postLikeTitle: 'Nuevo me gusta', postLikeMessage: 'A {{name}} le gustó tu publicación.',
    postLikeTwoMessage: 'A {{name}} y {{other}} les gustó tu publicación.',
    postLikeManyMessage: 'A {{name}} y {{count}} personas más les gustó tu publicación.',
    postRepostTitle: 'Compartida de nuevo', postRepostMessage: '{{name}} volvió a compartir tu publicación.',
    postRepostTwoMessage: '{{name}} y {{other}} volvieron a compartir tu publicación.',
    postRepostManyMessage: '{{name}} y {{count}} personas más volvieron a compartir tu publicación.',
  },
  pt: {
    postReplyTitle: 'Nova resposta', postReplyMessage: '{{name}} respondeu à tua publicação.',
    postQuoteTitle: 'A tua publicação foi citada', postQuoteMessage: '{{name}} citou a tua publicação.',
    postMentionTitle: 'Mencionaram-te', postMentionMessage: '{{name}} mencionou-te numa publicação.',
    postLikeTitle: 'Novo gosto', postLikeMessage: '{{name}} gostou da tua publicação.',
    postLikeTwoMessage: '{{name}} e {{other}} gostaram da tua publicação.',
    postLikeManyMessage: '{{name}} e mais {{count}} pessoas gostaram da tua publicação.',
    postRepostTitle: 'Partilhada de novo', postRepostMessage: '{{name}} voltou a partilhar a tua publicação.',
    postRepostTwoMessage: '{{name}} e {{other}} voltaram a partilhar a tua publicação.',
    postRepostManyMessage: '{{name}} e mais {{count}} pessoas voltaram a partilhar a tua publicação.',
  },
  'pt-BR': {
    postReplyTitle: 'Nova resposta', postReplyMessage: '{{name}} respondeu à sua publicação.',
    postQuoteTitle: 'Sua publicação foi citada', postQuoteMessage: '{{name}} citou sua publicação.',
    postMentionTitle: 'Você foi mencionado', postMentionMessage: '{{name}} mencionou você em uma publicação.',
    postLikeTitle: 'Nova curtida', postLikeMessage: '{{name}} curtiu sua publicação.',
    postLikeTwoMessage: '{{name}} e {{other}} curtiram sua publicação.',
    postLikeManyMessage: '{{name}} e mais {{count}} pessoas curtiram sua publicação.',
    postRepostTitle: 'Republicada', postRepostMessage: '{{name}} republicou sua publicação.',
    postRepostTwoMessage: '{{name}} e {{other}} republicaram sua publicação.',
    postRepostManyMessage: '{{name}} e mais {{count}} pessoas republicaram sua publicação.',
  },
  ar: {
    postReplyTitle: 'رد جديد', postReplyMessage: 'ردّ {{name}} على منشورك.',
    postQuoteTitle: 'تم اقتباس منشورك', postQuoteMessage: 'اقتبس {{name}} منشورك.',
    postMentionTitle: 'تمت الإشارة إليك', postMentionMessage: 'أشار إليك {{name}} في منشور.',
    postLikeTitle: 'إعجاب جديد', postLikeMessage: 'أعجب {{name}} بمنشورك.',
    postLikeTwoMessage: 'أعجب {{name}} و{{other}} بمنشورك.',
    postLikeManyMessage: 'أعجب {{name}} و{{count}} آخرون بمنشورك.',
    postRepostTitle: 'أُعيد نشره', postRepostMessage: 'أعاد {{name}} نشر منشورك.',
    postRepostTwoMessage: 'أعاد {{name}} و{{other}} نشر منشورك.',
    postRepostManyMessage: 'أعاد {{name}} و{{count}} آخرون نشر منشورك.',
  },
  id: {
    postReplyTitle: 'Balasan baru', postReplyMessage: '{{name}} membalas postinganmu.',
    postQuoteTitle: 'Postinganmu dikutip', postQuoteMessage: '{{name}} mengutip postinganmu.',
    postMentionTitle: 'Kamu disebut', postMentionMessage: '{{name}} menyebutmu dalam sebuah postingan.',
    postLikeTitle: 'Suka baru', postLikeMessage: '{{name}} menyukai postinganmu.',
    postLikeTwoMessage: '{{name}} dan {{other}} menyukai postinganmu.',
    postLikeManyMessage: '{{name}} dan {{count}} orang lainnya menyukai postinganmu.',
    postRepostTitle: 'Dibagikan ulang', postRepostMessage: '{{name}} membagikan ulang postinganmu.',
    postRepostTwoMessage: '{{name}} dan {{other}} membagikan ulang postinganmu.',
    postRepostManyMessage: '{{name}} dan {{count}} orang lainnya membagikan ulang postinganmu.',
  },
  ja: {
    postReplyTitle: '新しい返信', postReplyMessage: '{{name}}さんがあなたの投稿に返信しました。',
    postQuoteTitle: '投稿が引用されました', postQuoteMessage: '{{name}}さんがあなたの投稿を引用しました。',
    postMentionTitle: 'メンションされました', postMentionMessage: '{{name}}さんが投稿であなたをメンションしました。',
    postLikeTitle: '新しいいいね', postLikeMessage: '{{name}}さんがあなたの投稿にいいねしました。',
    postLikeTwoMessage: '{{name}}さんと{{other}}さんがあなたの投稿にいいねしました。',
    postLikeManyMessage: '{{name}}さんと他{{count}}人があなたの投稿にいいねしました。',
    postRepostTitle: 'リポストされました', postRepostMessage: '{{name}}さんがあなたの投稿をリポストしました。',
    postRepostTwoMessage: '{{name}}さんと{{other}}さんがあなたの投稿をリポストしました。',
    postRepostManyMessage: '{{name}}さんと他{{count}}人があなたの投稿をリポストしました。',
  },
  ko: {
    postReplyTitle: '새 답글', postReplyMessage: '{{name}}님이 회원님의 게시물에 답글을 남겼어요.',
    postQuoteTitle: '게시물이 인용되었어요', postQuoteMessage: '{{name}}님이 회원님의 게시물을 인용했어요.',
    postMentionTitle: '회원님이 언급되었어요', postMentionMessage: '{{name}}님이 게시물에서 회원님을 언급했어요.',
    postLikeTitle: '새 좋아요', postLikeMessage: '{{name}}님이 회원님의 게시물을 좋아해요.',
    postLikeTwoMessage: '{{name}}님과 {{other}}님이 회원님의 게시물을 좋아해요.',
    postLikeManyMessage: '{{name}}님 외 {{count}}명이 회원님의 게시물을 좋아해요.',
    postRepostTitle: '재게시되었어요', postRepostMessage: '{{name}}님이 회원님의 게시물을 재게시했어요.',
    postRepostTwoMessage: '{{name}}님과 {{other}}님이 회원님의 게시물을 재게시했어요.',
    postRepostManyMessage: '{{name}}님 외 {{count}}명이 회원님의 게시물을 재게시했어요.',
  },
  zh: {
    postReplyTitle: '新回复', postReplyMessage: '{{name}} 回复了你的帖子。',
    postQuoteTitle: '你的帖子被引用了', postQuoteMessage: '{{name}} 引用了你的帖子。',
    postMentionTitle: '有人提到了你', postMentionMessage: '{{name}} 在帖子中提到了你。',
    postLikeTitle: '新的赞', postLikeMessage: '{{name}} 赞了你的帖子。',
    postLikeTwoMessage: '{{name}} 和 {{other}} 赞了你的帖子。',
    postLikeManyMessage: '{{name}} 和另外 {{count}} 人赞了你的帖子。',
    postRepostTitle: '被转发了', postRepostMessage: '{{name}} 转发了你的帖子。',
    postRepostTwoMessage: '{{name}} 和 {{other}} 转发了你的帖子。',
    postRepostManyMessage: '{{name}} 和另外 {{count}} 人转发了你的帖子。',
  },
};

/** Push dilinden katalog dili: tam eşleşme, sonra dil kodu (pt-PT → pt), yoksa Türkçe. */
export function noticeLanguage(raw) {
  if (typeof raw !== 'string' || !raw) return 'tr';
  if (POST_NOTICE_COPY[raw]) return raw;
  const code = raw.split(/[-_]/)[0].toLowerCase();
  return POST_NOTICE_COPY[code] ? code : 'tr';
}

/** `key`: katalog anahtarı (önek yok). Eksik yer tutucu boş kalmaz: çağıran hepsini verir. */
export function renderCopy(language, key, params) {
  const template = POST_NOTICE_COPY[noticeLanguage(language)][key] ?? POST_NOTICE_COPY.tr[key];
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => String(params[name] ?? ''));
}
