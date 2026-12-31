import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'onboarding.dart';
import 'ui.dart';

const authChannel = MethodChannel('pathfolio/auth');
const pendingEmailLinkKey = 'pathfolio.pending_email_link';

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

/// Minimal, editorial, email-first Sign-In screen.
/// Automatically detects whether the email belongs to an existing account
/// (revealing password + email-link options) or a new student (opening
/// onboarding with the email prefilled).
class SignIn extends StatefulWidget {
  const SignIn(this.session, {super.key});
  final Session session;

  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  final emailCtrl = TextEditingController();
  final passwordCtrl = TextEditingController();

  bool firebaseAvailable = false;
  bool busy = false;
  bool emailConfirmed = false;
  bool hidePassword = true;
  String? errorMessage;
  String? statusMessage;

  @override
  void initState() {
    super.initState();
    authChannel
        .invokeMethod<bool>('available')
        .then((value) {
          if (mounted && value == true) {
            setState(() => firebaseAvailable = true);
          }
        })
        .catchError((Object _) {});
  }

  @override
  void dispose() {
    emailCtrl.dispose();
    passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> continueWithEmail() async {
    final targetEmail = emailCtrl.text.trim().toLowerCase();
    if (targetEmail.isEmpty ||
        !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(targetEmail)) {
      setState(() => errorMessage = 'Enter a valid institutional email.');
      return;
    }
    setState(() {
      busy = true;
      errorMessage = null;
      statusMessage = null;
    });
    try {
      final result = record(
        await widget.session.api.request(
          '/api/onboarding/check-email',
          method: 'POST',
          body: {'email': targetEmail},
          authenticated: false,
        ),
      );
      if (!mounted) return;
      if (result['available'] == true) {
        // Brand-new student: jump straight into onboarding with email prefilled.
        await openPage(
          context,
          OnboardingFlow(
            widget.session,
            initialEmail: targetEmail,
            onVerifyEmail: () =>
                openPage(context, AccountScreen(widget.session, 'verify')),
          ),
        );
      } else {
        // Existing account: reveal password step smoothly.
        setState(() => emailConfirmed = true);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      // If check-email says account exists or returns 409, show password step.
      if (e.status == 409) {
        setState(() => emailConfirmed = true);
      } else {
        setState(() => errorMessage = e.message);
      }
    } catch (e) {
      if (mounted) {
        setState(() => emailConfirmed = true);
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> signInWithPassword() async {
    final targetEmail = emailCtrl.text.trim().toLowerCase();
    final pwd = passwordCtrl.text;
    if (pwd.isEmpty) {
      setState(() => errorMessage = 'Enter your password.');
      return;
    }
    setState(() {
      busy = true;
      errorMessage = null;
      statusMessage = null;
    });
    try {
      final result = await widget.session.api.request(
        '/api/auth/login',
        method: 'POST',
        body: {'email': targetEmail, 'password': pwd},
        authenticated: false,
      );
      await widget.session.adopt(record(result));
    } on ApiException catch (error) {
      if (!firebaseAvailable || error.status != 401) {
        if (mounted) setState(() => errorMessage = error.message);
        return;
      }
      try {
        final idToken = await authChannel.invokeMethod<String>(
          'signInWithEmail',
          {'email': targetEmail, 'password': pwd},
        );
        if (idToken == null || idToken.isEmpty) {
          if (mounted) setState(() => errorMessage = error.message);
          return;
        }
        await widget.session.adoptFirebaseToken(idToken);
      } on PlatformException catch (fbError) {
        if (mounted) {
          setState(() => errorMessage = fbError.message ?? error.message);
        }
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> signInWithGoogle() async {
    setState(() {
      busy = true;
      errorMessage = null;
      statusMessage = null;
    });
    try {
      final idToken = await authChannel.invokeMethod<String>(
        'signInWithGoogle',
      );
      if (idToken == null || idToken.isEmpty) {
        throw const ApiException('Google sign-in did not return a token.');
      }
      await widget.session.adoptFirebaseToken(idToken);
    } on PlatformException catch (error) {
      if (mounted) {
        setState(() => errorMessage = error.message ?? 'Google sign-in failed.');
      }
    } catch (error) {
      if (mounted) setState(() => errorMessage = error.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> sendEmailLink() async {
    final targetEmail = emailCtrl.text.trim().toLowerCase();
    if (targetEmail.isEmpty) return;
    setState(() {
      busy = true;
      errorMessage = null;
      statusMessage = null;
    });
    try {
      final result = record(
        await widget.session.api.request(
          '/api/auth/email-link',
          method: 'POST',
          body: {'email': targetEmail},
          authenticated: false,
        ),
      );
      if (mounted) {
        setState(
          () => statusMessage = str(
            result['message'],
            'Sign-in link sent to $targetEmail.',
          ),
        );
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => errorMessage = error.message);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      body: Stack(
        children: [
          // Subtle warm editorial top aura that adapts to light & dark system themes
          Positioned(
            top: -120,
            left: -80,
            right: -80,
            height: 360,
            child: IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment.topCenter,
                    radius: 0.9,
                    colors: isDark
                        ? [
                            const Color(0x5529543c),
                            Colors.transparent,
                          ]
                        : [
                            const Color(0xffdce8df),
                            Colors.transparent,
                          ],
                  ),
                ),
              ),
            ),
          ),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 22,
                  vertical: 28,
                ),
                keyboardDismissBehavior:
                    ScrollViewKeyboardDismissBehavior.onDrag,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 400),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Container(
                          width: 62,
                          height: 62,
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: c.surface,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: c.border),
                            boxShadow: [
                              BoxShadow(
                                color: c.dockShadow.withValues(
                                  alpha: isDark ? 0.35 : 0.08,
                                ),
                                blurRadius: 18,
                                offset: const Offset(0, 6),
                              ),
                            ],
                          ),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: Image.asset(
                              'assets/icon.png',
                              excludeFromSemantics: true,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      Text(
                        'Pathfolio',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineLarge
                            ?.copyWith(fontSize: 32, letterSpacing: -0.4),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Your calm space for placements, resumes, and prep.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 26),
                      Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: c.surface.withValues(
                            alpha: isDark ? 0.92 : 0.96,
                          ),
                          borderRadius: BorderRadius.circular(22),
                          border: Border.all(color: c.border),
                          boxShadow: [
                            BoxShadow(
                              color: c.dockShadow.withValues(
                                alpha: isDark ? 0.32 : 0.06,
                              ),
                              blurRadius: 24,
                              offset: const Offset(0, 10),
                            ),
                          ],
                        ),
                        child: AnimatedSwitcher(
                          duration: const Duration(milliseconds: 240),
                          switchInCurve: Curves.easeOutCubic,
                          child: !emailConfirmed
                              ? Column(
                                  key: const ValueKey('email-step'),
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Text(
                                      'Continue with email',
                                      style: Theme.of(
                                        context,
                                      ).textTheme.titleMedium,
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      "We'll sign you in or set up your new student account.",
                                      style: Theme.of(
                                        context,
                                      ).textTheme.bodySmall,
                                    ),
                                    const SizedBox(height: 14),
                                    TextField(
                                      controller: emailCtrl,
                                      enabled: !busy,
                                      keyboardType: TextInputType.emailAddress,
                                      textInputAction: TextInputAction.done,
                                      onSubmitted: (_) => continueWithEmail(),
                                      autofillHints: const [
                                        AutofillHints.email,
                                      ],
                                      decoration: const InputDecoration(
                                        labelText: 'Institutional email',
                                        hintText: 'rollnumber@kiit.ac.in',
                                        prefixIcon: Icon(
                                          Icons.alternate_email_rounded,
                                          size: 18,
                                        ),
                                      ),
                                    ),
                                    if (errorMessage != null) ...[
                                      const SizedBox(height: 10),
                                      _AuthAlert(errorMessage!, isError: true),
                                    ],
                                    const SizedBox(height: 14),
                                    FilledButton(
                                      onPressed:
                                          busy ? null : continueWithEmail,
                                      child: busy
                                          ? const SizedBox.square(
                                              dimension: 17,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                              ),
                                            )
                                          : const Text('Continue'),
                                    ),
                                    if (firebaseAvailable) ...[
                                      const SizedBox(height: 14),
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Divider(color: c.border),
                                          ),
                                          Padding(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 10,
                                            ),
                                            child: Text(
                                              'or',
                                              style: Theme.of(
                                                context,
                                              ).textTheme.bodySmall,
                                            ),
                                          ),
                                          Expanded(
                                            child: Divider(color: c.border),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 14),
                                      OutlinedButton.icon(
                                        onPressed:
                                            busy ? null : signInWithGoogle,
                                        icon: const Icon(
                                          Icons.g_mobiledata_rounded,
                                          size: 24,
                                        ),
                                        label: const Text(
                                          'Continue with Google',
                                        ),
                                      ),
                                    ],
                                  ],
                                )
                              : Column(
                                  key: const ValueKey('password-step'),
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                'Welcome back',
                                                style: Theme.of(
                                                  context,
                                                ).textTheme.titleMedium,
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                emailCtrl.text
                                                    .trim()
                                                    .toLowerCase(),
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: Theme.of(
                                                  context,
                                                ).textTheme.bodySmall,
                                              ),
                                            ],
                                          ),
                                        ),
                                        TextButton(
                                          onPressed: busy
                                              ? null
                                              : () => setState(() {
                                                  emailConfirmed = false;
                                                  passwordCtrl.clear();
                                                  errorMessage = null;
                                                  statusMessage = null;
                                                }),
                                          child: const Text('Change'),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 12),
                                    TextField(
                                      controller: passwordCtrl,
                                      enabled: !busy,
                                      obscureText: hidePassword,
                                      autofillHints: const [
                                        AutofillHints.password,
                                      ],
                                      onSubmitted: (_) => signInWithPassword(),
                                      decoration: InputDecoration(
                                        labelText: 'Password',
                                        prefixIcon: const Icon(
                                          Icons.lock_outline_rounded,
                                          size: 18,
                                        ),
                                        suffixIcon: IconButton(
                                          tooltip: hidePassword
                                              ? 'Show password'
                                              : 'Hide password',
                                          icon: Icon(
                                            hidePassword
                                                ? Icons.visibility_outlined
                                                : Icons.visibility_off_outlined,
                                            size: 18,
                                          ),
                                          onPressed: () => setState(
                                            () => hidePassword = !hidePassword,
                                          ),
                                        ),
                                      ),
                                    ),
                                    if (statusMessage != null) ...[
                                      const SizedBox(height: 10),
                                      _AuthAlert(
                                        statusMessage!,
                                        isError: false,
                                      ),
                                    ],
                                    if (errorMessage != null) ...[
                                      const SizedBox(height: 10),
                                      _AuthAlert(errorMessage!, isError: true),
                                    ],
                                    const SizedBox(height: 14),
                                    FilledButton(
                                      onPressed:
                                          busy ? null : signInWithPassword,
                                      child: busy
                                          ? const SizedBox.square(
                                              dimension: 17,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                              ),
                                            )
                                          : const Text('Sign in'),
                                    ),
                                    const SizedBox(height: 8),
                                    Wrap(
                                      alignment: WrapAlignment.spaceBetween,
                                      spacing: 8,
                                      children: [
                                        TextButton(
                                          onPressed: busy
                                              ? null
                                              : sendEmailLink,
                                          child: const Text('Email link'),
                                        ),
                                        TextButton(
                                          onPressed: () => openPage(
                                            context,
                                            AccountScreen(
                                              widget.session,
                                              'forgot',
                                            ),
                                          ),
                                          child: const Text('Forgot password?'),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      Text(
                        'By continuing, you agree to Pathfolio’s institutional privacy policy.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AuthAlert extends StatelessWidget {
  const _AuthAlert(this.message, {required this.isError});
  final String message;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: isError ? c.errorBg : c.successBg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        message,
        textAlign: TextAlign.center,
        style: TextStyle(
          fontSize: 12.5,
          color: isError ? c.error : c.success,
        ),
      ),
    );
  }
}

class EmailLinkSignInScreen extends StatefulWidget {
  const EmailLinkSignInScreen(
    this.session,
    this.link, {
    super.key,
    this.magicToken,
  });
  final Session session;
  final String link;
  final String? magicToken;

  @override
  State<EmailLinkSignInScreen> createState() => _EmailLinkSignInScreenState();
}

class _EmailLinkSignInScreenState extends State<EmailLinkSignInScreen> {
  final emailCtrl = TextEditingController();
  bool busy = true;
  String? error;

  @override
  void initState() {
    super.initState();
    _tryAutoComplete();
  }

  @override
  void dispose() {
    emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _tryAutoComplete() async {
    final magic = widget.magicToken;
    if (magic != null && magic.isNotEmpty) {
      try {
        await widget.session.adoptEmailLinkToken(magic);
        if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
      } catch (e) {
        if (mounted) setState(() => error = e.toString());
      } finally {
        if (mounted) setState(() => busy = false);
      }
      return;
    }
    final saved = await widget.session.storage.read(key: pendingEmailLinkKey);
    if (saved == null || saved.isEmpty) {
      if (mounted) setState(() => busy = false);
      return;
    }
    await _complete(saved);
  }

  Future<void> _complete(String emailAddress) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final idToken = await authChannel.invokeMethod<String>(
        'signInWithEmailLink',
        {'email': emailAddress.trim(), 'link': widget.link},
      );
      if (idToken == null || idToken.isEmpty) {
        throw const ApiException('Sign-in link did not return a token.');
      }
      await widget.session.storage.delete(key: pendingEmailLinkKey);
      await widget.session.adoptFirebaseToken(idToken);
      if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
    } on PlatformException catch (e) {
      if (mounted) setState(() => error = e.message ?? 'Sign-in link failed.');
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(
    title: 'Complete sign-in',
    children: [
      Surface(
        children: [
          if (busy)
            const Center(child: CircularProgressIndicator())
          else ...[
            if (error != null) ...[
              _AuthAlert(error!, isError: true),
              const SizedBox(height: 12),
            ],
            const Text('Enter your email address to complete sign-in.'),
            const SizedBox(height: 12),
            TextField(
              controller: emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                labelText: 'Institutional email',
              ),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                final v = emailCtrl.text.trim();
                if (v.isNotEmpty) _complete(v);
              },
              child: const Text('Sign in'),
            ),
          ],
        ],
      ),
    ],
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
      'Verification or reset code',
      required: true,
    );
    final (title, button, fields) = switch (widget.mode) {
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
              Text(message!, textAlign: TextAlign.center),
              if (widget.mode == 'forgot')
                ActionRow([
                  OutlinedButton(
                    onPressed: () => openPage(
                      context,
                      AccountScreen(widget.session, 'reset'),
                    ),
                    child: const Text('Enter reset code'),
                  ),
                ]),
              Center(
                child: TextButton(
                  onPressed: () =>
                      Navigator.of(context).popUntil((route) => route.isFirst),
                  child: const Text('Back to sign in'),
                ),
              ),
            ],
            if (widget.requiredFlow)
              ActionButton('Sign out', widget.session.signOut),
          ],
        ),
      ],
    );
  }
}
