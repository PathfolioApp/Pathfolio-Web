import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';

// Canonical brand tokens (kept exported for compatibility)
const forest = Color(0xff264e36);
const forestLight = Color(0xff6ba380);
const paper = Color(0xfffbf9f5);
const border = Color(0xffe8e3d8);
const ink = Color(0xff18201c);
const muted = Color(0xff48544f);

/// Extra spacing at the bottom of primary tab screens so content clears the
/// compact floating glass icon dock.
const double dockClearance = 94;

/// Theme-aware semantic color palette for Pathfolio (Light & Dark).
@immutable
class PathfolioColors extends ThemeExtension<PathfolioColors> {
  const PathfolioColors({
    required this.paper,
    required this.surface,
    required this.subtle,
    required this.tag,
    required this.border,
    required this.borderStrong,
    required this.ink,
    required this.muted,
    required this.faint,
    required this.primary,
    required this.primaryContainer,
    required this.onPrimaryContainer,
    required this.sage,
    required this.dockBackground,
    required this.dockBorder,
    required this.dockShadow,
    required this.success,
    required this.successBg,
    required this.warning,
    required this.warningBg,
    required this.error,
    required this.errorBg,
    required this.heroStart,
    required this.heroEnd,
  });

  final Color paper;
  final Color surface;
  final Color subtle;
  final Color tag;
  final Color border;
  final Color borderStrong;
  final Color ink;
  final Color muted;
  final Color faint;
  final Color primary;
  final Color primaryContainer;
  final Color onPrimaryContainer;
  final Color sage;
  final Color dockBackground;
  final Color dockBorder;
  final Color dockShadow;
  final Color success;
  final Color successBg;
  final Color warning;
  final Color warningBg;
  final Color error;
  final Color errorBg;
  final Color heroStart;
  final Color heroEnd;

  static const light = PathfolioColors(
    paper: Color(0xfffbf9f5),
    surface: Color(0xffffffff),
    subtle: Color(0xfff3efe7),
    tag: Color(0xfff1ece3),
    border: Color(0xffe8e3d8),
    borderStrong: Color(0xffd4cdc0),
    ink: Color(0xff18201c),
    muted: Color(0xff4e5b55),
    faint: Color(0xff6b7771),
    primary: Color(0xff264e36),
    primaryContainer: Color(0xffdce8df),
    onPrimaryContainer: Color(0xff1b3a28),
    sage: Color(0xff4a7a5d),
    dockBackground: Color(0xccfbf9f5),
    dockBorder: Color(0xb3ffffff),
    dockShadow: Color(0x1f18201c),
    success: Color(0xff256a41),
    successBg: Color(0xffeaf6ed),
    warning: Color(0xff945700),
    warningBg: Color(0xfffcf3e5),
    error: Color(0xffa83232),
    errorBg: Color(0xfffdf0f0),
    heroStart: Color(0xff1c3d29),
    heroEnd: Color(0xff386449),
  );

  static const dark = PathfolioColors(
    paper: Color(0xff0e1411),
    surface: Color(0xff161e1a),
    subtle: Color(0xff1c2621),
    tag: Color(0xff222e28),
    border: Color(0xff26332c),
    borderStrong: Color(0xff35463d),
    ink: Color(0xfff0ece3),
    muted: Color(0xffa7b4ac),
    faint: Color(0xff7d8a83),
    primary: Color(0xff6ca682),
    primaryContainer: Color(0xff1f3a2c),
    onPrimaryContainer: Color(0xffcde5d5),
    sage: Color(0xff84b898),
    dockBackground: Color(0xc8161e1a),
    dockBorder: Color(0x26ffffff),
    dockShadow: Color(0x55000000),
    success: Color(0xff6bc48d),
    successBg: Color(0xff162c20),
    warning: Color(0xffe7ad56),
    warningBg: Color(0xff2c2214),
    error: Color(0xffe67b7b),
    errorBg: Color(0xff2d1818),
    heroStart: Color(0xff1a3625),
    heroEnd: Color(0xff2b543c),
  );

  @override
  PathfolioColors copyWith({
    Color? paper,
    Color? surface,
    Color? subtle,
    Color? tag,
    Color? border,
    Color? borderStrong,
    Color? ink,
    Color? muted,
    Color? faint,
    Color? primary,
    Color? primaryContainer,
    Color? onPrimaryContainer,
    Color? sage,
    Color? dockBackground,
    Color? dockBorder,
    Color? dockShadow,
    Color? success,
    Color? successBg,
    Color? warning,
    Color? warningBg,
    Color? error,
    Color? errorBg,
    Color? heroStart,
    Color? heroEnd,
  }) => PathfolioColors(
    paper: paper ?? this.paper,
    surface: surface ?? this.surface,
    subtle: subtle ?? this.subtle,
    tag: tag ?? this.tag,
    border: border ?? this.border,
    borderStrong: borderStrong ?? this.borderStrong,
    ink: ink ?? this.ink,
    muted: muted ?? this.muted,
    faint: faint ?? this.faint,
    primary: primary ?? this.primary,
    primaryContainer: primaryContainer ?? this.primaryContainer,
    onPrimaryContainer: onPrimaryContainer ?? this.onPrimaryContainer,
    sage: sage ?? this.sage,
    dockBackground: dockBackground ?? this.dockBackground,
    dockBorder: dockBorder ?? this.dockBorder,
    dockShadow: dockShadow ?? this.dockShadow,
    success: success ?? this.success,
    successBg: successBg ?? this.successBg,
    warning: warning ?? this.warning,
    warningBg: warningBg ?? this.warningBg,
    error: error ?? this.error,
    errorBg: errorBg ?? this.errorBg,
    heroStart: heroStart ?? this.heroStart,
    heroEnd: heroEnd ?? this.heroEnd,
  );

  @override
  PathfolioColors lerp(covariant PathfolioColors? other, double t) {
    if (other == null) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return PathfolioColors(
      paper: l(paper, other.paper),
      surface: l(surface, other.surface),
      subtle: l(subtle, other.subtle),
      tag: l(tag, other.tag),
      border: l(border, other.border),
      borderStrong: l(borderStrong, other.borderStrong),
      ink: l(ink, other.ink),
      muted: l(muted, other.muted),
      faint: l(faint, other.faint),
      primary: l(primary, other.primary),
      primaryContainer: l(primaryContainer, other.primaryContainer),
      onPrimaryContainer: l(onPrimaryContainer, other.onPrimaryContainer),
      sage: l(sage, other.sage),
      dockBackground: l(dockBackground, other.dockBackground),
      dockBorder: l(dockBorder, other.dockBorder),
      dockShadow: l(dockShadow, other.dockShadow),
      success: l(success, other.success),
      successBg: l(successBg, other.successBg),
      warning: l(warning, other.warning),
      warningBg: l(warningBg, other.warningBg),
      error: l(error, other.error),
      errorBg: l(errorBg, other.errorBg),
      heroStart: l(heroStart, other.heroStart),
      heroEnd: l(heroEnd, other.heroEnd),
    );
  }
}

/// Shorthand accessor for semantic Pathfolio colors from any BuildContext.
PathfolioColors pfColors(BuildContext context) =>
    Theme.of(context).extension<PathfolioColors>() ?? PathfolioColors.light;

/// Curated editorial accent palettes supported in both Light and Dark modes.
enum PathfolioAccentTheme {
  forest('Forest', Color(0xff264e36), Color(0xff6ca682)),
  monochrome('Monochrome', Color(0xff161616), Color(0xffe4e4e4)),
  midnight('Midnight', Color(0xff274264), Color(0xff84a9d8)),
  espresso('Espresso', Color(0xff5c3d2e), Color(0xffcfa182));

  const PathfolioAccentTheme(this.label, this.lightSwatch, this.darkSwatch);
  final String label;
  final Color lightSwatch;
  final Color darkSwatch;
}

/// Persists Light / Dark / System brightness and editorial color theme.
class ThemeController extends ChangeNotifier {
  ThemeController({
    FlutterSecureStorage? storage,
    ThemeMode initial = ThemeMode.system,
    PathfolioAccentTheme initialAccent = PathfolioAccentTheme.forest,
  }) : _storage = storage ?? const FlutterSecureStorage(),
       _mode = initial,
       _accent = initialAccent;

  static const storageKey = 'pathfolio.theme_mode';
  static const accentKey = 'pathfolio.theme_accent';
  final FlutterSecureStorage _storage;
  ThemeMode _mode;
  PathfolioAccentTheme _accent;

  ThemeMode get mode => _mode;
  PathfolioAccentTheme get accent => _accent;

  bool isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  Future<void> restore() async {
    try {
      final saved = await _storage.read(key: storageKey);
      if (saved == 'light') {
        _mode = ThemeMode.light;
      } else if (saved == 'dark') {
        _mode = ThemeMode.dark;
      } else if (saved == 'system') {
        _mode = ThemeMode.system;
      }
      final savedAccent = await _storage.read(key: accentKey);
      if (savedAccent != null) {
        _accent = PathfolioAccentTheme.values.firstWhere(
          (t) => t.name == savedAccent,
          orElse: () => PathfolioAccentTheme.forest,
        );
      }
      notifyListeners();
    } catch (_) {
      // Ignore storage read errors in constrained environments.
    }
  }

  Future<void> setMode(ThemeMode next) async {
    if (_mode == next) return;
    _mode = next;
    notifyListeners();
    try {
      await _storage.write(key: storageKey, value: next.name);
    } catch (_) {
      // Ignore storage write errors.
    }
  }

  Future<void> setAccent(PathfolioAccentTheme next) async {
    if (_accent == next) return;
    _accent = next;
    notifyListeners();
    try {
      await _storage.write(key: accentKey, value: next.name);
    } catch (_) {
      // Ignore storage write errors.
    }
  }

  Future<void> toggleBrightness(BuildContext context) {
    final currentlyDark = isDark(context);
    return setMode(currentlyDark ? ThemeMode.light : ThemeMode.dark);
  }
}

/// Inherited scope exposing [ThemeController] down the widget tree.
class ThemeScope extends InheritedNotifier<ThemeController> {
  const ThemeScope({
    super.key,
    required ThemeController controller,
    required super.child,
  }) : super(notifier: controller);

  static ThemeController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ThemeScope>()?.notifier;
}

PathfolioColors _paletteFor(Brightness brightness, PathfolioAccentTheme accent) {
  final isDark = brightness == Brightness.dark;
  final base = isDark ? PathfolioColors.dark : PathfolioColors.light;
  return switch (accent) {
    PathfolioAccentTheme.forest => base,
    PathfolioAccentTheme.monochrome => isDark
        ? base.copyWith(
            paper: const Color(0xff0b0b0b),
            surface: const Color(0xff141414),
            subtle: const Color(0xff1d1d1d),
            tag: const Color(0xff232323),
            border: const Color(0xff2b2b2b),
            borderStrong: const Color(0xff3e3e3e),
            ink: const Color(0xfff5f5f5),
            muted: const Color(0xffb5b5b5),
            faint: const Color(0xff808080),
            primary: const Color(0xffe4e4e4),
            primaryContainer: const Color(0xff2a2a2a),
            onPrimaryContainer: const Color(0xfff5f5f5),
            sage: const Color(0xffa3a3a3),
            heroStart: const Color(0xff161616),
            heroEnd: const Color(0xff2e2e2e),
          )
        : base.copyWith(
            paper: const Color(0xfff8f8f7),
            surface: const Color(0xffffffff),
            subtle: const Color(0xfff0f0ee),
            tag: const Color(0xffebebea),
            border: const Color(0xffe2e2e0),
            borderStrong: const Color(0xffcfcfcc),
            ink: const Color(0xff111111),
            muted: const Color(0xff4d4d4d),
            faint: const Color(0xff707070),
            primary: const Color(0xff161616),
            primaryContainer: const Color(0xffe5e5e3),
            onPrimaryContainer: const Color(0xff111111),
            sage: const Color(0xff525252),
            heroStart: const Color(0xff141414),
            heroEnd: const Color(0xff333333),
          ),
    PathfolioAccentTheme.midnight => isDark
        ? base.copyWith(
            paper: const Color(0xff0d121a),
            surface: const Color(0xff141c27),
            subtle: const Color(0xff1b2533),
            tag: const Color(0xff222e40),
            border: const Color(0xff273549),
            borderStrong: const Color(0xff364964),
            ink: const Color(0xffedf1f7),
            muted: const Color(0xffa3b2c6),
            faint: const Color(0xff78889e),
            primary: const Color(0xff84a9d8),
            primaryContainer: const Color(0xff1e314a),
            onPrimaryContainer: const Color(0xffd2e2f7),
            sage: const Color(0xff92b4de),
            heroStart: const Color(0xff182a42),
            heroEnd: const Color(0xff28456b),
          )
        : base.copyWith(
            paper: const Color(0xfff7f9fc),
            surface: const Color(0xffffffff),
            subtle: const Color(0xffeef2f8),
            tag: const Color(0xffe9eef5),
            border: const Color(0xffdde4ee),
            borderStrong: const Color(0xffc9d3e1),
            ink: const Color(0xff152030),
            muted: const Color(0xff495970),
            faint: const Color(0xff6b7a8f),
            primary: const Color(0xff274264),
            primaryContainer: const Color(0xffdce6f4),
            onPrimaryContainer: const Color(0xff1a2f4a),
            sage: const Color(0xff4a6a91),
            heroStart: const Color(0xff1b314d),
            heroEnd: const Color(0xff355780),
          ),
    PathfolioAccentTheme.espresso => isDark
        ? base.copyWith(
            paper: const Color(0xff14100d),
            surface: const Color(0xff1d1713),
            subtle: const Color(0xff261f19),
            tag: const Color(0xff2f261f),
            border: const Color(0xff382d25),
            borderStrong: const Color(0xff4c3d32),
            ink: const Color(0xfff5efe8),
            muted: const Color(0xffb8a99a),
            faint: const Color(0xff8a7b6d),
            primary: const Color(0xffcfa182),
            primaryContainer: const Color(0xff3a281d),
            onPrimaryContainer: const Color(0xfff0d9c9),
            sage: const Color(0xffd4ae92),
            heroStart: const Color(0xff332118),
            heroEnd: const Color(0xff5a3c2c),
          )
        : base.copyWith(
            paper: const Color(0xfffcf9f4),
            surface: const Color(0xffffffff),
            subtle: const Color(0xfff5eee6),
            tag: const Color(0xfff0e8de),
            border: const Color(0xffe6ddd2),
            borderStrong: const Color(0xffd4c8ba),
            ink: const Color(0xff261b14),
            muted: const Color(0xff5c4b40),
            faint: const Color(0xff7d6c61),
            primary: const Color(0xff5c3d2e),
            primaryContainer: const Color(0xffeee0d3),
            onPrimaryContainer: const Color(0xff3b2419),
            sage: const Color(0xff845f4b),
            heroStart: const Color(0xff422a1e),
            heroEnd: const Color(0xff6f4b38),
          ),
  };
}

ThemeData pathfolioTheme([
  Brightness brightness = Brightness.light,
  PathfolioAccentTheme accent = PathfolioAccentTheme.forest,
]) {
  final isDark = brightness == Brightness.dark;
  final palette = _paletteFor(brightness, accent);
  final colorScheme = ColorScheme(
    brightness: brightness,
    primary: palette.primary,
    onPrimary: isDark ? const Color(0xff101211) : Colors.white,
    primaryContainer: palette.primaryContainer,
    onPrimaryContainer: palette.onPrimaryContainer,
    secondary: palette.sage,
    onSecondary: isDark ? const Color(0xff101211) : Colors.white,
    secondaryContainer: palette.subtle,
    onSecondaryContainer: palette.ink,
    surface: palette.surface,
    onSurface: palette.ink,
    surfaceContainerHighest: palette.subtle,
    onSurfaceVariant: palette.muted,
    outline: palette.borderStrong,
    outlineVariant: palette.border,
    error: palette.error,
    onError: isDark ? const Color(0xff2b0c0c) : Colors.white,
    errorContainer: palette.errorBg,
    onErrorContainer: palette.error,
  );

  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: 'Inter',
    colorScheme: colorScheme,
    scaffoldBackgroundColor: palette.paper,
    extensions: [palette],
    dividerColor: palette.border,
    splashFactory: InkSparkle.splashFactory,
  );

  return base.copyWith(
    appBarTheme: AppBarTheme(
      backgroundColor: palette.paper.withValues(alpha: 0.94),
      foregroundColor: palette.ink,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 16,
        fontWeight: FontWeight.w600,
        color: palette.ink,
      ),
    ),
    textTheme: base.textTheme.copyWith(
      headlineLarge: TextStyle(
        fontFamily: 'Newsreader',
        fontSize: 27,
        fontWeight: FontWeight.w500,
        height: 1.15,
        letterSpacing: -0.3,
        color: palette.ink,
      ),
      headlineMedium: TextStyle(
        fontFamily: 'Newsreader',
        fontSize: 22,
        fontWeight: FontWeight.w500,
        height: 1.18,
        letterSpacing: -0.2,
        color: palette.ink,
      ),
      headlineSmall: TextStyle(
        fontFamily: 'Newsreader',
        fontSize: 18,
        fontWeight: FontWeight.w500,
        height: 1.22,
        color: palette.ink,
      ),
      titleLarge: TextStyle(
        fontFamily: 'Inter',
        fontSize: 17,
        fontWeight: FontWeight.w600,
        height: 1.25,
        color: palette.ink,
      ),
      titleMedium: TextStyle(
        fontFamily: 'Inter',
        fontSize: 14.5,
        fontWeight: FontWeight.w600,
        height: 1.3,
        color: palette.ink,
      ),
      titleSmall: TextStyle(
        fontFamily: 'Inter',
        fontSize: 13,
        fontWeight: FontWeight.w600,
        height: 1.3,
        color: palette.ink,
      ),
      bodyLarge: TextStyle(
        fontFamily: 'Inter',
        fontSize: 14.5,
        height: 1.45,
        color: palette.ink,
      ),
      bodyMedium: TextStyle(
        fontFamily: 'Inter',
        fontSize: 13,
        height: 1.45,
        color: palette.muted,
      ),
      bodySmall: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12,
        height: 1.35,
        color: palette.faint,
      ),
      labelLarge: TextStyle(
        fontFamily: 'Inter',
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: palette.ink,
      ),
      labelMedium: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12,
        fontWeight: FontWeight.w600,
        color: palette.muted,
      ),
      labelSmall: TextStyle(
        fontFamily: 'Inter',
        fontSize: 11,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.1,
        color: palette.faint,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: palette.surface,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      labelStyle: TextStyle(fontSize: 13, color: palette.muted),
      hintStyle: TextStyle(fontSize: 13, color: palette.faint),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: palette.borderStrong),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: palette.borderStrong),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: colorScheme.primary, width: 1.5),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: palette.error),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 44),
        tapTargetSize: MaterialTapTargetSize.padded,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(
          fontFamily: 'Inter',
          fontSize: 13.5,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 44),
        tapTargetSize: MaterialTapTargetSize.padded,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        side: BorderSide(color: palette.borderStrong),
        foregroundColor: palette.ink,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(
          fontFamily: 'Inter',
          fontSize: 13,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 42),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(
          fontFamily: 'Inter',
          fontSize: 13,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(
      backgroundColor: palette.tag,
      selectedColor: palette.primaryContainer,
      side: BorderSide(color: palette.border),
      shape: const StadiumBorder(),
      labelStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12.5,
        fontWeight: FontWeight.w600,
        color: palette.ink,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: palette.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      backgroundColor: isDark ? const Color(0xff26332c) : const Color(0xff1e2a24),
      contentTextStyle: const TextStyle(
        fontFamily: 'Inter',
        fontSize: 13,
        color: Colors.white,
      ),
    ),
    dividerTheme: DividerThemeData(
      color: palette.border,
      thickness: 1,
      space: 1,
    ),
    listTileTheme: ListTileThemeData(
      iconColor: palette.muted,
      titleTextStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: palette.ink,
      ),
      subtitleTextStyle: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12.5,
        color: palette.muted,
      ),
      minVerticalPadding: 10,
      dense: true,
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: colorScheme.primary,
      linearTrackColor: palette.subtle,
    ),
  );
}

ThemeData pathfolioDarkTheme([
  PathfolioAccentTheme accent = PathfolioAccentTheme.forest,
]) => pathfolioTheme(Brightness.dark, accent);

/// Time-aware friendly greeting for the Home screen.
String greetingForNow([DateTime? now]) {
  final hour = (now ?? DateTime.now()).hour;
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/// Smooth fade transition route used consistently across the entire app.
Route<T> fadeRoute<T>(Widget child) => PageRouteBuilder<T>(
  pageBuilder: (context, animation, secondaryAnimation) => child,
  transitionDuration: const Duration(milliseconds: 220),
  reverseTransitionDuration: const Duration(milliseconds: 180),
  transitionsBuilder: (context, animation, secondaryAnimation, page) =>
      FadeTransition(
        opacity: CurvedAnimation(parent: animation, curve: Curves.easeOutCubic),
        child: page,
      ),
);

Future<T?> openPage<T>(BuildContext context, Widget child) =>
    Navigator.of(context).push<T>(fadeRoute<T>(child));

Future<void> external(String value) async {
  final link = Uri.tryParse(value);
  if (link == null ||
      link.scheme != 'https' ||
      link.host.isEmpty ||
      !await launchUrl(link, mode: LaunchMode.externalApplication)) {
    throw const ApiException('This link could not be opened.');
  }
}

Future<void> copyText(BuildContext context, String value, String label) async {
  await Clipboard.setData(ClipboardData(text: value));
  if (context.mounted) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('$label copied to clipboard.')));
  }
}

Future<bool> confirm(
  BuildContext context,
  String title,
  String detail, {
  String confirmLabel = 'Confirm',
  bool destructive = false,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (dialog) {
        final c = pfColors(dialog);
        return AlertDialog(
          title: Text(title, style: Theme.of(dialog).textTheme.titleLarge),
          content: Text(detail, style: Theme.of(dialog).textTheme.bodyMedium),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              style: destructive
                  ? FilledButton.styleFrom(
                      backgroundColor: c.error,
                      foregroundColor: Colors.white,
                    )
                  : null,
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(confirmLabel),
            ),
          ],
        );
      },
    ) ??
    false;

/// Destination descriptor for [FloatingGlassDock].
class DockItem {
  const DockItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
  });
  final IconData icon;
  final IconData selectedIcon;
  final String label;
}

/// Compact icon-only floating bottom navigation dock with subtle glassmorphism.
class FloatingGlassDock extends StatelessWidget {
  const FloatingGlassDock({
    super.key,
    required this.selectedIndex,
    required this.onSelected,
    required this.items,
  });

  final int selectedIndex;
  final ValueChanged<int> onSelected;
  final List<DockItem> items;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 14),
        child: Center(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 300),
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                boxShadow: [
                  BoxShadow(
                    color: c.dockShadow,
                    blurRadius: 28,
                    offset: const Offset(0, 10),
                  ),
                  BoxShadow(
                    color: c.dockShadow.withValues(alpha: isDark ? 0.3 : 0.08),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(28),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
                  child: Container(
                    height: 54,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: isDark
                            ? [
                                const Color(0xb81e2823),
                                const Color(0xa6131a17),
                              ]
                            : [
                                const Color(0xc7ffffff),
                                const Color(0xb0f5f2eb),
                              ],
                      ),
                      borderRadius: BorderRadius.circular(28),
                      border: Border.all(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.14)
                            : Colors.white.withValues(alpha: 0.82),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      children: [
                        for (var i = 0; i < items.length; i++)
                          Expanded(
                            child: _DockButton(
                              item: items[i],
                              selected: i == selectedIndex,
                              onTap: () => onSelected(i),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DockButton extends StatelessWidget {
  const _DockButton({
    required this.item,
    required this.selected,
    required this.onTap,
  });

  final DockItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final activeColor = c.onPrimaryContainer;
    final inactiveColor = c.muted;
    return Semantics(
      selected: selected,
      button: true,
      label: item.label,
      child: Tooltip(
        message: item.label,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(22),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected
                    ? c.primaryContainer.withValues(alpha: 0.88)
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(22),
              ),
              child: AnimatedScale(
                scale: selected ? 1.08 : 1.0,
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOutCubic,
                child: Icon(
                  selected ? item.selectedIcon : item.icon,
                  size: 22,
                  color: selected ? activeColor : inactiveColor,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Theme-aware rounded editorial card.
class Surface extends StatelessWidget {
  const Surface({
    super.key,
    this.title,
    this.subtitle,
    this.trailing,
    this.padding = const EdgeInsets.all(14),
    this.margin = const EdgeInsets.only(bottom: 10),
    this.color,
    required this.children,
  });

  final String? title;
  final String? subtitle;
  final Widget? trailing;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;
  final Color? color;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return Container(
      padding: padding,
      margin: margin,
      decoration: BoxDecoration(
        color: color ?? c.surface,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title!,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      if (subtitle != null) ...[
                        const SizedBox(height: 1),
                        Text(
                          subtitle!,
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ],
                  ),
                ),
                ?trailing,
              ],
            ),
            const SizedBox(height: 10),
          ],
          ...children,
        ],
      ),
    );
  }
}

/// Compact grouped section card with automatic hairline dividers between rows.
class SectionGroup extends StatelessWidget {
  const SectionGroup({super.key, this.title, required this.children});
  final String? title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final visible = children;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 6, 4, 6),
            child: Text(
              title!.toUpperCase(),
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                letterSpacing: 0.7,
                color: c.faint,
              ),
            ),
          ),
        Container(
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            color: c.surface,
            border: Border.all(color: c.border),
            borderRadius: BorderRadius.circular(16),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              for (var i = 0; i < visible.length; i++) ...[
                if (i > 0)
                  Divider(height: 1, indent: 52, endIndent: 14, color: c.border),
                visible[i],
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// Sleek compact row inside a [SectionGroup].
class SectionRow extends StatelessWidget {
  const SectionRow({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.badge,
    this.trailing,
    this.iconColor,
    this.destructive = false,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final String? badge;
  final Widget? trailing;
  final Color? iconColor;
  final bool destructive;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final tint = destructive ? c.error : (iconColor ?? c.primary);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          child: Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: tint.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Icon(icon, size: 17, color: tint),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                        color: destructive ? c.error : c.ink,
                      ),
                    ),
                    if (subtitle != null && subtitle!.isNotEmpty) ...[
                      const SizedBox(height: 1),
                      Text(
                        subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 12,
                          color: c.muted,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (badge != null) ...[
                const SizedBox(width: 8),
                StatusBadge(badge!, tone: BadgeTone.neutral),
              ],
              if (trailing != null)
                trailing!
              else if (onTap != null)
                Icon(Icons.chevron_right_rounded, size: 19, color: c.faint),
            ],
          ),
        ),
      ),
    );
  }
}

enum BadgeTone { neutral, primary, success, warning, error }

/// Small crisp pill badge for status, eligibility, counts, or categories.
class StatusBadge extends StatelessWidget {
  const StatusBadge(
    this.text, {
    super.key,
    this.tone = BadgeTone.neutral,
    this.icon,
  });

  final String text;
  final BadgeTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final (bg, fg) = switch (tone) {
      BadgeTone.primary => (c.primaryContainer, c.onPrimaryContainer),
      BadgeTone.success => (c.successBg, c.success),
      BadgeTone.warning => (c.warningBg, c.warning),
      BadgeTone.error => (c.errorBg, c.error),
      BadgeTone.neutral => (c.tag, c.muted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: fg),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'Inter',
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: fg,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Friendly empty state card with icon, title, description, and optional CTA.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: c.surface,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: c.subtle,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, size: 22, color: c.muted),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          if (subtitle != null) ...[
            const SizedBox(height: 4),
            Text(
              subtitle!,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 14),
            FilledButton.tonal(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ],
      ),
    );
  }
}

/// Horizontally scrollable filter pills that never wrap awkwardly.
class FilterPillBar extends StatelessWidget {
  const FilterPillBar({
    super.key,
    required this.options,
    required this.selected,
    required this.onSelected,
  });

  final Map<String, String> options;
  final String selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        itemCount: options.length,
        separatorBuilder: (_, _) => const SizedBox(width: 6),
        itemBuilder: (context, index) {
          final entry = options.entries.elementAt(index);
          final isSelected = entry.key == selected;
          return Material(
            color: isSelected ? c.primaryContainer : c.surface,
            shape: StadiumBorder(
              side: BorderSide(
                color: isSelected
                    ? c.primary.withValues(alpha: 0.35)
                    : c.border,
              ),
            ),
            child: InkWell(
              customBorder: const StadiumBorder(),
              onTap: () => onSelected(entry.key),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 13),
                child: Center(
                  child: Text(
                    entry.value,
                    maxLines: 1,
                    style: TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: isSelected ? c.onPrimaryContainer : c.muted,
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Compact editorial color palette switcher (Forest / Monochrome / Midnight / Espresso).
class AccentThemePicker extends StatelessWidget {
  const AccentThemePicker({super.key, required this.controller});
  final ThemeController controller;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      final c = pfColors(context);
      final isDark = Theme.of(context).brightness == Brightness.dark;
      return Wrap(
        spacing: 6,
        runSpacing: 6,
        children: [
          for (final theme in PathfolioAccentTheme.values)
            InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => controller.setAccent(theme),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                decoration: BoxDecoration(
                  color: controller.accent == theme
                      ? c.primaryContainer
                      : c.subtle,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: controller.accent == theme
                        ? c.primary.withValues(alpha: 0.45)
                        : c.border,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 12,
                      height: 12,
                      decoration: BoxDecoration(
                        color: isDark ? theme.darkSwatch : theme.lightSwatch,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: c.ink.withValues(alpha: 0.2),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      theme.label,
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: controller.accent == theme
                            ? c.onPrimaryContainer
                            : c.muted,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    },
  );
}

/// Compact segmented theme switcher (System / Light / Dark).
class ThemeModePicker extends StatelessWidget {
  const ThemeModePicker({super.key, required this.controller});
  final ThemeController controller;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      final c = pfColors(context);
      final modes = [
        (ThemeMode.system, 'System', Icons.brightness_auto_outlined),
        (ThemeMode.light, 'Light', Icons.light_mode_outlined),
        (ThemeMode.dark, 'Dark', Icons.dark_mode_outlined),
      ];
      return Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: c.subtle,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: c.border),
        ),
        child: Row(
          children: [
            for (final (mode, text, icon) in modes)
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(9),
                  onTap: () => controller.setMode(mode),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(
                      color: controller.mode == mode
                          ? c.surface
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(9),
                      boxShadow: controller.mode == mode
                          ? [
                              BoxShadow(
                                color: c.dockShadow.withValues(alpha: 0.08),
                                blurRadius: 4,
                                offset: const Offset(0, 1),
                              ),
                            ]
                          : null,
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          icon,
                          size: 14,
                          color: controller.mode == mode ? c.ink : c.muted,
                        ),
                        const SizedBox(width: 5),
                        Text(
                          text,
                          style: TextStyle(
                            fontFamily: 'Inter',
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: controller.mode == mode ? c.ink : c.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      );
    },
  );
}

class Screen extends StatelessWidget {
  const Screen({
    super.key,
    required this.title,
    required this.children,
    this.subtitle,
    this.headerTrailing,
    this.refresh,
    this.nested = true,
    this.actions,
  });

  final String title;
  final String? subtitle;
  final Widget? headerTrailing;
  final List<Widget> children;
  final Future<void> Function()? refresh;
  final bool nested;
  final List<Widget>? actions;

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        16,
        nested ? 8 : 6,
        16,
        nested ? 28 : dockClearance,
      ),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Theme.of(context).textTheme.headlineLarge),
                  if (subtitle != null) ...[
                    const SizedBox(height: 3),
                    Text(
                      subtitle!,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ],
              ),
            ),
            ?headerTrailing,
          ],
        ),
        const SizedBox(height: 14),
        ...children,
      ],
    );
    final content = refresh == null
        ? list
        : RefreshIndicator(onRefresh: refresh!, child: list);
    return nested
        ? Scaffold(
            appBar: AppBar(actions: actions),
            body: SafeArea(top: false, child: content),
          )
        : content;
  }
}

class Problem extends StatelessWidget {
  const Problem(this.error, {super.key, this.retry});
  final Object error;
  final VoidCallback? retry;
  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return Surface(
      color: c.errorBg,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.error_outline_rounded, size: 18, color: c.error),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                error.toString(),
                style: TextStyle(fontSize: 13, color: c.error),
              ),
            ),
          ],
        ),
        if (retry != null)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(onPressed: retry, child: const Text('Try again')),
          ),
      ],
    );
  }
}

class RemoteScreen extends StatefulWidget {
  const RemoteScreen({
    super.key,
    required this.title,
    required this.load,
    required this.content,
    this.nested = true,
    this.subtitle,
    this.headerTrailing,
    this.actions,
  });

  final String title;
  final String? subtitle;
  final Widget? headerTrailing;
  final Future<Object?> Function() load;
  final List<Widget> Function(Object? data, Future<void> Function() refresh)
  content;
  final bool nested;
  final List<Widget>? actions;

  @override
  State<RemoteScreen> createState() => _RemoteScreenState();
}

class _RemoteScreenState extends State<RemoteScreen> {
  Object? _data;
  Object? _error;
  bool _loading = true;
  int _revision = 0;

  @override
  void initState() {
    super.initState();
    refresh();
  }

  Future<void> refresh() async {
    final revision = ++_revision;
    try {
      final result = await widget.load();
      if (!mounted || revision != _revision) return;
      setState(() {
        _data = result;
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted || revision != _revision) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Screen(
    title: widget.title,
    subtitle: widget.subtitle,
    headerTrailing: widget.headerTrailing,
    nested: widget.nested,
    actions: widget.actions,
    refresh: refresh,
    children: [
      if (_loading)
        const Padding(
          padding: EdgeInsets.only(bottom: 12),
          child: ClipRRect(
            borderRadius: BorderRadius.all(Radius.circular(4)),
            child: LinearProgressIndicator(minHeight: 3),
          ),
        ),
      if (_error != null) Problem(_error!, retry: refresh),
      if (!_loading && (_error == null || _data != null))
        ...widget.content(_data, refresh),
    ],
  );
}

class ActionButton extends StatefulWidget {
  const ActionButton(
    this.text,
    this.action, {
    super.key,
    this.primary = false,
    this.icon,
    this.destructive = false,
  });
  final String text;
  final Future<void> Function() action;
  final bool primary;
  final IconData? icon;
  final bool destructive;
  @override
  State<ActionButton> createState() => _ActionButtonState();
}

class _ActionButtonState extends State<ActionButton> {
  bool _busy = false;
  Future<void> _run() async {
    setState(() => _busy = true);
    try {
      await widget.action();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final icon = _busy
        ? const SizedBox.square(
            dimension: 15,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        : widget.icon == null
        ? null
        : Icon(widget.icon, size: 17);
    final child = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[icon, const SizedBox(width: 6)],
        Flexible(
          child: Text(
            widget.text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
    if (widget.primary) {
      return FilledButton(
        style: widget.destructive
            ? FilledButton.styleFrom(
                backgroundColor: c.error,
                foregroundColor: Colors.white,
              )
            : null,
        onPressed: _busy ? null : _run,
        child: child,
      );
    }
    return OutlinedButton(
      style: widget.destructive
          ? OutlinedButton.styleFrom(
              foregroundColor: c.error,
              side: BorderSide(color: c.error.withValues(alpha: 0.4)),
            )
          : null,
      onPressed: _busy ? null : _run,
      child: child,
    );
  }
}

class ActionRow extends StatelessWidget {
  const ActionRow(this.children, {super.key});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 10),
    child: Wrap(spacing: 8, runSpacing: 8, children: children),
  );
}

class FieldSpec {
  const FieldSpec(
    this.key,
    this.title, {
    this.required = false,
    this.secret = false,
    this.lines = 1,
    this.type,
    this.options = const {},
    this.toggle = false,
    this.min = 0,
    this.hint,
  });
  final String key;
  final String title;
  final bool required;
  final bool secret;
  final int lines;
  final TextInputType? type;
  final Map<String, String> options;
  final bool toggle;
  final int min;
  final String? hint;
}

class Editor extends StatefulWidget {
  const Editor({
    super.key,
    required this.fields,
    required this.submit,
    this.initial = const {},
    this.button = 'Save changes',
  });
  final List<FieldSpec> fields;
  final Json initial;
  final String button;
  final Future<void> Function(Json) submit;

  @override
  State<Editor> createState() => _EditorState();
}

class _EditorState extends State<Editor> {
  final form = GlobalKey<FormState>();
  late final Json values = {...widget.initial};
  final Set<String> revealed = {};
  bool busy = false;
  Object? error;

  Future<void> save() async {
    if (!form.currentState!.validate()) return;
    form.currentState!.save();
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.submit({
        for (final field in widget.fields)
          field.key: values[field.key] ?? (field.toggle ? false : ''),
      });
    } catch (failure) {
      if (mounted) setState(() => error = failure);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String? validate(FieldSpec field, String? value) {
    final input = value?.trim() ?? '';
    if (field.required && input.isEmpty) {
      return 'Enter ${field.title.toLowerCase()}.';
    }
    if (input.isNotEmpty && input.length < field.min) {
      return 'Use at least ${field.min} characters.';
    }
    if (field.type == TextInputType.emailAddress &&
        input.isNotEmpty &&
        !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(input)) {
      return 'Enter a valid email address.';
    }
    return null;
  }

  @override
  Widget build(BuildContext context) => Form(
    key: form,
    child: AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final field in widget.fields)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: field.toggle
                  ? SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        field.title,
                        style: Theme.of(context).textTheme.bodyLarge,
                      ),
                      value: values[field.key] == true,
                      onChanged: busy
                          ? null
                          : (value) =>
                                setState(() => values[field.key] = value),
                    )
                  : field.options.isNotEmpty
                  ? DropdownButtonFormField<String>(
                      initialValue: field.options.containsKey(values[field.key])
                          ? values[field.key] as String
                          : null,
                      decoration: InputDecoration(
                        labelText: field.title,
                        hintText: field.hint,
                      ),
                      isExpanded: true,
                      items: field.options.entries
                          .map(
                            (item) => DropdownMenuItem(
                              value: item.key,
                              child: Text(item.value),
                            ),
                          )
                          .toList(),
                      onChanged: busy
                          ? null
                          : (value) => values[field.key] = value,
                      onSaved: (value) => values[field.key] = value,
                      validator: (value) => validate(field, value),
                    )
                  : TextFormField(
                      initialValue: str(values[field.key]),
                      enabled: !busy,
                      obscureText: field.secret && !revealed.contains(field.key),
                      autocorrect: !field.secret,
                      keyboardType: field.type,
                      maxLines: field.lines,
                      style: Theme.of(context).textTheme.bodyLarge,
                      autofillHints: field.secret
                          ? const [AutofillHints.password]
                          : field.type == TextInputType.emailAddress
                          ? const [AutofillHints.email]
                          : null,
                      decoration: InputDecoration(
                        labelText: field.title,
                        hintText: field.hint,
                        suffixIcon: field.secret
                            ? IconButton(
                                tooltip: revealed.contains(field.key)
                                    ? 'Hide password'
                                    : 'Show password',
                                icon: Icon(
                                  revealed.contains(field.key)
                                      ? Icons.visibility_off_outlined
                                      : Icons.visibility_outlined,
                                  size: 19,
                                ),
                                onPressed: () => setState(() {
                                  if (!revealed.remove(field.key)) {
                                    revealed.add(field.key);
                                  }
                                }),
                              )
                            : null,
                      ),
                      validator: (value) => validate(field, value),
                      onSaved: (value) => values[field.key] = field.secret
                          ? value ?? ''
                          : (value ?? '').trim(),
                    ),
            ),
          if (error != null) ...[Problem(error!), const SizedBox(height: 6)],
          FilledButton(
            onPressed: busy ? null : save,
            child: busy
                ? const SizedBox.square(
                    dimension: 17,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(widget.button),
          ),
        ],
      ),
    ),
  );
}

Future<void> editPage(
  BuildContext context,
  String title,
  List<FieldSpec> fields,
  Future<void> Function(Json) submit, {
  Json initial = const {},
  String button = 'Save changes',
}) async {
  await openPage(
    context,
    Builder(
      builder: (route) => Screen(
        title: title,
        children: [
          Surface(
            children: [
              Editor(
                fields: fields,
                initial: initial,
                button: button,
                submit: (values) async {
                  await submit(values);
                  if (route.mounted) Navigator.pop(route);
                },
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

String _formatValue(Object? data) {
  if (data is bool) return data ? 'Yes' : 'No';
  final raw = str(data, '');
  if (raw.isEmpty) return '-';
  // Format ISO date / timestamp strings cleanly (e.g. 2027-01-12T23:59:00Z -> 12 Jan 2027)
  if (RegExp(r'^\d{4}-\d{2}-\d{2}(T.*)?$').hasMatch(raw)) {
    final parsed = DateTime.tryParse(raw);
    if (parsed != null) {
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      return '${parsed.day} ${months[parsed.month - 1]} ${parsed.year}';
    }
  }
  // Format snake_case enum tokens cleanly
  if (RegExp(r'^[a-z0-9]+(_[a-z0-9]+)+$').hasMatch(raw)) {
    return label(raw);
  }
  return raw;
}

Widget facts(Object? data) => _FactsView(data);

class _FactsView extends StatelessWidget {
  const _FactsView(this.data);
  final Object? data;

  static const _hiddenKeys = {
    'id',
    '_id',
    'studentId',
    'userId',
    'jobId',
    'resumeId',
    'token',
    'storageKey',
    'filePath',
    'fileId',
    'key',
    'raw',
    'studioLayout',
    'sectionOrder',
    'version',
    '__v',
    'passwordHash',
    'consentGiven',
    'updatedAt',
    'createdAt',
    'extractionMethod',
    'extractedAt',
    'sourceEvidence',
    'confidence',
    'parserReady',
    'modelUsed',
    'provider',
    'action',
    'actorId',
    'entityId',
    'entityType',
    'r2Key',
  };

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    if (data is List) {
      final list = data as List;
      if (list.isEmpty) return Text('-', style: TextStyle(color: c.faint));
      final allStrings = list.every((v) => v is String || v is num);
      if (allStrings) {
        return Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            for (final value in list) StatusBadge(_formatValue(value)),
          ],
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final value in list)
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: c.subtle,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: _FactsView(value),
            ),
        ],
      );
    }
    if (data is Map) {
      final entries = record(data).entries
          .where(
            (e) =>
                !_hiddenKeys.contains(e.key) &&
                e.value != null &&
                e.value != '' &&
                (e.value is! List || (e.value as List).isNotEmpty) &&
                (e.value is! Map || (e.value as Map).isNotEmpty),
          )
          .toList();
      if (entries.isEmpty) {
        return Text(
          'No additional details.',
          style: TextStyle(fontSize: 13, color: c.faint),
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final item in entries)
            Padding(
              padding: const EdgeInsets.only(bottom: 9),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label(item.key).toUpperCase(),
                    style: TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 10.5,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.4,
                      color: c.faint,
                    ),
                  ),
                  const SizedBox(height: 3),
                  _FactsView(item.value),
                ],
              ),
            ),
        ],
      );
    }
    return Text(
      _formatValue(data),
      style: TextStyle(fontFamily: 'Inter', fontSize: 13.5, color: c.ink),
    );
  }
}

List<String> split(Object? value, [Pattern separator = ',']) => str(value)
    .split(separator)
    .map((item) => item.trim())
    .where((item) => item.isNotEmpty)
    .toList();
