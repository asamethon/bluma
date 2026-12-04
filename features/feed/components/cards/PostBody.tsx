import { Text } from '@/components/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NativeSyntheticEvent, TextLayoutEventData } from 'react-native';

const MAX_LINES = 6;

/** Gövde metni: 6 satırdan uzunsa kısalır, "Devamını oku" ile açılır. */
export function PostBody({ body }: { body: string }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const measure = (event: NativeSyntheticEvent<TextLayoutEventData>) => {
    if (!expanded && event.nativeEvent.lines.length > MAX_LINES) setTruncated(true);
  };
  return (
    <>
      <Text variant="body" numberOfLines={expanded ? undefined : MAX_LINES} onTextLayout={measure}>
        {body}
      </Text>
      {truncated && !expanded ? (
        <Text variant="label" tone="primary" onPress={() => setExpanded(true)} accessibilityRole="button">
          {t('feed.readMore')}
        </Text>
      ) : null}
    </>
  );
}
