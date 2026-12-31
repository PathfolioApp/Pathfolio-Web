import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'ui.dart';

class PushRegistration {
  PushRegistration(this.session);
  final Session session;
  static const channel = MethodChannel('pathfolio/push');
  String get key => 'pathfolio.fcm.${session.account['id']}';
  Future<void>? _pending;

  Future<bool> available() async {
    final native = await channel.invokeMethod<bool>('available') ?? false;
    if (!native) return false;
    try {
      final info = await session.api.get(
        '/api/mobile/version?platform=android',
      );
      if (info['pushAvailable'] == false) return false;
    } on ApiException {
      // Ignore transient network errors when checking server capability.
    }
    return true;
  }

  Future<bool> enabled() async => await session.storage.read(key: key) != null;

  Future<void> sync({bool enable = false}) {
    final pending = _pending;
    if (pending != null) {
      return enable ? pending.then((_) => sync(enable: true)) : pending;
    }
    final operation = _sync(enable).whenComplete(() => _pending = null);
    _pending = operation;
    return operation;
  }

  Future<void> _sync(bool enable) async {
    if (!session.can('notification.view') || !await available()) return;
    final sessionToken = session.api.token;
    final storageKey = key;
    final previous = await session.storage.read(key: storageKey);
    if (!enable && previous == null) return;
    final allowed =
        await channel.invokeMethod<bool>(
          enable ? 'requestPermission' : 'permission',
        ) ??
        false;
    if (!allowed) {
      if (enable) {
        throw const ApiException(
          'Allow Pathfolio notifications in Android settings.',
        );
      }
      return;
    }
    final token = await channel.invokeMethod<String>('token');
    if (token == null || token.isEmpty) {
      throw const ApiException(
        'Google Play services did not return a push token.',
      );
    }
    if (sessionToken != session.api.token) return;
    await session.api.request(
      '/api/mobile/devices',
      method: 'POST',
      body: {'provider': 'fcm', 'token': token},
    );
    if (previous != null &&
        previous != token &&
        sessionToken == session.api.token) {
      await session.api.request(
        '/api/mobile/devices',
        method: 'DELETE',
        body: {'provider': 'fcm', 'token': previous},
      );
    }
    if (sessionToken == session.api.token) {
      await session.storage.write(key: storageKey, value: token);
    }
  }

  Future<void> disable() async {
    await _pending;
    final stored = await session.storage.read(key: key);
    if (stored == null) return;
    try {
      await session.api.request(
        '/api/mobile/devices',
        method: 'DELETE',
        body: {'provider': 'fcm', 'token': stored},
      );
    } on ApiException {
      // Proceed to clear local push registration even when offline.
    } finally {
      await session.storage.delete(key: key);
      await channel.invokeMethod<void>('deleteToken');
    }
  }
}

class PushSettings extends StatefulWidget {
  const PushSettings(this.session, {super.key});
  final Session session;
  @override
  State<PushSettings> createState() => _PushSettingsState();
}

class _PushSettingsState extends State<PushSettings> {
  late final registration = PushRegistration(widget.session);
  late Future<List<bool>> state = load();
  Future<List<bool>> load() =>
      Future.wait([registration.available(), registration.enabled()]);

  @override
  Widget build(BuildContext context) => Surface(
    title: 'Push notifications',
    children: [
      FutureBuilder(
        future: state,
        builder: (context, status) {
          if (status.hasError) return Problem(status.error!);
          final data = status.data;
          if (data == null) return const LinearProgressIndicator();
          if (!data.first) {
            return const Text('Push notifications are unavailable right now.');
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                data.last
                    ? 'Enabled on this device.'
                    : 'Get alerts for new Pathfolio notifications.',
              ),
              ActionRow([
                ActionButton(
                  data.last ? 'Disable push' : 'Enable push',
                  () async {
                    if (data.last) {
                      await registration.disable();
                    } else {
                      await registration.sync(enable: true);
                    }
                    if (mounted) setState(() => state = load());
                  },
                ),
              ]),
            ],
          );
        },
      ),
    ],
  );
}
