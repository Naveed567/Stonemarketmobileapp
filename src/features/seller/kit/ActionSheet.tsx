import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { ListItem, Sheet, type IconName } from '@/ui';

export interface SheetAction {
  key: string;
  label: string;
  subtitle?: string;
  icon?: IconName;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  onPress: () => void;
}

export interface ActionSheetProps {
  visible: boolean;
  title?: string;
  description?: string;
  actions: readonly SheetAction[];
  onClose: () => void;
}

/** A bottom sheet of row actions ("Edit", "Share link", "Mark as sold", "Delete"). Closes before the action runs. */
export function ActionSheet({ visible, title, description, actions, onClose }: ActionSheetProps) {
  const s = useStyles();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} description={description} flush>
      <View style={s.list}>
        {actions.map((a) => (
          <ListItem
            key={a.key}
            title={a.label}
            subtitle={a.subtitle}
            icon={a.icon}
            tone={a.tone}
            disabled={a.disabled}
            trailing="none"
            onPress={() => {
              onClose();
              a.onPress();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  list: { paddingBottom: t.spacing.sm },
}));
