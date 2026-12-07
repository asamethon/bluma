import { Button, Switch, Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { SelectableText, isSelectionMenuAvailable } from '@/modules/bluma-selection-menu';
import { Platform, StyleSheet, View } from 'react-native';
import { SAMPLE_SPANS, SYSTEM_MENU_ACTIONS, type SelectionTest } from '../hooks/useSelectionTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';

const MARKER = 8;

/** Okuyucu paragrafıyla aynı tipografide seçim denemesi; menü kipi ve olay günlüğü. */
export function SelectionPanel({ selection }: { selection: SelectionTest }) {
  const { colors, fonts } = useTheme();
  const { lastLine } = selection;
  return (
    <TestSection title="Seçim menüsü">
      <StatusLine label="Native parça" value={isSelectionMenuAvailable ? `yüklü (${Platform.OS})` : 'binary’de yok'} />
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Text variant="label">Sistem menüsünü gizle (tasarım kipi)</Text>
          <Text variant="caption" tone="textSecondary">Açık: ters renkli katman. Kapalı: sistem menüsüne madde (A1).</Text>
        </View>
        <Switch checked={selection.hideSystemMenu} onChange={selection.setHideSystemMenu} />
      </View>
      <View>
        <SelectableText
          spans={SAMPLE_SPANS.map(span => (span.style ? { ...span, style: { fontFamily: fonts.serifItalic } } : span))}
          style={{ fontFamily: fonts.serifRegular, fontSize: 19, lineHeight: 19 * 1.6, color: colors.text }}
          selectionColor={colors.primary}
          menuActions={SYSTEM_MENU_ACTIONS}
          hideSystemMenu={selection.hideSystemMenu}
          clearSelectionToken={selection.clearToken}
          onSelectionChange={selection.onSelectionChange}
          onMenuAction={selection.onMenuAction}
          onLastLine={selection.setLastLine}
        />
        {lastLine ? (
          <View
            pointerEvents="none"
            style={[styles.marker, {
              backgroundColor: colors.primary,
              left: lastLine.right + 4,
              top: lastLine.top + (lastLine.height - MARKER) / 2,
            }]}
          />
        ) : null}
      </View>
      <StatusLine
        label="Son satır (işaret)"
        value={lastLine ? `sağ ${Math.round(lastLine.right)} · üst ${Math.round(lastLine.top)} · ${Math.round(lastLine.height)} pt` : '—'}
      />
      {selection.log.map((line, index) => (
        <Text key={`${index}-${line}`} variant="caption" tone="textSecondary">{line}</Text>
      ))}
      <ButtonRow>
        <Button label="Seçimi temizle" size="sm" variant="secondary" onPress={selection.clearSelection} />
      </ButtonRow>
    </TestSection>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  marker: { position: 'absolute', width: MARKER, height: MARKER, borderRadius: MARKER / 2 },
});
