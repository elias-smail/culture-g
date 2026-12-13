# Notifications locales quotidiennes sur Android (Expo SDK 58)

Recherche pour l'issue #8. Question : comment programmer une notification locale quotidienne, sans serveur, avec `expo-notifications` sur Expo SDK 58 / Android (planification répétée, permission `POST_NOTIFICATIONS`, canaux, redémarrage du téléphone, Expo Go).

Date : 2026-12-13. Sources lues sur la branche `sdk-58` du dépôt `expo/expo` et dans le paquet npm `expo-notifications@58.1.11`. docs.expo.dev n'était pas joignable ; la page de doc a été lue depuis son fichier source MDX sur GitHub.

## En bref

- **Version** : SDK 58 utilise `expo-notifications ~58.1.11`. On l'installe avec `npx expo install expo-notifications`.
- **API** : `scheduleNotificationAsync` avec le déclencheur `{ type: SchedulableTriggerInputTypes.DAILY, hour, minute, channelId }`. Le module enregistre la demande et reprogramme lui-même l'occurrence suivante à chaque déclenchement.
- **Permission Android 13+** : la bibliothèque déclare `POST_NOTIFICATIONS` dans son manifeste. Il faut la demander à l'exécution avec `requestPermissionsAsync()`, idéalement après avoir créé le canal et expliqué à quoi sert le rappel.
- **Canal** : créer un canal dédié (par exemple `daily-reminder`) avec `setNotificationChannelAsync` avant de programmer. Sans canal, la bibliothèque utilise un canal de secours nommé « Miscellaneous ».
- **Redémarrage** : c'est géré. Le module écoute `BOOT_COMPLETED`, `REBOOT`, `QUICKBOOT_POWERON` et `MY_PACKAGE_REPLACED`, puis reprogramme tout ce qu'il a enregistré.
- **Précision** : sans permission d'alarme exacte (refusée par défaut sur Android 14+), l'alarme est inexacte (`setAndAllowWhileIdle`). Le rappel peut alors arriver un peu en retard. Pour un rappel de quiz, c'est acceptable : pas besoin de `SCHEDULE_EXACT_ALARM`.
- **Expo Go** : les notifications locales fonctionnent dans Expo Go sur Android (seules les notifications push ont été retirées depuis le SDK 53). Les réglages faits au build (icône, couleur, sons, permissions ajoutées au manifeste) exigent en revanche un development build. Le projet a déjà `expo-dev-client`.

## 1. Version d'expo-notifications pour le SDK 58

- `packages/expo/bundledNativeModules.json` sur la branche `sdk-58` : `"expo-notifications": "~58.1.11"`, `"react-native": "0.88.2"`.
  Source : https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json
- Le tag npm `sdk-58` n'existe pas, mais `latest` vaut `58.1.11` (`sdk-57` vaut `57.0.26`, et `next` vaut `59.0.1`).
  Source : https://registry.npmjs.org/expo-notifications
- Attention : la branche `main` du dépôt expo est déjà en SDK 59 (`expo-notifications ~59.0.1`, RN 0.89). Il faut donc lire la branche `sdk-58` et le dossier de doc `docs/pages/versions/v58.0.0/`, pas `main`.

## 2. API de planification quotidienne

Types (`src/Notifications.types.ts`, paquet 58.1.11) :

```ts
export enum SchedulableTriggerInputTypes {
  CALENDAR = 'calendar', DAILY = 'daily', WEEKLY = 'weekly', MONTHLY = 'monthly',
  YEARLY = 'yearly', DATE = 'date', TIME_INTERVAL = 'timeInterval',
}

export type DailyTriggerInput = {
  type: SchedulableTriggerInputTypes.DAILY;
  channelId?: string;
  hour: number;
  minute: number;
  /** @default 'bestEffort' */
  delivery?: NotificationDelivery; // 'bestEffort' | 'alarmClock' (Android)
};
```

- Le déclencheur `CALENDAR` (avec `repeats`) ne concerne que iOS (« a calendar date match on iOS », section Features de la doc). Sur Android, on utilise `DAILY`.
- Fonctionnement natif (`DailyTrigger.nextTriggerDate()` dans `android/.../triggers/NotificationTriggers.kt`) : le module calcule la prochaine occurrence à `hour:minute:00` dans le fuseau local de l'appareil, ou le lendemain si l'heure est passée.
- Répétition (`ExpoSchedulingDelegate.triggerNotification`) : à chaque déclenchement, le module affiche la notification (`NotificationsService.receive`), puis la reprogramme (`NotificationsService.schedule`). Il n'y a pas d'alarme répétée chez Android : ce sont des alarmes uniques, enchaînées.
- Utiles aussi : `cancelScheduledNotificationAsync(id)`, `cancelAllScheduledNotificationsAsync()`, `getAllScheduledNotificationsAsync()` et `getNextTriggerDateAsync()`. Toutes sont exportées par `src/index.ts`.

Exemple (Android, SDK 58) :

```ts
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'daily-reminder';
const REMINDER_ID = 'daily-session';

export async function scheduleDailyReminder(hour: number, minute: number) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rappel quotidien',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return null;

  // Idempotent : on remplace le rappel existant plutôt que d'en empiler.
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});

  return Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: 'Culture G', body: 'Ta session du jour t\'attend !' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
}
```

Pour que la notification s'affiche aussi quand l'app est au premier plan, il faut un `Notifications.setNotificationHandler(...)`. Ce point ne concerne pas la planification.

## 3. Permission `POST_NOTIFICATIONS` (Android 13+)

- Le manifeste de la bibliothèque déclare `RECEIVE_BOOT_COMPLETED` et `POST_NOTIFICATIONS` (`android/src/main/AndroidManifest.xml`). Ils sont fusionnés automatiquement, sans rien à ajouter dans `app.json`.
- `NotificationPermissionsModule.kt` : si `targetSdkVersion >= 33` et que l'appareil est en API 33 ou plus, `requestPermissionsAsync` demande `Manifest.permission.POST_NOTIFICATIONS` à l'exécution. Sinon, il renvoie seulement l'état courant. Le `targetSdkVersion` par défaut est 36 (`expo-modules-core/android/ExpoModulesCorePlugin.gradle`, branche `sdk-58`). Le chemin Android 13+ s'applique donc.
- Doc Android : quand l'app cible Android 13 ou plus, « your app has complete control over when the permission dialog is displayed ». Google conseille d'expliquer d'abord l'intérêt de la notification. Le comportement « la demande apparaît après la création du premier canal » ne concerne que les apps qui ciblent 12L (API 32) ou moins.
  Source : https://developer.android.com/develop/ui/views/notifications/notification-permission
- La doc Expo v58 dit : « On Android 13, … This prompt will not appear until at least one notification channel is created. » Ce comportement est celui des apps qui ciblent 12L ou moins. En pratique, on crée le canal avant de demander la permission, ce qui couvre les deux cas.
- Si l'utilisateur refuse, Android ne permet plus de redemander indéfiniment. Il faut vérifier `canAskAgain` et, sinon, renvoyer vers les réglages.

## 4. Canaux (Android 8+)

- Doc v58, section « Handling notification channels » : depuis Android 8.0 (API 26), toute notification doit appartenir à un canal. Si aucun canal n'est indiqué, `expo-notifications` crée un canal de secours nommé **Miscellaneous**.
- L'utilisateur règle chaque canal (son, importance, désactivation) dans les réglages système. Un canal nommé « Rappel quotidien » lui permet de couper seulement ce rappel.
- Le canal se passe dans le déclencheur avec `trigger.channelId` (champ `channelId` de `DailyTriggerInput`).

## 5. Comportement après redémarrage

- Doc Android : « By default, all alarms are canceled when a device shuts down. » L'app doit écouter `BOOT_COMPLETED`, ce qui « only works if the app has already been launched by the user at least once ».
  Source : https://developer.android.com/develop/background-work/services/alarms/schedule
- `expo-notifications` le fait déjà. Son `BroadcastReceiver` `NotificationsService` est déclaré dans le manifeste pour `BOOT_COMPLETED`, `REBOOT`, `QUICKBOOT_POWERON` (y compris la variante HTC) et `MY_PACKAGE_REPLACED`. `handleIntent` appelle alors `setupScheduledNotifications()`, qui reprogramme toutes les demandes enregistrées (`store.allNotificationRequests`).
- Doc Expo v58, section Permissions : « this module requires permission to subscribe to the device boot. It's used to set up scheduled notifications when the device (re)starts. »
- Conséquences :
  - le rappel survit à un redémarrage et à une mise à jour de l'app (`MY_PACKAGE_REPLACED`), sans code de notre côté ;
  - limite propre à Android : si l'utilisateur fait « Forcer l'arrêt », l'app ne reçoit plus de broadcasts jusqu'à sa prochaine ouverture. Le rappel revient au prochain lancement si on reprogramme à chaque démarrage (voir les recommandations). Ce point repose sur le comportement général d'Android : je ne l'ai pas vérifié dans une source dédiée pendant cette recherche.

## 6. Précision de l'heure : alarmes exactes ou inexactes

Code (`ExpoSchedulingDelegate.setupAlarm`) :

```kotlin
val canScheduleExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()
when {
  !canScheduleExact -> AlarmManagerCompat.setAndAllowWhileIdle(...)   // inexacte
  alarmClock -> alarmManager.setAlarmClock(...)                         // delivery: 'alarmClock'
  else -> AlarmManagerCompat.setExactAndAllowWhileIdle(...)             // 'bestEffort' par défaut
}
```

- Le manifeste de la bibliothèque **ne déclare pas** `SCHEDULE_EXACT_ALARM`. La doc v58 demande de l'ajouter soi-même pour obtenir une heure exacte. Elle précise aussi qu'Android 14+ la refuse par défaut aux nouvelles installations. On peut la vérifier et la demander avec `getExactAlarmPermissionsAsync()` et `requestExactAlarmPermissionsAsync()`, qui ouvre les réglages « Alarmes et rappels ».
- Doc Android 14 : `SCHEDULE_EXACT_ALARM` « is no longer being pre-granted to most newly installed apps targeting Android 13 and higher ». `USE_EXACT_ALARM` est réservée aux apps de calendrier et de réveil, ce que la politique Google Play impose aussi.
  Source : https://developer.android.com/about/versions/14/changes/schedule-exact-alarms
- **Conclusion pour Culture G** : on garde le comportement par défaut, sans `SCHEDULE_EXACT_ALARM` ni `delivery: 'alarmClock'`. Le rappel passe par `setAndAllowWhileIdle`, il peut avoir quelques minutes de retard (Doze), mais aucune permission spéciale n'est à justifier auprès de Google Play.

## 7. Expo Go et development build

- Doc v58 : « Push notifications (remote notifications) functionality provided by `expo-notifications` is unavailable in Expo Go on Android from SDK 53 … Local notifications (in-app notifications) remain available in Expo Go. »
- `src/index.ts` affiche toujours un avertissement dans Expo Go : « `expo-notifications` functionality is not fully supported in Expo Go … We recommend you instead use a development build ». `DevicePushTokenAutoRegistration.fx.ts` confirme : « Local notifications remain available ».
- CHANGELOG 58.1.7 : corrige un crash `Cannot find native module 'ExpoTopicSubscriptionModule'` à l'import dans Expo Go sur Android. Il faut donc au moins la version 58.1.7, ce que `~58.1.11` garantit.
- Ce qui demande un development build (déduit de la doc, qui parle de « build-time settings ») : icône et couleur de notification, sons personnalisés via le config plugin, ajout de permissions comme `SCHEDULE_EXACT_ALARM`. Dans Expo Go, le comportement dépend du manifeste et du paquet d'Expo Go (nom de l'app, permissions), pas des nôtres. Il ne faut donc pas tester le prompt, le canal ou le redémarrage de manière définitive dans Expo Go. Le projet a déjà `expo-dev-client` : un `eas build --profile development` ou un `npx expo run:android` suffit.

## Recommandations pour l'implémentation

1. `npx expo install expo-notifications`. Ajouter le plugin dans `app.json` seulement si on veut une icône ou une couleur personnalisée.
2. Au premier lancement, ou à l'activation du rappel dans les réglages de l'app, expliquer à quoi sert le rappel, créer le canal `daily-reminder`, puis appeler `requestPermissionsAsync()`.
3. Programmer avec un `identifier` fixe et un déclencheur `DAILY`. Annuler l'ancien rappel avant d'en programmer un nouveau quand l'utilisateur change l'heure.
4. À chaque démarrage de l'app, vérifier avec `getAllScheduledNotificationsAsync()` que le rappel existe, et le reprogrammer sinon. C'est un filet de sécurité pour les cas « Forcer l'arrêt » ou les données effacées.
5. Ne pas demander `SCHEDULE_EXACT_ALARM` : un rappel quotidien de quiz n'a pas besoin d'être exact à la minute.
6. Tester sur un development build, sur un appareil Android 13 ou plus : demande de permission, refus, redémarrage, changement d'heure.

## Sources

- Doc Expo v58, `notifications.mdx` : https://github.com/expo/expo/blob/sdk-58/docs/pages/versions/v58.0.0/sdk/notifications.mdx
- `bundledNativeModules.json` (SDK 58) : https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json
- Code `expo-notifications` 58.1.11 (tarball npm, identique au dossier `packages/expo-notifications` de la branche `sdk-58`) : `src/Notifications.types.ts`, `src/NotificationPermissions.ts`, `src/index.ts`, `android/src/main/AndroidManifest.xml`, `android/.../service/NotificationsService.kt`, `android/.../service/delegates/ExpoSchedulingDelegate.kt`, `android/.../notifications/triggers/NotificationTriggers.kt`, `android/.../permissions/NotificationPermissionsModule.kt`, `CHANGELOG.md`
- Registre npm : https://registry.npmjs.org/expo-notifications
- Android, permission de notification : https://developer.android.com/develop/ui/views/notifications/notification-permission
- Android, programmer des alarmes : https://developer.android.com/develop/background-work/services/alarms/schedule
- Android 14, alarmes exactes refusées par défaut : https://developer.android.com/about/versions/14/changes/schedule-exact-alarms
