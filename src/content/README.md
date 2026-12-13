# Contenu embarqué

`cards.json` et `stories.json` sont produits par `scripts/generate_content`, puis relus à la main avant d'être commités. Ils sont copiés dans l'app au build.

À **chaque** lancement, `src/db/syncContent.ts` les recopie dans SQLite (upsert de tout le contenu dans une seule transaction, décision #11). Pour corriger ou retirer quelque chose, on modifie le JSON et on publie une nouvelle version de l'app : jamais de suppression, on passe `retired: true`.

Pour l'instant, il n'y a qu'un récit écrit à la main (l'été 1789, `histoire-001`, décision #10) pour avoir de quoi tester. Le vrai contenu arrivera avec le script de génération.

`__fixtures__/exemple-1789.json` est une copie figée de cet exemple, utilisée par les tests TypeScript et Python : elle ne bouge pas quand le vrai contenu change.
