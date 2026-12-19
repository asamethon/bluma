import { ImageViewer } from '@/components/ui';
import { Motion, Radius } from '@/constants/theme';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

interface StoryImageProps {
  uri: string;
}

/**
 * Bölüm içi görsel: metin akışında 4:3 kırpılmış durur, dokununca tam ekran
 * görüntüleyicide bütünüyle ve yakınlaştırılabilir açılır. Kaydırma başlarsa
 * dokunuş iptal olur; paragraf jestleri metin satırlarında, buraya değmez.
 */
export function StoryImage({ uri }: StoryImageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t('imageViewer.open')}
        style={({ pressed }) => [styles.frame, { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Image source={{ uri }} style={styles.image} contentFit="cover" transition={150} />
      </Pressable>
      <ImageViewer uri={open ? uri : null} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.lg,
    marginVertical: 16,
    overflow: 'hidden',
    backgroundColor: '#00000010',
  },
  image: { flex: 1 },
});
