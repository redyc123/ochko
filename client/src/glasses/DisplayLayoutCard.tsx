import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useDeviceStore } from '../store/deviceStore';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../ble/protocol/frame';
import { createInitialScreenState } from '../emulator/screenState';
import { Button } from '../ui/Button';
import { SectionCard } from '../ui/SectionCard';
import { colors, spacing } from '../ui/theme';
import {
  applyDisplayLayout,
  DEFAULT_DISPLAY_LAYOUT,
  DISPLAY_LAYOUT_LIMITS,
  type DisplayLayout,
} from './displayLayout';
import { renderScreen } from './screenRender';

function Stepper({
  field,
  title,
  unit,
  step,
  decrease,
  increase,
}: {
  field: keyof DisplayLayout;
  title: string;
  unit: string;
  step: number;
  decrease: string;
  increase: string;
}) {
  const layout = useDeviceStore((state) => state.displayLayout);
  const setLayout = useDeviceStore((state) => state.setDisplayLayout);
  const value = layout[field];
  const [min, max] = DISPLAY_LAYOUT_LIMITS[field];

  function adjust(delta: number) {
    const current = useDeviceStore.getState().displayLayout;
    setLayout({ ...current, [field]: current[field] + delta });
  }

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{title}</Text>
      <Button
        size="compact"
        variant="outline"
        label={decrease}
        disabled={value <= min}
        onPress={() => adjust(-step)}
      />
      <Text style={styles.value}>
        {value}
        {unit}
      </Text>
      <Button
        size="compact"
        variant="outline"
        label={increase}
        disabled={value >= max}
        onPress={() => adjust(step)}
      />
    </View>
  );
}

export function DisplayLayoutCard() {
  const layout = useDeviceStore((state) => state.displayLayout);
  const setLayout = useDeviceStore((state) => state.setDisplayLayout);
  const sample = renderScreen({ kind: 'idle' }, createInitialScreenState().nav, new Date());
  const preview = applyDisplayLayout(sample, layout);
  let pixels = '';
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      if (preview.getPixel(x, y)) pixels += `M${x} ${y}h1v1h-1z`;
    }
  }

  return (
    <SectionCard title="Положение изображения">
      <View style={styles.controls}>
        <View style={styles.preview} accessibilityLabel="Предпросмотр положения часов">
          <Svg width={216} height={120} viewBox={`0 0 ${SCREEN_WIDTH} ${SCREEN_HEIGHT}`}>
            <Path d={pixels} fill={colors.displayText} />
          </Svg>
        </View>
        <Stepper field="zoom" title="Масштаб" unit="%" step={10} decrease="−" increase="+" />
        <Stepper
          field="x"
          title="По горизонтали"
          unit=" пкс"
          step={2}
          decrease="Влево"
          increase="Вправо"
        />
        <Stepper
          field="y"
          title="По вертикали"
          unit=" пкс"
          step={2}
          decrease="Вверх"
          increase="Вниз"
        />
        <Button
          label="Сбросить положение"
          size="compact"
          variant="outline"
          onPress={() => setLayout(DEFAULT_DISPLAY_LAYOUT)}
        />
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.sm },
  preview: { alignSelf: 'center', backgroundColor: '#000' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  label: { color: colors.ink, flex: 1, minWidth: 75 },
  value: { color: colors.ink, minWidth: 49, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
