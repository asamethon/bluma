import { demoAnswerPost, demoFeedPosts, demoInbox } from '@/features/questions/utils/demo';
import { qaCardSpec } from '@/features/questions/utils/share';
import { answerReady, nameParams, questionProblem, trSuffix } from '@/features/questions/utils/text';

describe('Yazara Sor metin kuralları', () => {
  it('Türkçe yönelme ve tamlayan eki (ünlü uyumu, kaynaştırma)', () => {
    expect(trSuffix('Mert', 'dative')).toBe('Mert’e');
    expect(trSuffix('Ece', 'dative')).toBe('Ece’ye');
    expect(trSuffix('Işık', 'dative')).toBe('Işık’a');
    expect(trSuffix('Duru', 'dative')).toBe('Duru’ya');
    expect(trSuffix('Mert', 'genitive')).toBe('Mert’in');
    expect(trSuffix('Ece', 'genitive')).toBe('Ece’nin');
    expect(trSuffix('Işık', 'genitive')).toBe('Işık’ın');
    expect(trSuffix('Okan', 'genitive')).toBe('Okan’ın');
    expect(trSuffix('Duru', 'genitive')).toBe('Duru’nun');
    expect(trSuffix('Gül', 'genitive')).toBe('Gül’ün');
    expect(trSuffix('Ali Rıza', 'dative')).toBe('Ali Rıza’ya');
    expect(nameParams('Mert', 'en')).toEqual({ name: 'Mert', nameTo: 'Mert', nameOf: 'Mert' });
    expect(nameParams('Mert', 'tr')).toEqual({ name: 'Mert', nameTo: 'Mert’e', nameOf: 'Mert’in' });
  });

  it('soru sunucuyla aynı sınırlarda: boş, 300 kod noktası, bağlantı yok', () => {
    expect(questionProblem('   ')).toBe('empty');
    expect(questionProblem('Fenerin sahibi kim?')).toBeNull();
    expect(questionProblem('🙂'.repeat(300))).toBeNull();
    expect(questionProblem('a'.repeat(301))).toBe('too_long');
    expect(questionProblem('şuna bak www.site.com')).toBe('links_not_allowed');
    expect(questionProblem('bluma.tr ne zaman')).toBe('links_not_allowed');
    expect(questionProblem('Bölüm 3.5 ne zaman?')).toBeNull();
    expect(answerReady(' ')).toBe(false);
    expect(answerReady('a'.repeat(500))).toBe(true);
    expect(answerReady('a'.repeat(501))).toBe(false);
  });

  it('Soru-Cevap kartı anonimde soranın adını taşımaz', () => {
    const author = { id: 'u1', displayName: 'Mert' };
    expect(qaCardSpec({ body: 'S?', anonymous: true, asker: null }, 'C', author))
      .toEqual({ kind: 'qa', userId: 'u1', author: 'Mert', question: 'S?', answer: 'C' });
    const named = { body: 'S?', anonymous: false, asker: { id: 'e', username: 'ece', displayName: 'Ece', profileImage: null } };
    expect(qaCardSpec(named, 'C', author)).toMatchObject({ asker: 'Ece' });
    expect(qaCardSpec({ ...named, anonymous: true }, 'C', author)).not.toHaveProperty('asker');
  });

  it('demo verisi: anonimde soran yok, yanıt gönderisi QuestionBlock taşır', () => {
    const pending = demoInbox('pending', 0);
    expect(pending.items).toHaveLength(6);
    expect(pending.items.filter(item => item.anonymous).every(item => item.asker === null)).toBe(true);
    const answered = demoInbox('answered', 0).items;
    const posts = demoFeedPosts(0);
    expect(answered.map(item => item.answerPostId)).toEqual(posts.map(post => post.id));
    const post = demoAnswerPost({ id: 'me', username: 'me', displayName: 'Ben', profileImage: null },
      { id: 'q', body: 'S?', anonymous: true, asker: { id: 'x', username: 'x', displayName: 'X', profileImage: null } }, 'C', 0);
    expect(post.question).toEqual({ id: 'q', body: 'S?', anonymous: true, asker: null });
  });
});
