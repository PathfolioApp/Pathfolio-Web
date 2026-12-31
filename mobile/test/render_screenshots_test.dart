import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pathfolio/api.dart';
import 'package:pathfolio/main.dart';
import 'package:pathfolio/timers.dart';
import 'package:pathfolio/ui.dart';

Future<void> _loadFonts() async {
  Future<void> load(String family, List<String> paths) async {
    final loader = FontLoader(family);
    for (final p in paths) {
      final bytes = await File(p).readAsBytes();
      loader.addFont(Future.value(ByteData.sublistView(bytes)));
    }
    await loader.load();
  }

  await load('Inter', [
    'assets/fonts/Inter_400Regular.ttf',
    'assets/fonts/Inter_600SemiBold.ttf',
  ]);
  await load('Newsreader', ['assets/fonts/Newsreader_500Medium.ttf']);

  final materialIconPath =
      '${Directory.current.parent.path}/tmp/flutter-sdk/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf';
  final iconFile = File(materialIconPath);
  if (iconFile.existsSync()) {
    final loader = FontLoader('MaterialIcons');
    loader.addFont(Future.value(ByteData.sublistView(iconFile.readAsBytesSync())));
    await loader.load();
  }
}

PathfolioApi _mockApi() => PathfolioApi(
  origin: 'https://example.test',
  client: MockClient((request) async {
    Object payload;
    switch (request.url.path) {
      case '/api/mobile/version':
        payload = {'minimumBuild': 1, 'pushAvailable': true};
      case '/api/announcements':
        payload = {
          'items': [
            {
              'id': 'a1',
              'title': 'Infosys Pre-Placement Talk',
              'body': 'Auditorium Hall 2 at 10:30 AM. Carry your ID card and printed resume.',
              'type': 'announcement',
              'publishAt': '2026-12-30T09:00:00Z',
              'reactionCounts': {'👍': 14, '🔥': 6},
              'myReactions': ['👍'],
              'commentCount': 3,
            },
            {
              'id': 'a2',
              'title': 'Resume Freeze for Summer Drives',
              'body': 'Ensure your primary resume PDF is updated by Friday.',
              'publishAt': '2026-12-28T14:00:00Z',
            },
          ],
        };
      case '/api/notifications':
        payload = {
          'notifications': [
            {
              'id': 'n1',
              'title': 'Shortlisted for technical round',
              'message': 'You have been shortlisted for Software Engineer Intern at Atlassian.',
              'createdAt': '2026-12-30T11:30:00Z',
              'isRead': false,
            },
            {
              'id': 'n2',
              'title': 'Profile verified',
              'message': 'Your academic details for Semester 6 are verified.',
              'createdAt': '2026-12-27T08:00:00Z',
              'isRead': true,
            },
          ],
        };
      case '/api/opportunities/stats':
        payload = {
          'stats': {
            'me': {
              'applications': 4,
              'shortlisted': 2,
              'interviews': 1,
              'selected': 0,
            },
          },
        };
      case '/api/opportunities':
        payload = {
          'jobPosts': [
            {
              'id': 'j1',
              'title': 'Software Engineer Intern',
              'companyName': 'Atlassian',
              'location': 'Bengaluru',
              'workMode': 'Hybrid',
              'employmentType': 'internship',
              'salaryRange': 'INR 1.2L / mo',
              'applicationDeadline': '2027-01-12T23:59:00Z',
              'description': 'Work with platform engineering teams building scalable developer tools.',
              'hasApplied': true,
              'deadlinePassed': false,
            },
            {
              'id': 'j2',
              'title': 'Frontend Developer',
              'companyName': 'Razorpay',
              'location': 'Remote',
              'workMode': 'Remote',
              'employmentType': 'full_time',
              'salaryRange': 'INR 18 LPA',
              'applicationDeadline': '2027-01-18T23:59:00Z',
              'description': 'Build fast, accessible checkout experiences across web and mobile.',
              'hasApplied': false,
              'deadlinePassed': false,
            },
            {
              'id': 'j3',
              'title': 'Product Analyst Trainee',
              'companyName': 'Swiggy',
              'location': 'Hyderabad',
              'workMode': 'On-site',
              'employmentType': 'full_time',
              'salaryRange': 'INR 14 LPA',
              'applicationDeadline': '2027-01-24T23:59:00Z',
              'description': 'Analyze marketplace funnels and partner closely with product managers.',
              'hasApplied': false,
              'deadlinePassed': false,
            },
          ],
        };
      case '/api/opportunities/mine':
        payload = {
          'applications': [
            {
              'id': 'app1',
              'status': 'shortlisted',
              'job': {'title': 'Software Engineer Intern', 'companyName': 'Atlassian'},
            },
          ],
        };
      case '/api/opportunities/saved-searches':
        payload = {'savedSearches': []};
      case '/api/resumes':
        payload = [
          {
            'id': 'r1',
            'filename': 'Aarav_Sharma_SDE_2027.pdf',
            'category': 'Software',
            'isDefault': true,
          },
          {
            'id': 'r2',
            'filename': 'Aarav_Product_Analyst.pdf',
            'category': 'Analytics',
            'isDefault': false,
          },
        ];
      case '/api/profile':
        payload = {
          'student': {
            'personal': {
              'fullName': 'Aarav Sharma',
              'email': '22051234@kiit.ac.in',
              'phone': '+91 9876543210',
              'headline': 'CS undergraduate building mobile & web systems',
            },
            'academic': {
              'rollNumber': '22051234',
              'department': 'Computer Science & Engineering',
              'cgpa': 8.92,
              'batchYear': '2023 - 2027',
            },
            'projects': [
              {'id': 'p1', 'projectName': 'Campus Pulse'},
              {'id': 'p2', 'projectName': 'StudySync'},
            ],
            'internships': [
              {'id': 'i1', 'companyName': 'Acme Labs', 'role': 'SWE Intern'},
            ],
            'achievements': [
              {'id': 'ac1', 'title': 'Smart India Hackathon Finalist'},
            ],
          },
        };
      case '/api/profile/edit-state':
        payload = {
          'modes': {
            'personal': 'open',
            'academic': 'approval',
            'social': 'open',
            'interests': 'open',
            'achievements': 'open',
            'internships': 'open',
            'projects': 'open',
            'familyContext': 'open',
          },
          'requests': [],
        };
      default:
        payload = {};
    }
    return http.Response.bytes(
      utf8.encode(jsonEncode(payload)),
      200,
      headers: const {'content-type': 'application/json; charset=utf-8'},
    );
  }),
);

Json _mockStudent() => {
  'id': 'aarav-id',
  'role': {'portal': 'student'},
  'personal': {
    'fullName': 'Aarav Sharma',
    'email': '22051234@kiit.ac.in',
    'phone': '+91 9876543210',
    'headline': 'CS undergraduate building mobile & web systems',
  },
  'academic': {
    'rollNumber': '22051234',
    'department': 'Computer Science & Engineering',
    'cgpa': 8.92,
  },
  'projects': [{'id': 'p1'}],
  'internships': [{'id': 'i1'}],
  'permissions': [
    'opportunity.view',
    'application.view',
    'application.create',
    'announcement.view',
    'notification.view',
    'notification.update',
    'profile.view',
    'profile.update',
    'profile.share',
    'resume.view',
    'resume.create',
    'resume.update',
    'resume.delete',
    'resume.tailor',
    'resume.export',
    'story.view',
    'story.generate',
    'account.manage',
  ],
  'onboarding': {'completed': true},
};

Future<void> _savePng(
  WidgetTester tester,
  GlobalKey key,
  String outputPath,
) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  final boundary =
      key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final image = await boundary.toImage(pixelRatio: 2.0);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  final file = File(outputPath);
  file.parent.createSync(recursive: true);
  await file.writeAsBytes(bytes!.buffer.asUint8List());
  image.dispose();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    FlutterSecureStorage.setMockInitialValues({});
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('com.llfbandit.app_links/messages'),
          (_) async => null,
        );
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('com.llfbandit.app_links/events'),
          (_) async => null,
        );
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('pathfolio/auth'),
          (_) async => true,
        );
    await _loadFonts();
  });

  testWidgets('captures light and dark mobile screenshots', (tester) async {
    if (Platform.environment['CAPTURE_SCREENSHOTS'] != '1') {
      return;
    }
    tester.view.physicalSize = const Size(780, 1688);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    final outDir = '../docs/assets/screenshots';
    final boundaryKey = GlobalKey();

    Future<void> captureSignedOut(String name, ThemeMode mode) async {
      final session = Session(_mockApi())..loading = false;
      final theme = ThemeController(initial: mode);
      final timers = TimerController();
      await tester.pumpWidget(
        RepaintBoundary(
          key: boundaryKey,
          child: PathfolioApp(
            key: UniqueKey(),
            session: session,
            themeController: theme,
            timerController: timers,
          ),
        ),
      );
      await tester.pumpAndSettle();
      final ctx = boundaryKey.currentContext;
      if (ctx != null) {
        await tester.runAsync(
          () => precacheImage(const AssetImage('assets/icon.png'), ctx),
        );
      }
      await tester.pumpAndSettle();
      await tester.runAsync(() => _savePng(tester, boundaryKey, '$outDir/$name'));
      session.dispose();
      theme.dispose();
      timers.dispose();
    }

    Future<void> captureTab(String name, int index, ThemeMode mode) async {
      final session = Session(_mockApi())
        ..loading = false
        ..account = _mockStudent();
      session.api.token = 'mock-token';
      final theme = ThemeController(initial: mode);
      final timers = TimerController();
      timers.reminders = [
        DeadlineReminder(
          id: 'rem1',
          title: 'Atlassian OA deadline',
          subtitle: 'Revise graphs & trees',
          targetAt: DateTime.now().add(const Duration(hours: 18, minutes: 24)),
        ),
      ];
      timers.logs = [
        FocusLog(
          mode: 'Interview prep',
          minutes: 25,
          completedAt: DateTime.now().subtract(const Duration(hours: 1)),
        ),
      ];
      await tester.pumpWidget(
        RepaintBoundary(
          key: boundaryKey,
          child: ThemeScope(
            controller: theme,
            child: TimerScope(
              controller: timers,
              child: MaterialApp(
                debugShowCheckedModeBanner: false,
                theme: pathfolioTheme(Brightness.light),
                darkTheme: pathfolioDarkTheme(),
                themeMode: mode,
                home: StudentShell(
                  session,
                  key: UniqueKey(),
                  initialIndex: index,
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final ctx = boundaryKey.currentContext;
      if (ctx != null) {
        await tester.runAsync(
          () => precacheImage(const AssetImage('assets/icon.png'), ctx),
        );
      }
      await tester.pumpAndSettle();
      await tester.runAsync(() => _savePng(tester, boundaryKey, '$outDir/$name'));
      session.dispose();
      theme.dispose();
      timers.dispose();
    }

    Future<void> captureTimers(String name, ThemeMode mode) async {
      final theme = ThemeController(initial: mode);
      final timers = TimerController();
      timers.remainingSeconds = 18 * 60 + 42;
      timers.logs = [
        FocusLog(
          mode: 'Interview prep',
          minutes: 25,
          completedAt: DateTime.now().subtract(const Duration(hours: 1)),
        ),
      ];
      await tester.pumpWidget(
        RepaintBoundary(
          key: boundaryKey,
          child: ThemeScope(
            controller: theme,
            child: TimerScope(
              controller: timers,
              child: MaterialApp(
                debugShowCheckedModeBanner: false,
                theme: pathfolioTheme(Brightness.light),
                darkTheme: pathfolioDarkTheme(),
                themeMode: mode,
                home: TimersScreen(key: UniqueKey(), controller: timers),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final ctx = boundaryKey.currentContext;
      if (ctx != null) {
        await tester.runAsync(
          () => precacheImage(const AssetImage('assets/icon.png'), ctx),
        );
      }
      await tester.pumpAndSettle();
      await tester.runAsync(() => _savePng(tester, boundaryKey, '$outDir/$name'));
      theme.dispose();
      timers.dispose();
    }

    await captureSignedOut('mobile-signin.png', ThemeMode.light);
    await captureSignedOut('mobile-signin-dark.png', ThemeMode.dark);
    await captureTab('mobile-dashboard.png', 0, ThemeMode.light);
    await captureTab('mobile-placements.png', 1, ThemeMode.light);
    await captureTab('mobile-resumes.png', 2, ThemeMode.light);
    await captureTab('mobile-profile.png', 3, ThemeMode.light);
    await captureTab('mobile-more.png', 4, ThemeMode.light);
    await captureTimers('mobile-timers.png', ThemeMode.light);

    await captureTab('mobile-dashboard-dark.png', 0, ThemeMode.dark);
    await captureTab('mobile-placements-dark.png', 1, ThemeMode.dark);
    await captureTab('mobile-more-dark.png', 4, ThemeMode.dark);
  });
}
