/**
 * Thème unique de l'app (#5, #13) : sombre, vert sapin, avec le corail et le
 * jaune de la maquette. Un seul endroit pour les couleurs et les polices :
 * un écran ne devrait jamais écrire « #ff6b4a » en dur, il importe `colors.coral`.
 */

export const colors = {
  /** Fond des écrans. */
  bg: '#0b1f20',
  /** Fond un cran plus sombre (barre du haut, zones secondaires). */
  bgDeep: '#06191a',
  /** Surface d'une carte posée sur le fond. */
  card: '#143536',
  /** Fond doux (barre de progression vide, pastilles). */
  soft: '#123031',
  /** Bordures et « ombres dures » sous les cartes et boutons. */
  line: '#24494a',
  /** Texte principal, un blanc cassé chaud plutôt que du blanc pur (moins agressif sur fond sombre). */
  ink: '#f4efe6',
  /** Texte secondaire. */
  inkSoft: '#b9c7c2',
  /** Texte sombre posé sur du jaune ou du blanc. */
  inkDark: '#14292a',
  /** Vert sapin de la marque (dos de carte, culot de Lumi). */
  pine: '#1f5253',
  pineShadow: '#0e3233',
  deep: '#0f3d3e',
  coral: '#ff6b4a',
  coralShadow: '#c94a2e',
  sun: '#ffc94a',
  mint: '#2fbf8f',
  mintShadow: '#1f8a66',
  orange: '#f29a2e',
  orangeShadow: '#c27618',
} as const;

/**
 * Noms des polices chargées dans src/app/_layout.tsx avec useFonts.
 * Baloo 2 (ronde, épaisse) pour les titres et boutons, Nunito pour le texte.
 * Sur Android, une police custom = un fichier par graisse : on choisit la
 * graisse par le NOM de la police, pas avec fontWeight.
 */
export const fonts = {
  title: 'Baloo2_800ExtraBold',
  titleBold: 'Baloo2_700Bold',
  body: 'Nunito_400Regular',
  bodySemi: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_800ExtraBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 24, pill: 999 } as const;

/** Libellés affichés pour chaque thème. */
export const themeLabels = {
  histoire: 'Histoire',
  geo: 'Géo',
  sciences: 'Sciences',
  arts: 'Arts',
} as const;
