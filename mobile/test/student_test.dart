import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pathfolio/api.dart';
import 'package:pathfolio/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('com.llfbandit.app_links/messages'),
          (_) async => null,
        );
  });

  testWidgets('signs a student in and loads the placement and resume tabs', (
    tester,
  ) async {
    final paths = <String>[];
    final api = PathfolioApi(
      origin: 'https://example.test',
      client: MockClient((request) async {
        paths.add(request.url.path);
        Object payload;
        switch (request.url.path) {
          case '/api/mobile/version':
            payload = {'minimumBuild': 1};
          case '/api/onboarding/check-email':
            expect(jsonDecode(request.body), {'email': 'student@example.test'});
            payload = {'available': false};
          case '/api/auth/login':
            expect(jsonDecode(request.body), {
              'email': 'student@example.test',
              'password': 'valid-password',
            });
            expect(request.headers['X-Client'], 'mobile');
            payload = {
              'token': 'fixture-token',
              'student': {
                'id': 'student-id',
                'role': {'portal': 'student'},
                'personal': {'fullName': 'Alex Student'},
                'permissions': ['opportunity.view', 'resume.view'],
                'onboarding': {'completed': true},
              },
            };
          case '/api/opportunities/stats':
            expect(request.headers['Authorization'], 'Bearer fixture-token');
            payload = {
              'stats': {'openJobs': 1},
            };
          case '/api/opportunities':
            payload = {
              'jobPosts': [
                {
                  'id': 'job',
                  'title': 'Software Intern',
                  'companyName': 'Example',
                },
              ],
            };
          case '/api/resumes':
            payload = [
              {'id': 'resume', 'filename': 'Alex.pdf', 'category': 'General'},
            ];
          default:
            throw StateError('Unexpected path ${request.url.path}');
        }
        return http.Response(jsonEncode(payload), 200);
      }),
    );

    await tester.pumpWidget(PathfolioApp(session: Session(api)));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextField).first,
      'student@example.test',
    );
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'valid-password');
    await tester.ensureVisible(find.text('Sign in'));
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Alex'), findsOneWidget);

    await tester.tap(find.byTooltip('Placements'));
    await tester.pumpAndSettle();
    expect(find.text('Software Intern'), findsOneWidget);
    await tester.tap(find.byTooltip('Resumes'));
    await tester.pumpAndSettle();
    expect(find.text('Alex.pdf'), findsOneWidget);
    expect(paths, contains('/api/auth/login'));
  });

  test('rejects and revokes a non-student session', () async {
    final api = PathfolioApi(
      origin: 'https://example.test',
      client: MockClient((request) async {
        expect(request.url.path, '/api/auth/logout');
        expect(request.headers['Authorization'], 'Bearer staff-token');
        return http.Response('{}', 200);
      }),
    );
    final session = Session(api);
    await expectLater(
      session.adopt({
        'token': 'staff-token',
        'student': {
          'id': 'staff',
          'role': {'portal': 'recruiter'},
        },
      }),
      throwsA(isA<ApiException>()),
    );
    expect(session.account, isEmpty);
    expect(api.token, isNull);
    session.dispose();
  });
}
