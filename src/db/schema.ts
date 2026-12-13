/**
 * Schéma de la base SQLite locale.
 *
 * On versionne le schéma avec PRAGMA user_version : c'est un entier stocké
 * dans le fichier de la base. Au démarrage, on regarde sa valeur et on applique
 * les migrations manquantes, dans l'ordre. Ajouter une table plus tard =
 * ajouter une entrée à MIGRATIONS, sans jamais modifier les anciennes.
 */
export const MIGRATIONS: string[] = [
  // v1 : contenu + état de révision
  `
  CREATE TABLE stories (
    id     TEXT PRIMARY KEY NOT NULL,
    theme  TEXT NOT NULL,
    title  TEXT NOT NULL,
    body   TEXT NOT NULL
  );

  CREATE TABLE cards (
    id          TEXT PRIMARY KEY NOT NULL,
    theme       TEXT NOT NULL,
    question    TEXT NOT NULL,
    answer      TEXT NOT NULL,
    explanation TEXT,
    story_id    TEXT REFERENCES stories(id)
  );

  -- Une ligne par carte déjà vue : où elle en est dans SM-2.
  CREATE TABLE card_state (
    card_id       TEXT PRIMARY KEY NOT NULL REFERENCES cards(id),
    easiness      REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    repetitions   INTEGER NOT NULL DEFAULT 0,
    due_date      TEXT NOT NULL
  );

  -- Historique de chaque révision (sert aussi à calculer la streak).
  CREATE TABLE review_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id     TEXT NOT NULL REFERENCES cards(id),
    reviewed_at TEXT NOT NULL,
    quality     INTEGER NOT NULL
  );
  `,
];
