import { Switch, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';
import { Text } from '@/ui';

export interface AppSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}

/** The platform switch in the brand colours, inside a 44 pt touch target. */
export function AppSwitch({ value, onValueChange, accessibilityLabel, disabled }: AppSwitchProps) {
  const t = useTheme();
  const s = useStyles();
  return (
    <View style={s.target}>
      <Switch
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: value, disabled: !!disabled }}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: t.colors.lineStrong, true: t.colors.brand }}
        thumbColor={t.colors.white}
        ios_backgroundColor={t.colors.lineStrong}
      />
    </View>
  );
}

export interface SwitchRowProps extends Omit<AppSwitchProps, 'accessibilityLabel'> {
  title: string;
  subtitle?: string | null;
  accessibilityLabel?: string;
}

/** A settings row: title + one line of help on the left, a switch on the right. */
export function SwitchRow({ title, subtitle, accessibilityLabel, ...rest }: SwitchRowProps) {
  const s = useStyles();
  return (
    <View style={s.row}>
      <View style={s.texts}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      <AppSwitch accessibilityLabel={accessibilityLabel ?? title} {...rest} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  target: { minWidth: 52, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, minHeight: 56 },
  texts: { flex: 1, gap: 2 },
}));
