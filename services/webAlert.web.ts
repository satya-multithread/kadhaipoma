import { Alert, type AlertButton } from 'react-native';

/**
 * React Native Web's Alert.alert does nothing, so on the web errors and questions would be silent.
 * This shows them with the browser's own dialogs: one button (or none) is a plain message; two or more ask
 * OK/Cancel, where OK runs the first button that isn't "cancel" and Cancel runs the cancel button.
 */
Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
  const text = [title, message].filter(Boolean).join('\n\n');
  if (typeof window === 'undefined') return;
  if (!buttons || buttons.length < 2) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  const cancel = buttons.find((b) => b.style === 'cancel');
  const action = buttons.find((b) => b.style !== 'cancel') ?? buttons[buttons.length - 1];
  if (window.confirm(text)) action.onPress?.();
  else cancel?.onPress?.();
};
