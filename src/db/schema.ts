/**
 * Schéma de la base SQLite locale.
 *
 * On versionne le schéma avec PRAGMA user_version : c'est un entier stocké
 * dans le fichier de la base. Au démarrage, on regarde sa valeur et on applique
 * les migrations manquantes, dans l'ordre. Ajouter une table plus tard =
 * ajouter une entrée à MIGRATIONS, sans jamais modifier les anciennes.
 *
 * Exception décidée en #11 : tant que l'app n'est utilisée par personne pour
 * de vrai, on réécrit directement la v1. Dès qu'une vraie base existe sur un
 * téléphone, cette règle saute et on passe par une v2, v3...
 *
 * Deux familles de tables (#11) :
 *   - le CONTENU (stories, cards) : un catalogue recopié depuis le JSON
 *     embarqué à chaque lancement. On n'y écrit jamais rien d'autre.
 *   - la PROGRESSION (story_reads, card_state, review_log, streak_days) :
 *     ce que l'utilisateur a fait. Une mise à jour du contenu n'y touche
 *     jamais, elle ne fait que pointer vers des id du contenu.
 *
 * Conventions :
 *   - booléens en INTEGER 0/1 (SQLite n'a pas de vrai type booléen) ;
 *   - dates en TEXT : jour local `AAAA-MM-JJ` (voir src/lib/date.ts), ou
 *     instant ISO 8601 complet pour un horodatage ;
 *   - listes (segments, distractors) en TEXT contenant du JSON : on les lit
 *     toujours en entier et on ne cherche jamais dedans en SQL.
 */
export const MIGRATIONS: string[] = [
  // v1 : contenu + progression
  `
  -- ===== CONTENU =====================================================

  -- Un mini-récit (#10). segments = JSON [{ "text": "...", "cardId": "..." }].
  CREATE TABLE stories (
    id          TEXT PRIMARY KEY NOT NULL,
    theme       TEXT NOT NULL CHECK (theme IN ('histoire', 'geo', 'sciences', 'arts')),
    sort_order  INTEGER NOT NULL CHECK (sort_order >= 1),
    title       TEXT NOT NULL,
    segments    TEXT NOT NULL CHECK (json_valid(segments) AND json_type(segments) = 'array'),
    outro       TEXT NOT NULL,
    retired     INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1)),
    UNIQUE (theme, sort_order)
  );

  -- Une carte, toujours introduite par un récit (#4). distractors = JSON ["...", "...", "..."].
  CREATE TABLE cards (
    id           TEXT PRIMARY KEY NOT NULL,
    story_id     TEXT NOT NULL REFERENCES stories(id),
    question     TEXT NOT NULL,
    answer       TEXT NOT NULL,
    distractors  TEXT NOT NULL CHECK (
                   json_valid(distractors)
                   AND json_type(distractors) = 'array'
                   AND json_array_length(distractors) = 3
                 ),
    explanation  TEXT,
    retired      INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
  );
  CREATE INDEX cards_story_id ON cards(story_id);

  -- ===== PROGRESSION =================================================

  -- Récits déjà lus. Sert à trouver le prochain récit d'un thème (plus petit
  -- sort_order absent d'ici) et à reprendre une session : récit lu = direct aux cartes.
  CREATE TABLE story_reads (
    story_id  TEXT PRIMARY KEY NOT NULL REFERENCES stories(id),
    read_on   TEXT NOT NULL CHECK (read_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
  );

  -- Une ligne par carte déjà introduite : où elle en est dans SM-2
  -- (miroir de SrsState dans src/features/srs/sm2.ts).
  CREATE TABLE card_state (
    card_id        TEXT PRIMARY KEY NOT NULL REFERENCES cards(id),
    easiness       REAL NOT NULL DEFAULT 2.5 CHECK (easiness >= 1.3),
    interval_days  INTEGER NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
    repetitions    INTEGER NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
    due_date       TEXT NOT NULL CHECK (due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
  );
  -- « Quelles cartes sont dues aujourd'hui, les plus en retard d'abord ? » (#6)
  CREATE INDEX card_state_due_date ON card_state(due_date);

  -- Historique de CHAQUE réponse, enregistrée tout de suite (#4 : reprise possible).
  --   session_day : jour local où la session a COMMENCÉ (#7 : 23h50 -> 0h05 compte pour la veille)
  --   mode        : 'qcm' ou 'flip' (carte retournée), #5
  --   is_retry    : 1 = repassage d'une carte ratée en fin de session, qui ne compte pas pour SM-2 (#4)
  CREATE TABLE review_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id      TEXT NOT NULL REFERENCES cards(id),
    session_day  TEXT NOT NULL CHECK (session_day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    answered_at  TEXT NOT NULL,
    quality      INTEGER NOT NULL CHECK (quality BETWEEN 0 AND 5),
    mode         TEXT NOT NULL CHECK (mode IN ('qcm', 'flip')),
    is_retry     INTEGER NOT NULL DEFAULT 0 CHECK (is_retry IN (0, 1))
  );
  CREATE INDEX review_log_session_day ON review_log(session_day);
  CREATE INDEX review_log_card_id ON review_log(card_id);

  -- Un jour par ligne : fait (session finie) ou gelé (joker consommé), #7.
  -- Série et record se calculent à partir d'ici, rien d'autre n'est stocké.
  CREATE TABLE streak_days (
    day   TEXT PRIMARY KEY NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    kind  TEXT NOT NULL CHECK (kind IN ('done', 'frozen'))
  );
  `,
];
