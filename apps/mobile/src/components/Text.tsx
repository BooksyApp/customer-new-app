import React from 'react';
import { Platform, StyleSheet, Text as RNText, TextProps } from 'react-native';

/** Uppercase with the Azerbaijani rules: i -> İ, ı -> I. CSS / the default `toUpperCase` turn both into a plain I. */
const upAz = (node: React.ReactNode): React.ReactNode =>
  typeof node === 'string' ? node.toLocaleUpperCase('az') : Array.isArray(node) ? node.map((c, i) => (typeof c === 'string' ? c.toLocaleUpperCase('az') : c)) : node;

/** Text with Android includeFontPadding off (matches artifact line boxes) and dynamic type capped at 1.2x. A `textTransform: 'uppercase'` style is applied here, in Azerbaijani. */
export const Text = React.forwardRef<RNText, TextProps>(function Text({ style, maxFontSizeMultiplier = 1.2, children, ...rest }, ref) {
  const upper = StyleSheet.flatten(style)?.textTransform === 'uppercase';
  return (
    <RNText ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={[style, upper ? { textTransform: 'none' } : null, Platform.OS === 'android' ? { includeFontPadding: false } : null]}>
      {upper ? upAz(children) : children}
    </RNText>
  );
});
