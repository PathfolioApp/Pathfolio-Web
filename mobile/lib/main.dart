import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';

import 'account.dart';
import 'api.dart';
import 'profile.dart';
import 'push.dart';
import 'resumes.dart';
import 'student.dart';
import 'timers.dart';
import 'ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(PathfolioApp(session: Session(PathfolioApi())));
}

class PathfolioApp extends StatefulWidget {
  const PathfolioApp({
    super.key,
    required this.session,
    this.themeController,
    this.timerController,
  });
  final Session session;
  final ThemeController? themeController;
  final TimerController? timerController;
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
  bool wasSignedIn = false;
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
              MaterialPageRoute<void>(
                builder: (_) => TimersScreen(controller: timers),
              ),
            ),
          ),
        ),
      );
    };
    unawaited(theme.restore());
    unawaited(timers.restore());
    unawaited(widget.session.restore());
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
    super.dispose();
  }

  void sessionChanged() {
    final signedIn = widget.session.account.isNotEmpty;
    if (wasSignedIn && !signedIn) {
      navigator.currentState?.popUntil((route) => route.isFirst);
    }
    if (signedIn && !wasSignedIn) syncPush();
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
        navigator.currentState?.push(
          MaterialPageRoute<void>(builder: (_) => Inbox(session)),
        );
      }
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        widget.session.account.isNotEmpty) {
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
            MaterialPageRoute<void>(
              builder: (_) => EmailLinkSignInScreen(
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
                  MaterialPageRoute<void>(
                    builder: (_) =>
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
        MaterialPageRoute<void>(
          builder: (_) => AccountScreen(widget.session, type, token: token),
        ),
      );
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  Widget build(BuildContext context) => ThemeScope(
    controller: theme,
    child: TimerScope(
      controller: timers,
      child: ListenableBuilder(
        listenable: theme,
        builder: (context, _) => MaterialApp(
          title: 'Pathfolio',
          debugShowCheckedModeBanner: false,
          theme: pathfolioTheme(Brightness.light),
          darkTheme: pathfolioDarkTheme(),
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
  );
}

class SessionHome extends StatefulWidget {
  const SessionHome(this.session, {super.key});
  final Session session;
  @override
  State<SessionHome> createState() => _SessionHomeState();
}

class _SessionHomeState extends State<SessionHome> {
  late Future<Json> version = widget.session.api.get(
    '/api/mobile/version?platform=android',
  );
  static const buildNumber = int.fromEnvironment(
    'PATHFOLIO_BUILD',
    defaultValue: 1,
  );

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: version,
    builder: (context, result) {
      final minimum = result.data?['minimumBuild'];
      if (minimum is num && minimum > buildNumber) {
        return Screen(
          title: 'Update Pathfolio',
          children: [
            const Text('Install the latest version to keep using Pathfolio.'),
            ActionRow([
              ActionButton(
                'Download update',
                () => external(downloadUrl),
                primary: true,
              ),
            ]),
          ],
        );
      }
      final session = widget.session;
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
    },
  );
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
  late final visited = <int>{widget.initialIndex};

  void select(int index) {
    if (selected == index) return;
    setState(() {
      selected = index;
      visited.add(index);
    });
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
    final themeCtrl = ThemeScope.maybeOf(context);
    final timerCtrl = TimerScope.maybeOf(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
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
          if (themeCtrl != null)
            IconButton(
              tooltip: isDark ? 'Switch to light mode' : 'Switch to dark mode',
              visualDensity: VisualDensity.compact,
              icon: Icon(
                isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                size: 20,
              ),
              onPressed: () => themeCtrl.toggleBrightness(context),
            ),
          if (session.can('notification.view'))
            IconButton(
              tooltip: 'Notifications',
              visualDensity: VisualDensity.compact,
              icon: const Icon(Icons.notifications_none_rounded, size: 21),
              onPressed: () => openPage(context, Inbox(session)),
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: SafeArea(
        top: false,
        bottom: false,
        child: IndexedStack(
          index: selected,
          children: [
            for (var i = 0; i < pages.length; i++)
              AnimatedOpacity(
                opacity: selected == i ? 1 : 0,
                duration: const Duration(milliseconds: 180),
                curve: Curves.easeOut,
                child: visited.contains(i) ? pages[i] : const SizedBox.shrink(),
              ),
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
