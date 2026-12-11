// Web-only fixes load before the app (they do nothing on phones), then Expo Router starts as before.
import './services/webAlert';
// Before the CometChat UI Kit loads: React Native 0.87+ removed InteractionManager, which the kit still uses on iOS.
import './services/interactionManagerCompat';
import 'expo-router/entry';
