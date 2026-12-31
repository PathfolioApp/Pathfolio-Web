import 'dart:async';

import 'package:flutter/material.dart';

import 'api.dart';
import 'ui.dart';

const kiitEmailRegex = r'^([a-z0-9]+)@kiit\.ac\.in$';

const departments = [
  'Computer Science & Engineering',
  'Electronics & Communication Engineering',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Data Science & Artificial Intelligence',
  'Information Technology',
  'Design & Human-Computer Interaction',
  'Business Administration & Management',
  'Biotechnology & Bio-Engineering',
  'Economics & Financial Analytics',
  'Humanities & Social Sciences',
];

const batchYears = [
  '2024 - 2028',
  '2023 - 2027',
  '2022 - 2026',
  '2021 - 2025',
  '2024 - 2026 (Postgraduate)',
  '2023 - 2025 (Postgraduate)',
];

const suggestedHobbies = [
  'Photography',
  'Music & Instruments',
  'Sports & Athletics',
  'Gaming & Esports',
  'Reading & Literature',
  'Travel & Hiking',
  'Digital & Traditional Art',
  'Creative Writing',
  'Community Volunteering',
  'Podcasting',
  'Cooking & Baking',
  'Chess & Strategy',
  'Theatre & Film',
];

const suggestedPassions = [
  'Artificial Intelligence',
  'Product Design & UX',
  'Clean Energy & Climate Tech',
  'Academic Research',
  'Entrepreneurship & Startups',
  'Public Policy & Social Impact',
  'Quantitative Finance',
  'Human-Computer Interaction',
  'Robotics & Embedded Systems',
  'Cybersecurity',
  'Creative Direction',
  'Biotechnology',
];

const hobbyLevels = ['beginner', 'intermediate', 'advanced', 'expert'];
const passionLevels = ['exploring', 'beginner', 'intermediate', 'advanced'];

const achievementCategories = [
  'Academic Honor',
  'Competition / Hackathon',
  'Certification',
  'Personal / Technical Project',
  'Leadership & Club Role',
  'Community Volunteering',
  'Athletics & Sports',
  'Creative & Arts Milestone',
];

class _InterestItem {
  _InterestItem(this.name, this.level);
  final String name;
  String level;
  String reason = '';
}

class _AchievementItem {
  _AchievementItem({
    required this.title,
    required this.category,
    this.year = '',
    this.description = '',
  });
  final String title;
  final String category;
  final String year;
  final String description;
}

class OnboardingFlow extends StatefulWidget {
  const OnboardingFlow(
    this.session, {
    super.key,
    required this.onVerifyEmail,
    this.initialEmail,
  });
  final Session session;
  final VoidCallback onVerifyEmail;
  final String? initialEmail;

  @override
  State<OnboardingFlow> createState() => _OnboardingFlowState();
}

class _OnboardingFlowState extends State<OnboardingFlow> {
  int step = 0;
  bool busy = false;
  String? error;
  String? completedMessage;
  String? resendMessage;
  Timer? _resendTimer;
  int _resendSeconds = 0;
  bool _showInlineCode = true;

  final emailCtrl = TextEditingController();
  final nameCtrl = TextEditingController();
  final dobCtrl = TextEditingController();
  final phoneCtrl = TextEditingController();
  final passwordCtrl = TextEditingController();
  final confirmCtrl = TextEditingController();
  final customHobbyCtrl = TextEditingController();
  final customPassionCtrl = TextEditingController();
  final familyCtrl = TextEditingController();
  final verifyCodeCtrl = TextEditingController();

  String department = departments.first;
  String batchYear = batchYears.first;
  bool hidePassword = true;
  bool hideConfirm = true;
  bool familyConsent = false;

  final List<_InterestItem> hobbies = [];
  final List<_InterestItem> passions = [];
  final List<_AchievementItem> achievements = [];

  @override
  void initState() {
    super.initState();
    final prefilled = widget.initialEmail?.trim().toLowerCase() ?? '';
    if (prefilled.isNotEmpty) {
      emailCtrl.text = prefilled;
      step = extractedRoll != null ? 1 : 0;
    }
  }

  @override
  void dispose() {
    emailCtrl.dispose();
    nameCtrl.dispose();
    dobCtrl.dispose();
    phoneCtrl.dispose();
    passwordCtrl.dispose();
    confirmCtrl.dispose();
    customHobbyCtrl.dispose();
    customPassionCtrl.dispose();
    familyCtrl.dispose();
    verifyCodeCtrl.dispose();
    _resendTimer?.cancel();
    super.dispose();
  }

  void _startResendCooldown() {
    _resendTimer?.cancel();
    setState(() => _resendSeconds = 60);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSeconds <= 1) {
        timer.cancel();
        setState(() => _resendSeconds = 0);
      } else {
        setState(() => _resendSeconds--);
      }
    });
  }

  Future<void> _resendVerification() async {
    if (_resendSeconds > 0 || busy) return;
    final targetEmail = emailCtrl.text.trim().toLowerCase();
    if (targetEmail.isEmpty) return;
    setState(() {
      busy = true;
      error = null;
      resendMessage = null;
    });
    try {
      await widget.session.api.request(
        '/api/auth/email-link',
        method: 'POST',
        body: {'email': targetEmail},
        authenticated: false,
      );
      if (mounted) {
        setState(() => resendMessage = 'A fresh verification email was sent.');
        _startResendCooldown();
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _verifyInlineCode() async {
    final code = verifyCodeCtrl.text.trim();
    if (code.isEmpty) {
      setState(() => error = 'Enter the verification code from your email.');
      return;
    }
    setState(() {
      busy = true;
      error = null;
      resendMessage = null;
    });
    try {
      final result = record(
        await widget.session.api.request(
          '/api/onboarding/verify-email',
          method: 'POST',
          body: {'token': code},
          authenticated: false,
        ),
      );
      if (result['token'] != null) {
        await widget.session.adopt(result);
        if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
      } else if (mounted) {
        setState(
          () => resendMessage = str(
            result['message'],
            'Email verified! You can now sign in.',
          ),
        );
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String? get extractedRoll {
    final match = RegExp(
      kiitEmailRegex,
      caseSensitive: false,
    ).firstMatch(emailCtrl.text.trim());
    return match?.group(1)?.toUpperCase();
  }

  String? validateDob(String raw) {
    final v = raw.trim();
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(v)) {
      return 'Enter date of birth in YYYY-MM-DD format.';
    }
    final parsed = DateTime.tryParse('${v}T00:00:00Z');
    if (parsed == null || parsed.toIso8601String().substring(0, 10) != v) {
      return 'Enter a valid calendar date.';
    }
    final now = DateTime.now().toUtc();
    if (parsed.isAfter(now)) return 'Date of birth cannot be in the future.';
    var age = now.year - parsed.year;
    if (now.month < parsed.month ||
        (now.month == parsed.month && now.day < parsed.day)) {
      age--;
    }
    if (age < 15 || age > 100) {
      return 'Age must be between 15 and 100 years.';
    }
    return null;
  }

  Future<void> pickDob() async {
    final now = DateTime.now();
    final firstDate = DateTime(now.year - 100);
    final lastDate = DateTime(now.year - 15, now.month, now.day);
    final parsed = DateTime.tryParse(dobCtrl.text.trim());
    final initial = parsed == null || parsed.isBefore(firstDate) || parsed.isAfter(lastDate)
        ? DateTime(now.year - 20, now.month, now.day)
        : parsed;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: firstDate,
      lastDate: lastDate,
    );
    if (picked != null && mounted) {
      final mm = picked.month.toString().padLeft(2, '0');
      final dd = picked.day.toString().padLeft(2, '0');
      setState(() => dobCtrl.text = '${picked.year}-$mm-$dd');
    }
  }

  Future<void> nextStep() async {
    setState(() => error = null);
    if (step == 0) {
      final email = emailCtrl.text.trim().toLowerCase();
      final roll = extractedRoll;
      if (roll == null || email.length > 254 || roll.length > 32) {
        setState(
          () => error =
              'Use your KIIT institutional email (rollnumber@kiit.ac.in, max 32-char roll number).',
        );
        return;
      }
      setState(() => busy = true);
      try {
        final result = record(
          await widget.session.api.request(
            '/api/onboarding/check-email',
            method: 'POST',
            body: {'email': email},
            authenticated: false,
          ),
        );
        if (result['available'] == false) {
          if (mounted) {
            setState(
              () => error = str(
                result['message'],
                'This email cannot be used for onboarding.',
              ),
            );
          }
          return;
        }
        if (mounted) setState(() => step = 1);
      } catch (e) {
        if (mounted) setState(() => error = e.toString());
      } finally {
        if (mounted) setState(() => busy = false);
      }
      return;
    }

    if (step == 1) {
      final name = nameCtrl.text.trim();
      if (name.length < 2 || name.length > 100) {
        setState(
          () => error = 'Full name must be between 2 and 100 characters.',
        );
        return;
      }
      final dobError = validateDob(dobCtrl.text);
      if (dobError != null) {
        setState(() => error = dobError);
        return;
      }
      setState(() => step = 2);
      return;
    }

    if (step == 2) {
      final phone = phoneCtrl.text.trim();
      if (phone.isNotEmpty) {
        final digits = phone.replaceAll(RegExp(r'\D'), '');
        if (digits.length < 10 || digits.length > 15 || phone.length > 24) {
          setState(() => error = 'Phone number must contain 10 to 15 digits.');
          return;
        }
      }
      setState(() => step = 3);
      return;
    }

    if (step == 3) {
      final pwd = passwordCtrl.text;
      if (pwd.length < 8 || pwd.length > 1024) {
        setState(
          () => error = 'Password must be between 8 and 1024 characters.',
        );
        return;
      }
      if (pwd != confirmCtrl.text) {
        setState(() => error = 'Passwords do not match.');
        return;
      }
      setState(() => step = 4);
      return;
    }

    if (step == 4) {
      setState(() => step = 5);
      return;
    }

    if (step == 5) {
      final fam = familyCtrl.text.trim();
      if (fam.length > 1000) {
        setState(
          () => error = 'Family context must be 1000 characters or fewer.',
        );
        return;
      }
      if (fam.isNotEmpty && !familyConsent) {
        setState(
          () => error =
              'Please enable the consent toggle before saving family context.',
        );
        return;
      }
      await submitRegistration();
    }
  }

  Future<void> submitRegistration() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final email = emailCtrl.text.trim().toLowerCase();
      final result = record(
        await widget.session.api.request(
          '/api/onboarding/register',
          method: 'POST',
          authenticated: false,
          body: {
            'personal': {
              'email': email,
              'fullName': nameCtrl.text.trim(),
              'dateOfBirth': dobCtrl.text.trim(),
              'phone': phoneCtrl.text.trim(),
            },
            'academic': {
              'rollNumber': extractedRoll,
              'department': department,
              'batchYear': batchYear,
            },
            'credentials': {
              'password': passwordCtrl.text,
              'confirmPassword': confirmCtrl.text,
            },
            'interests': {
              'hobbies': hobbies
                  .map(
                    (h) => {
                      'name': h.name,
                      'proficiency': h.level,
                      'reason': h.reason.trim(),
                    },
                  )
                  .toList(),
              'passions': passions
                  .map(
                    (p) => {
                      'name': p.name,
                      'proficiency': p.level,
                      'reason': p.reason.trim(),
                    },
                  )
                  .toList(),
            },
            'achievements': achievements
                .map(
                  (a) => {
                    'title': a.title,
                    'category': a.category,
                    'year': a.year,
                    'description': a.description,
                  },
                )
                .toList(),
            'familyContext': {
              'details': familyConsent ? familyCtrl.text.trim() : '',
              'consentGiven': familyConsent,
            },
          },
        ),
      );
      if (result['pendingVerification'] == true) {
        if (mounted) {
          setState(
            () => completedMessage =
                'We sent a verification link and code to ${emailCtrl.text.trim().toLowerCase()}. Open the link or enter the code below.',
          );
          _startResendCooldown();
        }
      } else {
        await widget.session.adopt(result);
        if (mounted) Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> addAchievementDialog() async {
    final titleCtrl = TextEditingController();
    final yearCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    var category = achievementCategories.first;
    final added = await showDialog<_AchievementItem>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Add achievement'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: titleCtrl,
                  maxLength: 120,
                  decoration: const InputDecoration(labelText: 'Title *'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: category,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Category'),
                  items: achievementCategories
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setDialogState(() => category = v);
                  },
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: yearCtrl,
                  maxLength: 16,
                  decoration: const InputDecoration(
                    labelText: 'Year (optional)',
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: descCtrl,
                  maxLength: 500,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Description (optional)',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                final title = titleCtrl.text.trim();
                if (title.isEmpty) return;
                Navigator.pop(
                  ctx,
                  _AchievementItem(
                    title: title,
                    category: category,
                    year: yearCtrl.text.trim(),
                    description: descCtrl.text.trim(),
                  ),
                );
              },
              child: const Text('Add'),
            ),
          ],
        ),
      ),
    );
    titleCtrl.dispose();
    yearCtrl.dispose();
    descCtrl.dispose();
    if (added != null && mounted && achievements.length < 20) {
      setState(() => achievements.add(added));
    }
  }

  void toggleInterest(
    List<_InterestItem> list,
    String name,
    String defaultLevel,
  ) {
    final index = list.indexWhere(
      (item) => item.name.toLowerCase() == name.toLowerCase(),
    );
    setState(() {
      if (index >= 0) {
        list.removeAt(index);
      } else if (list.length < 20) {
        list.add(_InterestItem(name, defaultLevel));
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    const titles = [
      'Institutional email',
      'Identity & birth date',
      'Academic & contact',
      'Create password',
      'Interests & curiosities',
      'Milestones & review',
    ];
    final c = pfColors(context);
    return Screen(
      title: completedMessage != null ? 'Verify your email' : titles[step],
      subtitle: completedMessage != null
          ? 'One quick step before you start'
          : 'Step ${step + 1} of 6',
      children: [
        if (completedMessage == null) ...[
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(value: (step + 1) / 6, minHeight: 5),
          ),
          const SizedBox(height: 16),
        ],
        Surface(
          padding: const EdgeInsets.all(18),
          children: [
            if (completedMessage != null) ...[
              Center(
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: c.primaryContainer,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Icon(
                    Icons.mark_email_read_outlined,
                    size: 28,
                    color: c.onPrimaryContainer,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Check your inbox',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 6),
              Text(
                completedMessage!,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              if (error != null) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: c.errorBg,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    error!,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12.5, color: c.error),
                  ),
                ),
              ],
              if (resendMessage != null) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: c.successBg,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    resendMessage!,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12.5, color: c.success),
                  ),
                ),
              ],
              if (_showInlineCode) ...[
                const SizedBox(height: 16),
                TextField(
                  controller: verifyCodeCtrl,
                  textAlign: TextAlign.center,
                  decoration: const InputDecoration(
                    labelText: 'Verification code',
                    hintText: 'Paste code from email',
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: busy ? null : _verifyInlineCode,
                  child: Text(busy ? 'Verifying...' : 'Verify email'),
                ),
              ],
              const SizedBox(height: 10),
              OutlinedButton.icon(
                icon: const Icon(Icons.refresh_rounded, size: 17),
                onPressed:
                    (_resendSeconds > 0 || busy) ? null : _resendVerification,
                label: Text(
                  _resendSeconds > 0
                      ? 'Resend email in ${_resendSeconds}s'
                      : 'Resend verification email',
                ),
              ),
              const SizedBox(height: 4),
              Center(
                child: TextButton(
                  onPressed: () =>
                      Navigator.of(context).popUntil((route) => route.isFirst),
                  child: const Text('Back to sign in'),
                ),
              ),
            ] else ...[
              if (error != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFCE8E6),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    error!,
                    style: const TextStyle(color: Color(0xFFB3261E)),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              if (step == 0) ...[
                const Text(
                  'Use your college email (rollnumber@kiit.ac.in). Your roll number is derived automatically.',
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  onChanged: (_) => setState(() {}),
                  decoration: const InputDecoration(
                    labelText: 'Institutional email *',
                    hintText: '2024cs101@kiit.ac.in',
                  ),
                ),
                if (extractedRoll != null) ...[
                  const SizedBox(height: 10),
                  Center(
                    child: StatusBadge(
                      'Roll number verified: $extractedRoll',
                      tone: BadgeTone.success,
                      icon: Icons.verified_outlined,
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                Center(
                  child: TextButton(
                    onPressed: () {
                      setState(() {
                        _showInlineCode = true;
                        completedMessage =
                            'Enter the verification code sent to your institutional email.';
                      });
                    },
                    child: const Text('Already have a verification code?'),
                  ),
                ),
              ] else if (step == 1) ...[
                Chip(
                  label: Text('Roll number (locked): ${extractedRoll ?? ''}'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: nameCtrl,
                  maxLength: 100,
                  decoration: const InputDecoration(labelText: 'Full name *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: dobCtrl,
                  keyboardType: TextInputType.datetime,
                  decoration: InputDecoration(
                    labelText: 'Date of birth (YYYY-MM-DD) *',
                    suffixIcon: IconButton(
                      tooltip: 'Pick date',
                      icon: const Icon(Icons.calendar_today_outlined),
                      onPressed: pickDob,
                    ),
                  ),
                ),
              ] else if (step == 2) ...[
                DropdownButtonFormField<String>(
                  initialValue: department,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Department *'),
                  items: departments
                      .map((d) => DropdownMenuItem(value: d, child: Text(d)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => department = v);
                  },
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: batchYear,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Batch year *'),
                  items: batchYears
                      .map((b) => DropdownMenuItem(value: b, child: Text(b)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => batchYear = v);
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  maxLength: 24,
                  decoration: const InputDecoration(
                    labelText: 'Phone number (optional)',
                  ),
                ),
              ] else if (step == 3) ...[
                TextField(
                  controller: passwordCtrl,
                  obscureText: hidePassword,
                  decoration: InputDecoration(
                    labelText: 'Password (min 8 chars) *',
                    suffixIcon: IconButton(
                      icon: Icon(
                        hidePassword ? Icons.visibility : Icons.visibility_off,
                      ),
                      onPressed: () =>
                          setState(() => hidePassword = !hidePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: confirmCtrl,
                  obscureText: hideConfirm,
                  decoration: InputDecoration(
                    labelText: 'Confirm password *',
                    suffixIcon: IconButton(
                      icon: Icon(
                        hideConfirm ? Icons.visibility : Icons.visibility_off,
                      ),
                      onPressed: () =>
                          setState(() => hideConfirm = !hideConfirm),
                    ),
                  ),
                ),
              ] else if (step == 4) ...[
                Text(
                  'Hobbies (outside the classroom)',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: suggestedHobbies
                      .map(
                        (h) => FilterChip(
                          label: Text(h),
                          selected: hobbies.any(
                            (i) => i.name.toLowerCase() == h.toLowerCase(),
                          ),
                          onSelected: (_) =>
                              toggleInterest(hobbies, h, hobbyLevels.first),
                        ),
                      )
                      .toList(),
                ),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: customHobbyCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Add custom hobby',
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        final v = customHobbyCtrl.text.trim();
                        if (v.isNotEmpty) {
                          toggleInterest(hobbies, v, hobbyLevels.first);
                          customHobbyCtrl.clear();
                        }
                      },
                      child: const Text('Add'),
                    ),
                  ],
                ),
                for (final item in hobbies)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Row(
                      children: [
                        Expanded(child: Text(item.name)),
                        DropdownButton<String>(
                          value: item.level,
                          items: hobbyLevels
                              .map(
                                (l) => DropdownMenuItem(
                                  value: l,
                                  child: Text(label(l)),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => item.level = v);
                          },
                        ),
                      ],
                    ),
                  ),
                const Divider(height: 28),
                Text(
                  'Passions & curiosities',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: suggestedPassions
                      .map(
                        (p) => FilterChip(
                          label: Text(p),
                          selected: passions.any(
                            (i) => i.name.toLowerCase() == p.toLowerCase(),
                          ),
                          onSelected: (_) =>
                              toggleInterest(passions, p, passionLevels.first),
                        ),
                      )
                      .toList(),
                ),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: customPassionCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Add custom passion',
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        final v = customPassionCtrl.text.trim();
                        if (v.isNotEmpty) {
                          toggleInterest(passions, v, passionLevels.first);
                          customPassionCtrl.clear();
                        }
                      },
                      child: const Text('Add'),
                    ),
                  ],
                ),
                for (final item in passions)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Row(
                      children: [
                        Expanded(child: Text(item.name)),
                        DropdownButton<String>(
                          value: item.level,
                          items: passionLevels
                              .map(
                                (l) => DropdownMenuItem(
                                  value: l,
                                  child: Text(label(l)),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => item.level = v);
                          },
                        ),
                      ],
                    ),
                  ),
              ] else ...[
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Achievements (${achievements.length})',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    TextButton.icon(
                      onPressed: addAchievementDialog,
                      icon: const Icon(Icons.add),
                      label: const Text('Add'),
                    ),
                  ],
                ),
                for (var i = 0; i < achievements.length; i++)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(achievements[i].title),
                    subtitle: Text(
                      [
                        achievements[i].category,
                        if (achievements[i].year.isNotEmpty)
                          achievements[i].year,
                      ].join(' · '),
                    ),
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () => setState(() => achievements.removeAt(i)),
                    ),
                  ),
                const Divider(height: 24),
                TextField(
                  controller: familyCtrl,
                  maxLength: 1000,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Personal / family context (optional)',
                  ),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('I consent to saving my family context'),
                  value: familyConsent,
                  onChanged: (v) => setState(() => familyConsent = v),
                ),
                const Divider(height: 24),
                Text(
                  'Summary: ${nameCtrl.text.trim()} (${extractedRoll ?? ''}) · $department · $batchYear',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
              const SizedBox(height: 18),
              FilledButton(
                onPressed: busy ? null : nextStep,
                child: Text(
                  busy
                      ? 'Please wait…'
                      : step == 5
                      ? 'Create account'
                      : 'Continue',
                ),
              ),
              if (step > 0)
                TextButton(
                  onPressed: busy
                      ? null
                      : () => setState(() {
                          error = null;
                          step--;
                        }),
                  child: const Text('Previous step'),
                ),
            ],
          ],
        ),
      ],
    );
  }
}
