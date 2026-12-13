# Culture G

App mobile de culture générale, 5 à 10 minutes par jour. Chaque session commence par un mini-récit qui introduit 3 à 5 notions, puis enchaîne sur les cartes du jour, planifiées par l'algorithme de répétition espacée SM-2. Quatre thèmes en V1 : histoire, géographie, sciences, arts.

Stack : React Native + Expo (TypeScript), Android d'abord. Base SQLite locale. Contenu généré par un script Python avec l'IA, puis relu.

## Lancer l'app sur ton téléphone Android

Il te faut Node.js 22 ou plus récent (`node -v` pour vérifier) et l'app **Expo Go** installée depuis le Play Store.

```bash
git clone https://github.com/elias-smail/culture-g.git
cd culture-g
npm install          # télécharge les dépendances dans node_modules/
npx expo start       # lance le serveur de développement (Metro)
```

Un QR code s'affiche dans le terminal. Ouvre Expo Go sur ton téléphone, choisis "Scan QR code", et l'app se charge. Le téléphone et l'ordi doivent être sur le même Wi-Fi. Si ça ne passe pas (Wi-Fi d'école ou de résidence qui isole les appareils), lance `npx expo start --tunnel` : la connexion passe alors par internet au lieu du réseau local.

Ensuite, chaque fois que tu enregistres un fichier, l'app se recharge toute seule sur le téléphone (c'est le "Fast Refresh").

Vérifier les types sans lancer l'app : `npm run typecheck`.

Lancer les tests unitaires (Jest, avec le preset `jest-expo`) :

```powershell
npm test                 # lance tous les tests une fois
npm run test:watch       # relance les tests à chaque sauvegarde de fichier
npx jest sm2             # ne lance que les fichiers de test dont le nom contient "sm2"
```

Les tests vivent à côté du code qu'ils testent, dans des dossiers `__tests__/` (par exemple `src/features/srs/__tests__/sm2.test.ts`).

### Si Expo Go affiche "SQLite n'est pas disponible" : le development build

Expo Go est une app précompilée avec une liste fixe de modules natifs, et certaines versions SDK 58 n'embarquent pas SQLite. L'app démarre quand même, mais sans base de données. La solution, c'est un **development build** : ta propre version d'Expo Go, compilée avec exactement les modules natifs du projet. On le compile une fois dans le cloud d'Expo (EAS), et on ne le recompile que lorsqu'on ajoute un module natif.

```bash
npm install -g eas-cli                       # l'outil en ligne de commande d'EAS
eas login                                    # ton compte Expo
eas init                                     # lie le projet à ton compte (ajoute un projectId dans app.json)
eas build --profile development --platform android
```

Le build prend 10 à 20 minutes. À la fin, EAS affiche un lien et un QR code : ouvre-le sur ton téléphone pour installer l'APK (autorise l'installation depuis une source inconnue si Android le demande). Ensuite, lance `npx expo start --tunnel` sur le PC, ouvre l'app "Culture G" installée (pas Expo Go), et elle se connecte au serveur comme Expo Go le ferait, avec le même rechargement automatique.

## Organisation du code

```
src/
  app/                  écrans (Expo Router : un fichier = un écran)
    _layout.tsx         layout racine : ouvre la base SQLite + navigation
    index.tsx           accueil (streak, bouton "Commencer")
    session.tsx         session du jour (récit puis cartes)
    settings.tsx        réglages (heure du rappel)
  features/             la logique métier, sans interface
    srs/sm2.ts          algorithme SM-2
    session/            déroulé d'une session
    streak/             calcul de la streak
  db/                   couche SQLite (schéma, migrations)
  content/              cartes et récits embarqués (JSON)
  components/           composants d'interface réutilisables
  types/                types partagés (Card, Story, Theme)
scripts/
  generate_content/     script Python de génération du contenu
```

L'idée : les écrans (`app/`) affichent, la logique (`features/`) décide, la base (`db/`) stocke. Garder SM-2 dans un fichier sans React permet de le tester tout seul, sans lancer l'app.

## Feuille de route

V1, une PR par étape : SM-2 + tests, contenu (script + 200 cartes + ~40 récits), écran de session, streak, notification quotidienne.

Plus tard : actualité, Supabase pour plusieurs utilisateurs, FSRS, statistiques, motivation et rétention.
