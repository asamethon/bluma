import { useTranslation } from 'react-i18next';
import type { CardFormat, CardSpec } from '../types';
import { cardBackground } from '../utils/cardSpec';
import { ShareCard9x16 } from './ShareCard9x16';
import { FirstReadersContent } from './variants/FirstReadersContent';
import { LaunchContent } from './variants/LaunchContent';
import { LoyalReaderContent } from './variants/LoyalReaderContent';
import { MilestoneContent } from './variants/MilestoneContent';
import { QAContent } from './variants/QAContent';

/** Kart tanımını iskelet + varyant olarak çizer (önizleme ve dışa aktarım aynı bileşen). */
export function ShareCardView({ spec, format = 'story' }: { spec: CardSpec; format?: CardFormat }) {
  const { t } = useTranslation();
  const cta = spec.kind === 'launch'
    ? t('launch.readNow')
    : spec.kind === 'qa' ? t('shareCards.askToo') : t('shareCards.readOnBluma');
  return (
    <ShareCard9x16
      background={cardBackground(spec)}
      tag={t(`shareCards.tag.${spec.kind}`)}
      cta={cta}
      format={spec.kind === 'launch' ? format : 'story'}
    >
      <CardContent spec={spec} />
    </ShareCard9x16>
  );
}

function CardContent({ spec }: { spec: CardSpec }) {
  switch (spec.kind) {
    case 'launch':
      return <LaunchContent story={spec.story} category={spec.category} author={spec.author} tagline={spec.tagline} chapters={spec.chapters} />;
    case 'milestone':
      return <MilestoneContent metric={spec.metric} value={spec.value} author={spec.author} handle={spec.handle} story={spec.story} />;
    case 'loyal':
      return <LoyalReaderContent story={spec.story} reader={spec.reader} />;
    case 'firstReaders':
      return <FirstReadersContent story={spec.story} rank={spec.rank} chapter={spec.chapter} premiere={spec.premiere} />;
    case 'qa':
      return <QAContent question={spec.question} answer={spec.answer} author={spec.author} asker={spec.asker} storyTitle={spec.storyTitle} />;
  }
}
