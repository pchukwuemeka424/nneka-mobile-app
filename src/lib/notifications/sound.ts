import Constants, { ExecutionEnvironment } from 'expo-constants';

/** Expo Go can't bundle custom sounds from the config plugin; it only plays the system sound. */
export const NOTIFICATION_SOUND =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? 'default'
    : 'nneka_notification.wav';
