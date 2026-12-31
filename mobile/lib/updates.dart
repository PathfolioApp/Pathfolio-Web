import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api.dart';

/// Checks for both silent background config/content updates and major binary
/// releases from `/api/mobile/version?platform=android`.
class AppUpdateController extends ChangeNotifier {
  AppUpdateController(
    this.api, {
    FlutterSecureStorage? storage,
    this.currentBuild = const int.fromEnvironment(
      'PATHFOLIO_BUILD',
      defaultValue: 16,
    ),
    this.currentVersion = const String.fromEnvironment(
      'PATHFOLIO_VERSION',
      defaultValue: '1.0.15',
    ),
  }) : _storage = storage ?? const FlutterSecureStorage();

  static const _configCacheKey = 'pathfolio.remote_config.v1';
  static const _lastCheckedKey = 'pathfolio.update_checked_at.v1';

  final PathfolioApi api;
  final FlutterSecureStorage _storage;
  final int currentBuild;
  final String currentVersion;

  bool checking = false;
  bool updateAvailable = false;
  bool isRequired = false;
  int latestBuild = 0;
  String latestVersion = '';
  String releaseNotes = '';
  String apkUrl = downloadUrl;
  String? contentNotice;
  DateTime? lastCheckedAt;
  Map<String, dynamic> remoteConfig = {};

  /// Callback invoked once per launch when a new binary release is detected.
  void Function(String version, bool required)? onUpdateDetected;

  Future<void> checkOnLaunch() async {
    await _loadCachedConfig();
    await checkNow(silent: true);
  }

  Future<void> _loadCachedConfig() async {
    try {
      final raw = await _storage.read(key: _configCacheKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map) {
          remoteConfig = Map<String, dynamic>.from(decoded);
          contentNotice = str(remoteConfig['notice']);
        }
      }
      final ts = await _storage.read(key: _lastCheckedKey);
      if (ts != null) lastCheckedAt = DateTime.tryParse(ts);
    } catch (_) {
      // Ignore corrupt cache safely.
    }
  }

  Future<void> checkNow({bool silent = false}) async {
    if (checking) return;
    checking = true;
    if (!silent) notifyListeners();
    try {
      final data = await api.get('/api/mobile/version?platform=android');
      final minBuild = (data['minimumBuild'] as num?)?.toInt() ?? 0;
      final serverLatestBuild =
          (data['latestBuild'] as num?)?.toInt() ?? minBuild;
      final serverLatestVersion = str(data['latestVersion']);
      final notes = str(
        data['releaseNotes'] ?? data['notes'],
        'Includes improvements, bug fixes, and smoother performance.',
      );
      final serverUrl = str(data['downloadUrl'] ?? data['apkUrl'], downloadUrl);

      // Silently apply non-binary config/content updates in the background.
      final nextConfig = record(data['config']);
      if (nextConfig.isNotEmpty) {
        remoteConfig = nextConfig;
        contentNotice = str(nextConfig['notice']);
        await _storage.write(
          key: _configCacheKey,
          value: jsonEncode(remoteConfig),
        );
      } else if (data['notice'] != null) {
        contentNotice = str(data['notice']);
      }

      lastCheckedAt = DateTime.now();
      await _storage.write(
        key: _lastCheckedKey,
        value: lastCheckedAt!.toIso8601String(),
      );

      final hadUpdate = updateAvailable;
      isRequired = minBuild > currentBuild;
      latestBuild = serverLatestBuild > 0 ? serverLatestBuild : currentBuild;
      latestVersion = serverLatestVersion.isNotEmpty
          ? serverLatestVersion
          : currentVersion;
      releaseNotes = notes;
      apkUrl = serverUrl.startsWith('https://') ? serverUrl : downloadUrl;
      updateAvailable = isRequired || serverLatestBuild > currentBuild;

      if (updateAvailable && !hadUpdate) {
        onUpdateDetected?.call(latestVersion, isRequired);
      }
    } catch (_) {
      // Never break app startup on update check errors.
    } finally {
      checking = false;
      notifyListeners();
    }
  }
}

class UpdateScope extends InheritedNotifier<AppUpdateController> {
  const UpdateScope({
    super.key,
    required AppUpdateController controller,
    required super.child,
  }) : super(notifier: controller);

  static AppUpdateController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<UpdateScope>()?.notifier;
}
