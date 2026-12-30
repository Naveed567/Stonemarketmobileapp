import { useNavigation, usePreventRemove } from 'expo-router';
import { Alert } from 'react-native';

/**
 * Asks before a form with unsaved changes is left (header Back, the hardware
 * back button, a swipe). Pass `false` once the form is saved.
 */
export const useUnsavedGuard = (dirty: boolean, message = 'You have changes that are not saved yet.'): void => {
  const navigation = useNavigation();
  usePreventRemove(dirty, ({ data }) => {
    Alert.alert('Discard changes?', message, [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });
};
