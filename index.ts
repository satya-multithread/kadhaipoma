// Web-only fixes load before the app (they do nothing on phones), then Expo Router starts as before.
import './services/webAlert';
import 'expo-router/entry';
