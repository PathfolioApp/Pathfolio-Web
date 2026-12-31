import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'account.dart';
import 'api.dart';
import 'profile.dart';
import 'push.dart';
import 'resumes.dart';
import 'student.dart';
import 'timers.dart';
import 'ui.dart';
import 'updates.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(PathfolioApp(session: Session(PathfolioApi())));
}

class NotificationPermissionController extends ChangeNotifier {
  NotificationPermissionController({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _promptedKey = 'pathfolio.notification_prompted.v1';
  final FlutterSecureStorage _storage;
  bool granted = true;
  bool checked = false;

  Future<void> checkAndPromptFirstLaunch() async {
    try {
      final allowed =
          await PushRegistration.channel.invokeMethod<bool>('permission') ??
          true;
      granted = allowed;
      checked = true;
      notifyListeners();
      if (!allowed) {
        final alreadyPrompted = await _storage.read(key: _promptedKey);
        if (alreadyPrompted != 'true') {
          await _storage.write(key: _promptedKey, value: 'true');
          await request();
        }
      }
    } catch (_) {
      // Safely ignore in widget tests and web.
    }
  }

  Future<void> refresh() async {
    try {
      final allowed =
          await PushRegistration.channel.invokeMethod<bool>('permission') ??
          true;
      if (granted != allowed || !checked) {
        granted = allowed;
        checked = true;
        notifyListeners();
      }
    } catch (_) {
      // Ignore on unsupported platforms.
    }
  }

  Future<bool> request() async {
    try {
      final allowed =
          await PushRegistration.channel.invokeMethod<bool>(
            'requestPermission',
          ) ??
          false;
      granted = allowed;
      checked = true;
      notifyListeners();
      return allowed;
    } catch (_) {
      return false;
    }
  }
}

class NotificationPermissionScope
    extends InheritedNotifier<NotificationPermissionController> {
  const NotificationPermissionScope({
    super.key,
    required NotificationPermissionController controller,
    required super.child,
  }) : super(notifier: controller);

  static NotificationPermissionController? maybeOf(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<NotificationPermissionScope>()
          ?.notifier;
}

class PathfolioApp extends StatefulWidget {
  const PathfolioApp({
    super.key,
    required this.session,
    this.themeController,
    this.timerController,
    this.updateController,
  });
  final Session session;
  final ThemeController? themeController;
  final TimerController? timerController;
  final AppUpdateController? updateController;
  @override
  State<PathfolioApp> createState() => _PathfolioAppState();
}

class _PathfolioAppState extends State<PathfolioApp>
    with WidgetsBindingObserver {
  final navigator = GlobalKey<NavigatorState>();
  final messages = GlobalKey<ScaffoldMessengerState>();
  late final StreamSubscription<Uri> links;
  late final PushRegistration push = PushRegistration(widget.session);
  late final ThemeController theme =
      widget.themeController ?? ThemeController();
  late final TimerController timers =
      widget.timerController ?? TimerController();
  late final AppUpdateController updates =
      widget.updateController ?? AppUpdateController(widget.session.api);
  late final NotificationPermissionController notifPerm =
      NotificationPermissionController();
  bool wasSignedIn = false;
  bool initialRestoreDone = false;
  bool openInbox = false;
  String? handledLink;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.session.addListener(sessionChanged);
    timers.onFocusCompleted = () {
      messages.currentState?.showSnackBar(
        SnackBar(
          content: Text('${timers.mode} complete! Great job.'),
          action: SnackBarAction(
            label: 'Open timer',
            onPressed: () => navigator.currentState?.push(
              fadeRoute<void>(TimersScreen(controller: timers)),
            ),
          ),
        ),
      );
    };
    updates.onUpdateDetected = (version, requiredUpdate) {
      unawaited(
        TimerNotificationBridge.showNow(
          id: 43001,
          title: requiredUpdate
              ? 'Update required: Pathfolio $version'
              : 'Update available: Pathfolio $version',
          body: 'Open Settings to update Pathfolio in one tap.',
        ),
      );
      messages.currentState?.showSnackBar(
        SnackBar(
          content: Text('Pathfolio $version is available.'),
          action: SnackBarAction(
            label: 'Update',
            onPressed: () => unawaited(
              external(updates.apkUrl).catchError((Object _) {}),
            ),
          ),
        ),
      );
    };
    unawaited(theme.restore());
    unawaited(timers.restore());
    unawaited(updates.checkOnLaunch());
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(notifPerm.checkAndPromptFirstLaunch());
    });
    unawaited(
      widget.session.restore().whenComplete(() {
        initialRestoreDone = true;
      }),
    );
    final appLinks = AppLinks();
    links = appLinks.uriLinkStream.listen(receiveLink, onError: (Object _) {});
    unawaited(
      appLinks
          .getInitialLink()
          .then((link) {
            if (link != null) receiveLink(link);
          })
          .catchError((Object _) {}),
    );
    PushRegistration.channel.setMethodCallHandler((call) async {
      switch (call.method) {
        case 'opened':
          openInbox = true;
          showInbox();
        case 'tokenChanged':
          syncPush();
        case 'received':
          if (widget.session.can('notification.view')) {
            messages.currentState?.showSnackBar(
              SnackBar(
                content: const Text('New Pathfolio notification'),
                action: SnackBarAction(
                  label: 'Open',
                  onPressed: () {
                    openInbox = true;
                    showInbox();
                  },
                ),
              ),
            );
          }
      }
    });
    unawaited(
      PushRegistration.channel
          .invokeMethod<bool>('takeOpened')
          .then((value) {
            openInbox = value == true;
            showInbox();
          })
          .catchError((Object _) {}),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.session.removeListener(sessionChanged);
    PushRegistration.channel.setMethodCallHandler(null);
    unawaited(links.cancel());
    if (widget.themeController == null) theme.dispose();
    if (widget.timerController == null) timers.dispose();
    if (widget.updateController == null) updates.dispose();
    notifPerm.dispose();
    super.dispose();
  }

  void sessionChanged() {
    final signedIn = widget.session.account.isNotEmpty;
    if (wasSignedIn && !signedIn) {
      navigator.currentState?.popUntil((route) => route.isFirst);
    }
    if (signedIn && !wasSignedIn) {
      syncPush();
      // Notify on fresh sign-in (not silent session restore on boot).
      if (initialRestoreDone) {
        final firstName = str(
          record(widget.session.account['personal'])['fullName'],
          'there',
        ).trim().split(' ').first;
        unawaited(
          TimerNotificationBridge.showNow(
            id: 43002,
            title: 'Welcome back, $firstName!',
            body: 'You are signed in to Pathfolio.',
          ),
        );
      }
    }
    wasSignedIn = signedIn;
    showInbox();
  }

  void syncPush() => unawaited(push.sync().catchError((Object _) {}));

  void showInbox() {
    final session = widget.session;
    if (!openInbox ||
        !session.can('notification.view') ||
        session.loading ||
        session.requiresPassword ||
        session.requiresOnboarding) {
      return;
    }
    openInbox = false;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && session.can('notification.view')) {
        navigator.currentState?.push(fadeRoute<void>(Inbox(session)));
      }
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(updates.checkNow(silent: true));
      unawaited(notifPerm.refresh());
      if (widget.session.account.isNotEmpty) {
        syncPush();
        unawaited(
          widget.session.api
              .get('/api/auth/me')
              .then((data) {
                if (data['student'] == null) {
                  unawaited(widget.session.clear());
                }
              })
              .catchError((Object _) {}),
        );
      }
    }
  }

  void receiveLink(Uri link) {
    final isCustomSignin = link.scheme == 'pathfolio' && link.host == 'signin';
    if (!mounted ||
        (!isCustomSignin &&
            (link.scheme != 'https' ||
                link.host != Uri.parse(webOrigin).host))) {
      return;
    }
    if (handledLink == link.toString()) return;
    if (isCustomSignin || link.path == '/signin') {
      final magicToken = link.queryParameters['magicToken'];
      if (magicToken != null && magicToken.isNotEmpty) {
        handledLink = link.toString();
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          navigator.currentState?.push(
            fadeRoute<void>(
              EmailLinkSignInScreen(
                widget.session,
                link.toString(),
                magicToken: magicToken,
              ),
            ),
          );
        });
        WidgetsBinding.instance.ensureVisualUpdate();
        return;
      }
      unawaited(
        authChannel
            .invokeMethod<bool>('isSignInLink', {'link': link.toString()})
            .then((isLink) {
              if (!mounted || isLink != true) return;
              handledLink = link.toString();
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (!mounted) return;
                navigator.currentState?.push(
                  fadeRoute<void>(
                    EmailLinkSignInScreen(widget.session, link.toString()),
                  ),
                );
              });
              WidgetsBinding.instance.ensureVisualUpdate();
            })
            .catchError((Object _) {}),
      );
      return;
    }
    final token = link.queryParameters['token'];
    if (token == null || token.isEmpty) {
      return;
    }
    final type = switch (link.path) {
      '/reset-password' => 'reset',
      '/onboarding/pending-verification' ||
      '/onboarding/verify-email' ||
      '/verify-email' => 'verify',
      _ => null,
    };
    if (type == null) return;
    handledLink = link.toString();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      navigator.currentState?.push(
        fadeRoute<void>(AccountScreen(widget.session, type, token: token)),
      );
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  Widget build(BuildContext context) => ThemeScope(
    controller: theme,
    child: TimerScope(
      controller: timers,
      child: UpdateScope(
        controller: updates,
        child: NotificationPermissionScope(
          controller: notifPerm,
          child: ListenableBuilder(
            listenable: theme,
            builder: (context, _) => MaterialApp(
              title: 'Pathfolio',
              debugShowCheckedModeBanner: false,
              theme: pathfolioTheme(Brightness.light, theme.accent),
              darkTheme: pathfolioDarkTheme(theme.accent),
              themeMode: theme.mode,
              navigatorKey: navigator,
              scaffoldMessengerKey: messages,
              home: ListenableBuilder(
                listenable: widget.session,
                builder: (context, _) => SessionHome(widget.session),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class SessionHome extends StatelessWidget {
  const SessionHome(this.session, {super.key});
  final Session session;

  @override
  Widget build(BuildContext context) {
    final updates = UpdateScope.maybeOf(context);
    if (updates != null && updates.isRequired) {
      return Screen(
        title: 'Update Pathfolio',
        subtitle: 'Version ${updates.latestVersion} is required',
        children: [
          Surface(
            title: 'What changed',
            children: [
              Text(
                updates.releaseNotes,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              ActionRow([
                ActionButton(
                  'Update now',
                  () => external(updates.apkUrl),
                  primary: true,
                  icon: Icons.system_update_rounded,
                ),
              ]),
            ],
          ),
        ],
      );
    }
    if (session.loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (session.error != null) {
      return Screen(
        title: 'Pathfolio',
        children: [
          Problem(session.error!, retry: session.restore),
          ActionButton('Return to sign in', () async {
            await session.clear();
            await session.restore();
          }),
        ],
      );
    }
    if (session.account.isEmpty) return SignIn(session);
    if (session.requiresPassword) {
      return AccountScreen(session, 'change', requiredFlow: true);
    }
    if (session.requiresOnboarding) {
      return AccountScreen(session, 'complete', requiredFlow: true);
    }
    return StudentShell(session, key: ValueKey(session.account['id']));
  }
}

class _KeepAlivePage extends StatefulWidget {
  const _KeepAlivePage({required this.child});
  final Widget child;
  @override
  State<_KeepAlivePage> createState() => _KeepAlivePageState();
}

class _KeepAlivePageState extends State<_KeepAlivePage>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;
  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}

class StudentShell extends StatefulWidget {
  const StudentShell(this.session, {super.key, this.initialIndex = 0});
  final Session session;
  final int initialIndex;
  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  late int selected = widget.initialIndex;
  late final PageController pageController = PageController(
    initialPage: widget.initialIndex,
  );

  @override
  void dispose() {
    pageController.dispose();
    super.dispose();
  }

  void select(int index) {
    if (selected == index) return;
    setState(() => selected = index);
    if (pageController.hasClients) {
      pageController.animateToPage(
        index,
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeOutCubic,
      );
    }
  }

  static const _dockItems = [
    DockItem(
      icon: Icons.space_dashboard_outlined,
      selectedIcon: Icons.space_dashboard_rounded,
      label: 'Home',
    ),
    DockItem(
      icon: Icons.work_outline_rounded,
      selectedIcon: Icons.work_rounded,
      label: 'Placements',
    ),
    DockItem(
      icon: Icons.description_outlined,
      selectedIcon: Icons.description_rounded,
      label: 'Resumes',
    ),
    DockItem(
      icon: Icons.person_outline_rounded,
      selectedIcon: Icons.person_rounded,
      label: 'Profile',
    ),
    DockItem(
      icon: Icons.grid_view_outlined,
      selectedIcon: Icons.grid_view_rounded,
      label: 'More',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    final c = pfColors(context);
    final timerCtrl = TimerScope.maybeOf(context);
    final updates = UpdateScope.maybeOf(context);
    final notifPerm = NotificationPermissionScope.maybeOf(context);
    final showBellDot =
        (updates != null && updates.updateAvailable) ||
        (notifPerm != null && notifPerm.checked && !notifPerm.granted);
    final pages = [
      Dashboard(session, onNavigate: select),
      Placements(session),
      ResumeLibrary(session),
      StudentProfile(session),
      More(session),
    ];

    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        toolbarHeight: 54,
        titleSpacing: 16,
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(7),
              child: Image.asset(
                'assets/icon.png',
                width: 26,
                height: 26,
                excludeFromSemantics: true,
              ),
            ),
            const SizedBox(width: 8),
            Text(
              'Pathfolio',
              style: TextStyle(
                fontFamily: 'Newsreader',
                fontSize: 20,
                fontWeight: FontWeight.w500,
                color: c.ink,
              ),
            ),
          ],
        ),
        actions: [
          if (timerCtrl != null)
            ListenableBuilder(
              listenable: timerCtrl,
              builder: (context, _) {
                if (timerCtrl.isRunning) {
                  return Padding(
                    padding: const EdgeInsets.only(right: 4),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () =>
                          openPage(context, TimersScreen(controller: timerCtrl)),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: c.primaryContainer,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.timer_rounded,
                              size: 14,
                              color: c.onPrimaryContainer,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              timerCtrl.formattedRemaining,
                              style: TextStyle(
                                fontFamily: 'Inter',
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: c.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }
                return IconButton(
                  tooltip: 'Timers & reminders',
                  visualDensity: VisualDensity.compact,
                  icon: const Icon(Icons.timer_outlined, size: 21),
                  onPressed: () =>
                      openPage(context, TimersScreen(controller: timerCtrl)),
                );
              },
            ),
          if (session.can('notification.view'))
            IconButton(
              tooltip: 'Notifications',
              visualDensity: VisualDensity.compact,
              icon: Stack(
                clipBehavior: Clip.none,
                children: [
                  const Icon(Icons.notifications_none_rounded, size: 21),
                  if (showBellDot)
                    Positioned(
                      right: -1,
                      top: -1,
                      child: Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                          color: notifPerm != null &&
                                  notifPerm.checked &&
                                  !notifPerm.granted
                              ? c.warning
                              : c.primary,
                          shape: BoxShape.circle,
                        ),
                      ),
                    ),
                ],
              ),
              onPressed: () => openPage(context, Inbox(session)),
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: SafeArea(
        top: false,
        bottom: false,
        child: PageView(
          controller: pageController,
          physics: const BouncingScrollPhysics(),
          onPageChanged: (index) {
            if (selected != index) setState(() => selected = index);
          },
          children: [
            for (final page in pages) _KeepAlivePage(child: page),
          ],
        ),
      ),
      bottomNavigationBar: FloatingGlassDock(
        selectedIndex: selected,
        onSelected: select,
        items: _dockItems,
      ),
    );
  }
}
