import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';

import 'account.dart';
import 'api.dart';
import 'profile.dart';
import 'push.dart';
import 'resumes.dart';
import 'student.dart';
import 'ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(PathfolioApp(session: Session(PathfolioApi())));
}

class PathfolioApp extends StatefulWidget {
  const PathfolioApp({super.key, required this.session});
  final Session session;
  @override
  State<PathfolioApp> createState() => _PathfolioAppState();
}

class _PathfolioAppState extends State<PathfolioApp>
    with WidgetsBindingObserver {
  final navigator = GlobalKey<NavigatorState>();
  final messages = GlobalKey<ScaffoldMessengerState>();
  late final StreamSubscription<Uri> links;
  late final PushRegistration push = PushRegistration(widget.session);
  bool wasSignedIn = false;
  bool openInbox = false;
  String? handledLink;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.session.addListener(sessionChanged);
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
  Widget build(BuildContext context) => MaterialApp(
    title: 'Pathfolio',
    debugShowCheckedModeBanner: false,
    theme: pathfolioTheme(),
    navigatorKey: navigator,
    scaffoldMessengerKey: messages,
    home: ListenableBuilder(
      listenable: widget.session,
      builder: (context, _) => SessionHome(widget.session),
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
  const StudentShell(this.session, {super.key});
  final Session session;
  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int selected = 0;
  final visited = <int>{0};

  void select(int index) => setState(() {
    selected = index;
    visited.add(index);
  });

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    final pages = [
      Dashboard(session, onNavigate: select),
      Placements(session),
      ResumeLibrary(session),
      StudentProfile(session),
      More(session),
    ];
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 20,
        title: Row(
          children: [
            Image.asset(
              'assets/icon.png',
              width: 30,
              height: 30,
              excludeFromSemantics: true,
            ),
            const SizedBox(width: 8),
            const Text(
              'Pathfolio',
              style: TextStyle(
                fontFamily: 'Newsreader',
                fontSize: 24,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
        actions: [
          if (session.can('notification.view'))
            IconButton(
              tooltip: 'Notifications',
              icon: const Icon(Icons.notifications_none_rounded),
              onPressed: () => openPage(context, Inbox(session)),
            ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        top: false,
        bottom: false,
        child: IndexedStack(
          index: selected,
          children: [
            for (var i = 0; i < pages.length; i++)
              visited.contains(i) ? pages[i] : const SizedBox.shrink(),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: selected,
        onDestinationSelected: select,
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.space_dashboard_outlined),
            selectedIcon: Icon(Icons.space_dashboard),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.work_outline),
            selectedIcon: Icon(Icons.work),
            label: 'Placements',
          ),
          NavigationDestination(
            icon: Icon(Icons.description_outlined),
            selectedIcon: Icon(Icons.description),
            label: 'Resumes',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'Profile',
          ),
          NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
        ],
      ),
    );
  }
}
