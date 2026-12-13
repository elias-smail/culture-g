import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fonts } from '@/theme';

type Variant = 'title' | 'heading' | 'body' | 'bodyBold' | 'small';

/**
 * Le <Text> de l'app, avec les polices et couleurs du thème. On écrit
 * <AppText variant="title"> au lieu de répéter fontFamily/fontSize partout.
 */
export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  return <Text {...props} style={[styles.base, styles[variant], style]} />;
}

const styles = StyleSheet.create({
  base: { color: colors.ink },
  title: { fontFamily: fonts.title, fontSize: 30, lineHeight: 36 },
  heading: { fontFamily: fonts.titleBold, fontSize: 23, lineHeight: 28 },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 26 },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});
