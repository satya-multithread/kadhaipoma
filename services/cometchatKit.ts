import type { CometChat } from '@cometchat/chat-sdk-react-native';
import type React from 'react';

/**
 * The parts of the CometChat React Native UI Kit the app uses, with their types.
 *
 * The kit ships its raw .tsx source with no type declarations, so importing it makes `tsc` type-check the kit itself
 * (and fail on the kit's own strict-mode errors). Loading it with `require` keeps the kit out of our type check;
 * the props below are the subset we pass, checked against the kit's source (5.8). Add a prop here before using it.
 */

interface GroupProps {
  group: CometChat.Group;
}

export interface MessageHeaderProps extends GroupProps {
  showBackButton?: boolean;
  onBack?: () => void;
  TitleView?: (p: { user?: CometChat.User; group?: CometChat.Group }) => React.JSX.Element;
  hideVoiceCallButton?: boolean;
  hideVideoCallButton?: boolean;
  hideNewChatButton?: boolean;
  hideChatHistoryButton?: boolean;
}

export interface MessageListProps extends GroupProps {
  hideReplyInThreadOption?: boolean;
  hideMessagePrivatelyOption?: boolean;
  hideGroupActionMessages?: boolean;
  hideTranslateMessageOption?: boolean;
}

export interface MessageComposerProps extends GroupProps {
  hidePollsAttachmentOption?: boolean;
  hideCollaborativeDocumentOption?: boolean;
  hideCollaborativeWhiteboardOption?: boolean;
  hideStickersButton?: boolean;
}

export interface I18nProviderProps {
  children: React.ReactNode;
  selectedLanguage?: string;
  autoDetectLanguage?: boolean;
  fallbackLanguage?: string;
  translations?: Record<string, Record<string, string>>;
}

export interface ThemeProviderProps {
  children: React.ReactNode;
  theme?: {
    mode?: 'light' | 'dark';
    light?: { color?: Record<string, string> };
  };
}

interface UIKit {
  initFromSettings(settings: CometChat.CometChatSettings): Promise<unknown>;
  login(args: { authToken: string }): Promise<CometChat.User>;
  logout(): Promise<unknown>;
}

interface Kit {
  CometChatUIKit: UIKit;
  CometChatMessageHeader: React.ComponentType<MessageHeaderProps>;
  CometChatMessageList: React.ComponentType<MessageListProps>;
  CometChatMessageComposer: React.ComponentType<MessageComposerProps>;
  CometChatI18nProvider: React.ComponentType<I18nProviderProps>;
  CometChatThemeProvider: React.ComponentType<ThemeProviderProps>;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const kit = require('@cometchat/chat-uikit-react-native') as Kit;

export const {
  CometChatUIKit,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatMessageComposer,
  CometChatI18nProvider,
  CometChatThemeProvider,
} = kit;
