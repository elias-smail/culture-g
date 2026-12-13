import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, fonts } from '@/theme';

import { splitBold } from '../queue';

/** Un passage de récit, avec la notion `**en gras**` affichée en jaune (#13). */
export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return (
    <AppText style={style}>
      {splitBold(text).map((part, i) =>
        part.bold ? (
          <AppText key={i} style={styles.notion}>
            {part.text}
          </AppText>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  notion: { fontFamily: fonts.bodyBold, color: colors.sun },
});
