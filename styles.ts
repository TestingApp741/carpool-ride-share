import { StyleSheet, Platform, Dimensions } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Base metrics for scaling
const guidelineBaseWidth = 375;
const guidelineBaseHeight = 667;

const scale = (size: number) => (SCREEN_WIDTH / guidelineBaseWidth) * size;
const verticalScale = (size: number) => (SCREEN_HEIGHT / guidelineBaseHeight) * size;
const moderateScale = (size: number, factor = 0.5) => size + (scale(size) - size) * factor;

const colors = {
  primary: '#007AFF',
  secondary: '#5856D6',
  background: '#FFFFFF',
  surface: '#F2F2F7',
  textPrimary: '#1C1C1E',
  textSecondary: '#3A3A3C',
  error: '#FF3B30',
  success: '#34C759',
  border: '#C6C6C8',
  disabled: '#AEAEB2',
};

const fonts = {
  regular: Platform.select({ ios: 'System', android: 'Roboto' }),
  medium: Platform.select({ ios: 'System', android: 'Roboto-Medium' }),
  bold: Platform.select({ ios: 'System', android: 'Roboto-Bold' }),
  sizeSmall: moderateScale(12),
  sizeBase: moderateScale(14),
  sizeLarge: moderateScale(18),
  sizeXLarge: moderateScale(22),
};

const accessibility = {
  minTouchSize: 44,
  minFontSize: 12,
  highContrastText: {
    color: colors.textPrimary,
    fontWeight: '700' as const,
  },
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(12),
  },
  flexRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexColumn: {
    flexDirection: 'column',
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  textPrimary: {
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: fonts.sizeBase,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  textSecondary: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: fonts.sizeSmall,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  textBold: {
    fontFamily: fonts.bold,
    fontWeight: '700',
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
    paddingVertical: moderateScale(12),
    paddingHorizontal: moderateScale(20),
    borderRadius: moderateScale(8),
    minHeight: accessibility.minTouchSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPrimaryText: {
    color: colors.background,
    fontFamily: fonts.medium,
    fontSize: fonts.sizeBase,
    fontWeight: '600',
  },
  inputField: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: moderateScale(6),
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(10),
    fontSize: fonts.sizeBase,
    fontFamily: fonts.regular,
    color: colors.textPrimary,
    minHeight: accessibility.minTouchSize,
  },
  errorText: {
    color: colors.error,
    fontSize: fonts.sizeSmall,
    marginTop: moderateScale(4),
    fontFamily: fonts.regular,
  },
  successText: {
    color: colors.success,
    fontSize: fonts.sizeSmall,
    marginTop: moderateScale(4),
    fontFamily: fonts.regular,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: moderateScale(4),
    elevation: 3,
    marginVertical: moderateScale(8),
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: moderateScale(8),
  },
  accessibleTouchable: {
    minHeight: accessibility.minTouchSize,
    minWidth: accessibility.minTouchSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenTitle: {
    fontSize: fonts.sizeXLarge,
    fontFamily: fonts.bold,
    color: colors.textPrimary,
    marginBottom: moderateScale(12),
  },
  screenSubtitle: {
    fontSize: fonts.sizeLarge,
    fontFamily: fonts.medium,
    color: colors.textSecondary,
    marginBottom: moderateScale(8),
  },
  linkText: {
    color: colors.primary,
    fontSize: fonts.sizeBase,
    fontFamily: fonts.medium,
    textDecorationLine: 'underline',
  },
  disabledButton: {
    backgroundColor: colors.disabled,
    opacity: 0.6,
  },
  // Platform-specific tweaks
  iosShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  androidElevation: {
    elevation: 4,
  },
});

export { styles, colors, fonts, accessibility, scale, verticalScale, moderateScale };