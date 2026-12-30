import 'package:flutter/material.dart';

import 'api.dart';
import 'ui.dart';

const email = FieldSpec(
  'email',
  'Institutional email',
  required: true,
  type: TextInputType.emailAddress,
);
const password = FieldSpec(
  'password',
  'Password',
  required: true,
  secret: true,
  min: 8,
);
const confirmation = FieldSpec(
  'confirmPassword',
  'Confirm password',
  required: true,
  secret: true,
  min: 8,
);

class SignIn extends StatelessWidget {
  const SignIn(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(24),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
              Row(
                children: [
                  Image.asset(
                    'assets/icon.png',
                    width: 40,
                    height: 40,
                    excludeFromSemantics: true,
                  ),
                  const SizedBox(width: 10),
                  const Text(
                    'Pathfolio',
                    style: TextStyle(
                      fontFamily: 'Newsreader',
                      fontSize: 25,
                      fontWeight: FontWeight.w600,
                      color: forest,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 28),
              Text(
                'Welcome back',
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              const SizedBox(height: 8),
              const Text('Sign in to your student career portal.'),
              const SizedBox(height: 24),
              Surface(
                children: [
                  Editor(
                    fields: const [
                      email,
                      FieldSpec(
                        'password',
                        'Password',
                        required: true,
                        secret: true,
                      ),
                    ],
                    button: 'Sign in',
                    submit: (values) async {
                      final result = await session.api.request(
                        '/api/auth/login',
                        method: 'POST',
                        body: values,
                        authenticated: false,
                      );
                      await session.adopt(record(result));
                    },
                  ),
                  TextButton(
                    onPressed: () =>
                        openPage(context, AccountScreen(session, 'forgot')),
                    child: const Text('Forgot password?'),
                  ),
                ],
              ),
              OutlinedButton(
                onPressed: () =>
                    openPage(context, AccountScreen(session, 'register')),
                child: const Text('Create student account'),
              ),
              TextButton(
                onPressed: () =>
                    openPage(context, AccountScreen(session, 'verify')),
                child: const Text('Verify institutional email'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class AccountScreen extends StatefulWidget {
  const AccountScreen(
    this.session,
    this.mode, {
    super.key,
    this.token,
    this.requiredFlow = false,
  });
  final Session session;
  final String mode;
  final String? token;
  final bool requiredFlow;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final Json draft = {};
  int step = 0;
  String? message;

  Future<void> submit(Json values) async {
    final mode = widget.mode;
    final session = widget.session;
    if (values.containsKey('confirmPassword') &&
        values['confirmPassword'] !=
            (values['newPassword'] ?? values['password'])) {
      throw const ApiException('Passwords do not match.');
    }
    if (mode == 'register') {
      draft.addAll(values);
      if (step == 0) {
        await session.api.request(
          '/api/onboarding/check-email',
          method: 'POST',
          body: values,
          authenticated: false,
        );
      }
      if (step < 3) {
        if (mounted) setState(() => step++);
        return;
      }
      final result = record(
        await session.api.request(
          '/api/onboarding/register',
          method: 'POST',
          authenticated: false,
          body: {
            'personal': {
              for (final key in ['email', 'fullName', 'dateOfBirth', 'phone'])
                key: draft[key],
            },
            'academic': {
              'rollNumber': str(draft['email']).split('@').first,
              'department': draft['department'],
              'batchYear': draft['batchYear'],
            },
            'credentials': {
              'password': draft['password'],
              'confirmPassword': draft['confirmPassword'],
            },
            'interests': {
              'hobbies': split(draft['hobbies'])
                  .map((name) => {'name': name, 'proficiency': 'beginner'})
                  .toList(),
              'passions': split(draft['passions'])
                  .map((name) => {'name': name, 'proficiency': 'exploring'})
                  .toList(),
            },
            'achievements': [
              if (str(draft['achievement']).isNotEmpty)
                {'title': draft['achievement']},
            ],
            'familyContext': {
              'details': draft['consent'] == true ? draft['family'] : '',
              'consentGiven': draft['consent'] == true,
            },
          },
        ),
      );
      draft.clear();
      if (result['pendingVerification'] == true) {
        if (mounted) {
          setState(
            () => message = str(
              result['message'],
              'Check your institutional email to verify your account.',
            ),
          );
        }
      } else {
        await session.adopt(result);
        if (mounted) Navigator.pop(context);
      }
      return;
    }
    final endpoint = switch (mode) {
      'forgot' => '/api/auth/forgot-password',
      'reset' => '/api/auth/reset-password',
      'verify' => '/api/onboarding/verify-email',
      'change' => '/api/auth/change-password',
      _ => '/api/onboarding/complete',
    };
    final result = record(
      await session.api.request(
        endpoint,
        method: 'POST',
        body: values,
        authenticated: mode == 'change' || mode == 'complete',
      ),
    );
    if (mode == 'change' || mode == 'complete') {
      await session.restore();
      if (!widget.requiredFlow && mounted) Navigator.pop(context);
    } else if (mode == 'verify' && result['token'] != null) {
      await session.adopt(result);
      if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
    } else if (mounted) {
      setState(() => message = str(result['message'], 'Account updated.'));
    }
  }

  @override
  Widget build(BuildContext context) {
    const code = FieldSpec(
      'token',
      'Email verification or reset code',
      required: true,
    );
    final (title, button, fields) = switch (widget.mode) {
      'register' => switch (step) {
        0 => ('Institutional email', 'Continue', const [email]),
        1 => (
          'Your student details',
          'Continue',
          const [
            FieldSpec('fullName', 'Full name', required: true, min: 2),
            FieldSpec(
              'dateOfBirth',
              'Date of birth (YYYY-MM-DD)',
              required: true,
              type: TextInputType.datetime,
            ),
            FieldSpec('department', 'Department', required: true),
            FieldSpec('batchYear', 'Batch year', required: true),
            FieldSpec('phone', 'Phone number', type: TextInputType.phone),
          ],
        ),
        2 => ('Create a password', 'Continue', const [password, confirmation]),
        _ => (
          'Interests and background',
          'Create account',
          const [
            FieldSpec('hobbies', 'Hobbies, separated by commas'),
            FieldSpec('passions', 'Passions, separated by commas'),
            FieldSpec('achievement', 'Achievement'),
            FieldSpec('family', 'Family context', lines: 3),
            FieldSpec(
              'consent',
              'I consent to saving my family context',
              toggle: true,
            ),
          ],
        ),
      },
      'forgot' => ('Reset your password', 'Send reset email', const [email]),
      'reset' => (
        'Choose a new password',
        'Reset password',
        const [code, password, confirmation],
      ),
      'verify' => ('Verify your email', 'Verify email', const [code]),
      'change' => (
        'Change your password',
        'Save password',
        const [
          FieldSpec(
            'currentPassword',
            'Current password',
            required: true,
            secret: true,
          ),
          FieldSpec(
            'newPassword',
            'New password',
            required: true,
            secret: true,
            min: 8,
          ),
          confirmation,
        ],
      ),
      _ => (
        'Complete onboarding',
        'Continue to Pathfolio',
        const <FieldSpec>[],
      ),
    };
    return Screen(
      title: title,
      subtitle: widget.mode == 'register' ? 'Step ${step + 1} of 4' : null,
      children: [
        Surface(
          children: [
            if (message == null)
              Editor(
                key: ValueKey(step),
                fields: fields,
                initial: {
                  ...draft,
                  if (widget.token != null) 'token': widget.token,
                },
                button: button,
                submit: submit,
              )
            else ...[
              Text(message!),
              if (widget.mode == 'forgot' || widget.mode == 'register')
                ActionRow([
                  OutlinedButton(
                    onPressed: () => openPage(
                      context,
                      AccountScreen(
                        widget.session,
                        widget.mode == 'forgot' ? 'reset' : 'verify',
                      ),
                    ),
                    child: Text(
                      widget.mode == 'forgot'
                          ? 'Enter reset code'
                          : 'Enter verification code',
                    ),
                  ),
                ]),
              TextButton(
                onPressed: () =>
                    Navigator.of(context).popUntil((route) => route.isFirst),
                child: const Text('Back to sign in'),
              ),
            ],
            if (widget.mode == 'register' && step > 0 && message == null)
              TextButton(
                onPressed: () => setState(() => step--),
                child: const Text('Previous step'),
              ),
            if (widget.requiredFlow)
              ActionButton('Sign out', widget.session.signOut),
          ],
        ),
      ],
    );
  }
}
