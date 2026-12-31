import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'ui.dart';

/// Native bridge to Android AlarmManager + NotificationChannel for timers.
class TimerNotificationBridge {
  static const channel = MethodChannel('pathfolio/timer');

  static Future<bool> schedule({
    required int id,
    required String title,
    required String body,
    required DateTime triggerAt,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('schedule', {
        'id': id,
        'title': title,
        'body': body,
        'triggerAtMs': triggerAt.millisecondsSinceEpoch,
      });
      return result == true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  static Future<void> cancel(int id) async {
    try {
      await channel.invokeMethod<void>('cancel', {'id': id});
    } on PlatformException {
      // Ignore on unsupported platforms or when cancelled.
    } on MissingPluginException {
      // Ignore in widget tests.
    }
  }

  static Future<bool> showNow({
    required int id,
    required String title,
    required String body,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('showNow', {
        'id': id,
        'title': title,
        'body': body,
      });
      return result == true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  static Future<void> startLive({
    required String title,
    required String subtitle,
    required DateTime endsAt,
  }) async {
    try {
      await channel.invokeMethod<void>('startLive', {
        'title': title,
        'subtitle': subtitle,
        'endsAtMs': endsAt.millisecondsSinceEpoch,
      });
    } on PlatformException {
      // Safely ignore on unsupported devices.
    } on MissingPluginException {
      // Ignore in widget tests and web.
    }
  }

  static Future<void> stopLive() async {
    try {
      await channel.invokeMethod<void>('stopLive');
    } on PlatformException {
      // Safely ignore on unsupported devices.
    } on MissingPluginException {
      // Ignore in widget tests and web.
    }
  }
}

class DeadlineReminder {
  const DeadlineReminder({
    required this.id,
    required this.title,
    required this.targetAt,
    this.subtitle = '',
    this.jobId = '',
    this.notifyId = 0,
  });

  final String id;
  final String title;
  final String subtitle;
  final DateTime targetAt;
  final String jobId;
  final int notifyId;

  bool get isPast => targetAt.isBefore(DateTime.now());

  Map<String, dynamic> toJson() => {
    'id': id,
    'title': title,
    'subtitle': subtitle,
    'targetAt': targetAt.toIso8601String(),
    'jobId': jobId,
    'notifyId': notifyId,
  };

  factory DeadlineReminder.fromJson(Map<String, dynamic> json) =>
      DeadlineReminder(
        id: json['id']?.toString() ?? '',
        title: json['title']?.toString() ?? 'Reminder',
        subtitle: json['subtitle']?.toString() ?? '',
        targetAt:
            DateTime.tryParse(json['targetAt']?.toString() ?? '') ??
            DateTime.now(),
        jobId: json['jobId']?.toString() ?? '',
        notifyId: (json['notifyId'] as num?)?.toInt() ?? 0,
      );
}

class FocusLog {
  const FocusLog({
    required this.mode,
    required this.minutes,
    required this.completedAt,
  });

  final String mode;
  final int minutes;
  final DateTime completedAt;

  Map<String, dynamic> toJson() => {
    'mode': mode,
    'minutes': minutes,
    'completedAt': completedAt.toIso8601String(),
  };

  factory FocusLog.fromJson(Map<String, dynamic> json) => FocusLog(
    mode: json['mode']?.toString() ?? 'Focus session',
    minutes: (json['minutes'] as num?)?.toInt() ?? 25,
    completedAt:
        DateTime.tryParse(json['completedAt']?.toString() ?? '') ??
        DateTime.now(),
  );
}

/// Manages focus countdown timer, deadline reminders, and timer notifications.
class TimerController extends ChangeNotifier {
  TimerController({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _remindersKey = 'pathfolio.reminders.v1';
  static const _logsKey = 'pathfolio.focus_logs.v1';
  static const _focusNotifyId = 41001;

  static const List<String> modes = [
    'Interview prep',
    'DSA practice',
    'Resume polish',
    'Short break',
  ];

  static const List<int> presets = [5, 15, 25, 45, 60];

  final FlutterSecureStorage _storage;
  Timer? _ticker;
  VoidCallback? onFocusCompleted;

  String mode = modes.first;
  int totalSeconds = 25 * 60;
  int remainingSeconds = 25 * 60;
  DateTime? _endsAt;
  bool isRunning = false;
  bool notificationsEnabled = true;

  List<DeadlineReminder> reminders = [];
  List<FocusLog> logs = [];

  double get progress => totalSeconds <= 0
      ? 0
      : (1 - (remainingSeconds / totalSeconds)).clamp(0.0, 1.0);

  String get formattedRemaining {
    final m = (remainingSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (remainingSeconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  int get completedToday {
    final now = DateTime.now();
    return logs
        .where(
          (l) =>
              l.completedAt.year == now.year &&
              l.completedAt.month == now.month &&
              l.completedAt.day == now.day,
        )
        .length;
  }

  int get totalMinutesToday {
    final now = DateTime.now();
    return logs
        .where(
          (l) =>
              l.completedAt.year == now.year &&
              l.completedAt.month == now.month &&
              l.completedAt.day == now.day,
        )
        .fold(0, (sum, l) => sum + l.minutes);
  }

  List<DeadlineReminder> get upcomingReminders {
    final list = [...reminders]
      ..sort((a, b) => a.targetAt.compareTo(b.targetAt));
    return list;
  }

  bool hasReminderForJob(String jobId) =>
      jobId.isNotEmpty && reminders.any((r) => r.jobId == jobId);

  Future<void> restore() async {
    try {
      final rawReminders = await _storage.read(key: _remindersKey);
      if (rawReminders != null && rawReminders.isNotEmpty) {
        final decoded = jsonDecode(rawReminders);
        if (decoded is List) {
          reminders = decoded
              .whereType<Map>()
              .map(
                (m) => DeadlineReminder.fromJson(Map<String, dynamic>.from(m)),
              )
              .toList();
        }
      }
      final rawLogs = await _storage.read(key: _logsKey);
      if (rawLogs != null && rawLogs.isNotEmpty) {
        final decoded = jsonDecode(rawLogs);
        if (decoded is List) {
          logs = decoded
              .whereType<Map>()
              .map((m) => FocusLog.fromJson(Map<String, dynamic>.from(m)))
              .toList();
        }
      }
    } catch (_) {
      // Ignore corrupt local state.
    }
    notifyListeners();
  }

  void setMode(String nextMode) {
    mode = nextMode;
    if (nextMode == 'Short break' && !isRunning) {
      selectPreset(5);
      return;
    }
    notifyListeners();
  }

  void selectPreset(int minutes) {
    pause();
    totalSeconds = minutes * 60;
    remainingSeconds = totalSeconds;
    notifyListeners();
  }

  void addMinutes(int extraMinutes) {
    final delta = extraMinutes * 60;
    totalSeconds += delta;
    remainingSeconds += delta;
    if (isRunning && _endsAt != null) {
      _endsAt = _endsAt!.add(Duration(seconds: delta));
      if (notificationsEnabled) {
        unawaited(
          TimerNotificationBridge.schedule(
            id: _focusNotifyId,
            title: '$mode complete',
            body: 'Your timer finished. Take a quick breather or move on.',
            triggerAt: _endsAt!,
          ),
        );
        unawaited(
          TimerNotificationBridge.startLive(
            title: mode,
            subtitle: 'Timer running · tap to return',
            endsAt: _endsAt!,
          ),
        );
      }
    }
    notifyListeners();
  }

  void start() {
    if (remainingSeconds <= 0) remainingSeconds = totalSeconds;
    if (isRunning) return;
    isRunning = true;
    _endsAt = DateTime.now().add(Duration(seconds: remainingSeconds));
    if (notificationsEnabled) {
      unawaited(
        TimerNotificationBridge.schedule(
          id: _focusNotifyId,
          title: '$mode complete',
          body: 'Great work! Your ${(totalSeconds / 60).round()}m timer ended.',
          triggerAt: _endsAt!,
        ),
      );
      unawaited(
        TimerNotificationBridge.startLive(
          title: mode,
          subtitle: 'Timer running · tap to return',
          endsAt: _endsAt!,
        ),
      );
    }
    _ensureTicker();
    notifyListeners();
  }

  void pause() {
    if (!isRunning) return;
    isRunning = false;
    _syncRemaining();
    _endsAt = null;
    _ticker?.cancel();
    _ticker = null;
    unawaited(TimerNotificationBridge.cancel(_focusNotifyId));
    unawaited(TimerNotificationBridge.stopLive());
    notifyListeners();
  }

  void reset() {
    pause();
    remainingSeconds = totalSeconds;
    notifyListeners();
  }

  void _ensureTicker() {
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!isRunning) return;
      _syncRemaining();
      if (remainingSeconds <= 0) {
        isRunning = false;
        _endsAt = null;
        _ticker?.cancel();
        _ticker = null;
        final mins = math.max(1, (totalSeconds / 60).round());
        logs.insert(
          0,
          FocusLog(mode: mode, minutes: mins, completedAt: DateTime.now()),
        );
        if (logs.length > 30) logs = logs.sublist(0, 30);
        unawaited(_persistLogs());
        unawaited(TimerNotificationBridge.stopLive());
        unawaited(HapticFeedback.mediumImpact());
        onFocusCompleted?.call();
      }
      notifyListeners();
    });
  }

  void _syncRemaining() {
    final end = _endsAt;
    if (end == null) return;
    final diff = end.difference(DateTime.now()).inSeconds;
    remainingSeconds = diff < 0 ? 0 : diff;
  }

  Future<void> addReminder({
    required String title,
    required DateTime targetAt,
    String subtitle = '',
    String jobId = '',
  }) async {
    final notifyId =
        42000 + (DateTime.now().millisecondsSinceEpoch % 500000).toInt();
    final reminder = DeadlineReminder(
      id: DateTime.now().microsecondsSinceEpoch.toString(),
      title: title.trim(),
      subtitle: subtitle.trim(),
      targetAt: targetAt,
      jobId: jobId,
      notifyId: notifyId,
    );
    reminders.add(reminder);
    if (notificationsEnabled && targetAt.isAfter(DateTime.now())) {
      await TimerNotificationBridge.schedule(
        id: notifyId,
        title: 'Upcoming: ${reminder.title}',
        body: reminder.subtitle.isNotEmpty
            ? reminder.subtitle
            : 'Your scheduled Pathfolio reminder is due now.',
        triggerAt: targetAt,
      );
    }
    await _persistReminders();
    notifyListeners();
  }

  Future<void> removeReminder(String id) async {
    final match = reminders.where((r) => r.id == id).toList();
    reminders.removeWhere((r) => r.id == id);
    for (final r in match) {
      if (r.notifyId != 0) await TimerNotificationBridge.cancel(r.notifyId);
    }
    await _persistReminders();
    notifyListeners();
  }

  Future<bool> sendTestNotification() => TimerNotificationBridge.showNow(
    id: 41999,
    title: 'Pathfolio timer active',
    body: 'Timer and deadline notifications are working on this device.',
  );

  Future<void> _persistReminders() async {
    try {
      await _storage.write(
        key: _remindersKey,
        value: jsonEncode(reminders.map((r) => r.toJson()).toList()),
      );
    } catch (_) {}
  }

  Future<void> _persistLogs() async {
    try {
      await _storage.write(
        key: _logsKey,
        value: jsonEncode(logs.map((l) => l.toJson()).toList()),
      );
    } catch (_) {}
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }
}

class TimerScope extends InheritedNotifier<TimerController> {
  const TimerScope({
    super.key,
    required TimerController controller,
    required super.child,
  }) : super(notifier: controller);

  static TimerController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TimerScope>()?.notifier;
}

String formatCountdown(DateTime target) {
  final diff = target.difference(DateTime.now());
  if (diff.isNegative) return 'Due';
  if (diff.inDays >= 2) return '${diff.inDays}d ${diff.inHours % 24}h left';
  if (diff.inHours >= 1) return '${diff.inHours}h ${diff.inMinutes % 60}m left';
  if (diff.inMinutes >= 1) return '${diff.inMinutes}m left';
  return '${math.max(1, diff.inSeconds)}s left';
}

/// Focus Timer & Placement Deadlines hub.
class TimersScreen extends StatefulWidget {
  const TimersScreen({super.key, required this.controller});
  final TimerController controller;

  @override
  State<TimersScreen> createState() => _TimersScreenState();
}

class _TimersScreenState extends State<TimersScreen> {
  String tab = 'focus';

  Future<void> addReminderDialog() async {
    final titleCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    var target = DateTime.now().add(const Duration(hours: 2));
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          title: const Text('New deadline reminder'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: titleCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Title',
                    hintText: 'e.g. Google OA deadline',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: noteCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Note (optional)',
                    hintText: 'Revise graph algorithms',
                  ),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  icon: const Icon(Icons.event_outlined, size: 17),
                  label: Text(
                    '${target.day}/${target.month}/${target.year}  '
                    '${target.hour.toString().padLeft(2, '0')}:'
                    '${target.minute.toString().padLeft(2, '0')}',
                  ),
                  onPressed: () async {
                    final date = await showDatePicker(
                      context: ctx,
                      initialDate: target,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 365)),
                    );
                    if (date == null || !ctx.mounted) return;
                    final time = await showTimePicker(
                      context: ctx,
                      initialTime: TimeOfDay.fromDateTime(target),
                    );
                    if (time == null) return;
                    setDialog(() {
                      target = DateTime(
                        date.year,
                        date.month,
                        date.day,
                        time.hour,
                        time.minute,
                      );
                    });
                  },
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                if (titleCtrl.text.trim().isEmpty) return;
                Navigator.pop(ctx, true);
              },
              child: const Text('Schedule'),
            ),
          ],
        ),
      ),
    );
    if (saved == true && titleCtrl.text.trim().isNotEmpty) {
      await widget.controller.addReminder(
        title: titleCtrl.text.trim(),
        subtitle: noteCtrl.text.trim(),
        targetAt: target,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Reminder notification scheduled.')),
        );
      }
    }
    titleCtrl.dispose();
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.controller,
    builder: (context, _) {
      final tc = widget.controller;
      final c = pfColors(context);
      return Screen(
        title: 'Timers & reminders',
        subtitle: 'Stay on track for interviews, OAs and deadlines.',
        headerTrailing: StatusBadge(
          '${tc.completedToday} done today',
          tone: BadgeTone.primary,
        ),
        children: [
          FilterPillBar(
            options: const {
              'focus': 'Focus timer',
              'deadlines': 'Deadlines & alerts',
            },
            selected: tab,
            onSelected: (v) => setState(() => tab = v),
          ),
          const SizedBox(height: 14),
          if (tab == 'focus') ...[
            Surface(
              padding: const EdgeInsets.all(20),
              children: [
                FilterPillBar(
                  options: {for (final m in TimerController.modes) m: m},
                  selected: tc.mode,
                  onSelected: tc.setMode,
                ),
                const SizedBox(height: 22),
                Center(
                  child: SizedBox(
                    width: 196,
                    height: 196,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        CustomPaint(
                          size: const Size(196, 196),
                          painter: _RingPainter(
                            progress: tc.progress,
                            trackColor: c.subtle,
                            progressColor: c.primary,
                          ),
                        ),
                        Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              tc.formattedRemaining,
                              style: TextStyle(
                                fontFamily: 'Inter',
                                fontSize: 40,
                                fontWeight: FontWeight.w600,
                                letterSpacing: -1,
                                color: c.ink,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              tc.isRunning ? 'In session' : tc.mode,
                              style: TextStyle(
                                fontFamily: 'Inter',
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: c.muted,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                Row(
                  children: [
                    for (var i = 0; i < TimerController.presets.length; i++) ...[
                      if (i > 0) const SizedBox(width: 6),
                      Expanded(
                        child: Builder(
                          builder: (context) {
                            final m = TimerController.presets[i];
                            final selected =
                                (tc.totalSeconds ~/ 60) == m && !tc.isRunning;
                            return Material(
                              color: selected ? c.primaryContainer : c.subtle,
                              borderRadius: BorderRadius.circular(10),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(10),
                                onTap: () => tc.selectPreset(m),
                                child: Container(
                                  height: 36,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: selected
                                          ? c.primary.withValues(alpha: 0.4)
                                          : c.border,
                                    ),
                                  ),
                                  child: Text(
                                    '${m}m',
                                    style: TextStyle(
                                      fontFamily: 'Inter',
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: selected
                                          ? c.onPrimaryContainer
                                          : c.muted,
                                    ),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: tc.reset,
                        child: const Text('Reset'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 2,
                      child: FilledButton.icon(
                        icon: Icon(
                          tc.isRunning
                              ? Icons.pause_rounded
                              : Icons.play_arrow_rounded,
                          size: 19,
                        ),
                        label: Text(tc.isRunning ? 'Pause' : 'Start timer'),
                        onPressed: tc.isRunning ? tc.pause : tc.start,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => tc.addMinutes(5),
                        child: const Text('+5m'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
            SectionGroup(
              title: 'Today & notifications',
              children: [
                SectionRow(
                  icon: Icons.bolt_outlined,
                  title: 'Focus time today',
                  subtitle:
                      '${tc.completedToday} completed ${tc.completedToday == 1 ? 'session' : 'sessions'}',
                  badge: '${tc.totalMinutesToday} min',
                ),
                SectionRow(
                  icon: Icons.notifications_active_outlined,
                  title: 'Timer completion alert',
                  subtitle: 'Alert even in background',
                  trailing: Switch(
                    value: tc.notificationsEnabled,
                    onChanged: (v) {
                      tc.notificationsEnabled = v;
                      setState(() {});
                    },
                  ),
                ),
                SectionRow(
                  icon: Icons.send_outlined,
                  title: 'Send test notification',
                  subtitle: 'Check alert delivery on this device',
                  onTap: () async {
                    final ok = await tc.sendTestNotification();
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            ok
                                ? 'Test timer notification sent.'
                                : 'Enable notification permission in Android settings.',
                          ),
                        ),
                      );
                    }
                  },
                ),
              ],
            ),
            if (tc.logs.isNotEmpty)
              SectionGroup(
                title: 'Recent sessions',
                children: [
                  for (final log in tc.logs.take(5))
                    SectionRow(
                      icon: Icons.check_circle_outline_rounded,
                      title: log.mode,
                      subtitle:
                          '${log.completedAt.day}/${log.completedAt.month} at '
                          '${log.completedAt.hour.toString().padLeft(2, '0')}:'
                          '${log.completedAt.minute.toString().padLeft(2, '0')}',
                      badge: '${log.minutes} min',
                    ),
                ],
              ),
          ] else ...[
            FilledButton.icon(
              icon: const Icon(Icons.add_alarm_rounded, size: 18),
              label: const Text('Add deadline reminder'),
              onPressed: addReminderDialog,
            ),
            const SizedBox(height: 12),
            if (tc.upcomingReminders.isEmpty)
              EmptyState(
                icon: Icons.alarm_outlined,
                title: 'No reminders scheduled',
                subtitle:
                    'Add a countdown for an assessment, interview, or tap Remind me on any opportunity.',
                actionLabel: 'Schedule reminder',
                onAction: addReminderDialog,
              )
            else
              SectionGroup(
                title: 'Scheduled alerts',
                children: [
                  for (final r in tc.upcomingReminders)
                    SectionRow(
                      icon: r.isPast
                          ? Icons.notifications_off_outlined
                          : Icons.alarm_on_rounded,
                      iconColor: r.isPast ? c.faint : c.primary,
                      title: r.title,
                      subtitle: r.subtitle.isNotEmpty
                          ? '${r.subtitle} · ${formatCountdown(r.targetAt)}'
                          : formatCountdown(r.targetAt),
                      trailing: IconButton(
                        tooltip: 'Delete reminder',
                        icon: Icon(
                          Icons.delete_outline_rounded,
                          size: 19,
                          color: c.muted,
                        ),
                        onPressed: () => tc.removeReminder(r.id),
                      ),
                    ),
                ],
              ),
          ],
        ],
      );
    },
  );
}

class _RingPainter extends CustomPainter {
  _RingPainter({
    required this.progress,
    required this.trackColor,
    required this.progressColor,
  });

  final double progress;
  final Color trackColor;
  final Color progressColor;

  @override
  void paint(Canvas canvas, Size size) {
    const stroke = 10.0;
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - stroke) / 2;
    final track = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, track);

    final arc = Paint()
      ..color = progressColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress.clamp(0.0, 1.0),
      false,
      arc,
    );
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.progressColor != progressColor;
}
