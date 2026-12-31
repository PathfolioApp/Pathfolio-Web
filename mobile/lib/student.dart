import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';

import 'account.dart';
import 'api.dart';
import 'push.dart';
import 'ui.dart';

const opportunities = '/api/opportunities';

class Dashboard extends StatelessWidget {
  const Dashboard(this.session, {super.key, required this.onNavigate});
  final Session session;
  final ValueChanged<int> onNavigate;
  @override
  Widget build(BuildContext context) {
    final api = session.api;
    final firstName = str(
      record(session.account['personal'])['fullName'],
      'student',
    ).trim().split(' ').first;
    return RemoteScreen(
      title: 'Welcome, $firstName',
      subtitle: 'Your student workspace',
      nested: false,
      load: () async => Future.wait([
        session.can('announcement.view')
            ? api.get('/api/announcements')
            : Future.value(<String, dynamic>{}),
        session.can('opportunity.view')
            ? api.get('$opportunities/stats')
            : Future.value(<String, dynamic>{}),
      ]),
      content: (data, refresh) {
        final results = data as List<Json>;
        final aggregate = record(results.last['stats']);
        final stats = aggregate['me'] is Map
            ? record(aggregate['me'])
            : aggregate;
        final announcements = records(results.first['items']);
        return [
          if (session.can('opportunity.view'))
            Container(
              margin: const EdgeInsets.only(bottom: 16),
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(24),
                gradient: const LinearGradient(
                  colors: [Color(0xff1e3f2b), Color(0xff416c51)],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.work_outline, color: Color(0xffcfe1d3)),
                  const SizedBox(height: 12),
                  Text(
                    'Placement activity',
                    style: Theme.of(
                      context,
                    ).textTheme.headlineSmall?.copyWith(color: Colors.white),
                  ),
                  if (stats.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 22,
                      runSpacing: 10,
                      children: [
                        for (final metric
                            in stats.entries
                                .where((e) => e.value is num)
                                .take(4))
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                str(metric.value),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 22,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                label(metric.key),
                                style: const TextStyle(
                                  color: Color(0xffdce8df),
                                ),
                              ),
                            ],
                          ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 14),
                  FilledButton.tonal(
                    onPressed: () => onNavigate(1),
                    child: const Text('Browse opportunities'),
                  ),
                ],
              ),
            ),
          if (session.can('announcement.view'))
            Surface(
              title: 'Campus announcements',
              children: [
                if (announcements.isEmpty) const Text('No new announcements.'),
                for (final item in announcements.take(3))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.campaign_outlined),
                    title: Text(str(item['title'], 'Announcement')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () =>
                        openPage(context, Inbox(session, announcements: true)),
                  ),
                TextButton(
                  onPressed: () =>
                      openPage(context, Inbox(session, announcements: true)),
                  child: const Text('All announcements'),
                ),
              ],
            ),
          if (session.can('profile.view'))
            Surface(
              title: 'Your profile',
              children: [
                const Text('Manage your education, experience and portfolio.'),
                ActionRow([
                  OutlinedButton(
                    onPressed: () => onNavigate(3),
                    child: const Text('Open profile'),
                  ),
                ]),
              ],
            ),
        ];
      },
    );
  }
}

class Inbox extends StatelessWidget {
  const Inbox(this.session, {super.key, this.announcements = false});
  final Session session;
  final bool announcements;
  @override
  Widget build(BuildContext context) {
    final path = announcements ? '/api/announcements' : '/api/notifications';
    final canMark = announcements || session.can('notification.update');
    return RemoteScreen(
      title: announcements ? 'Announcements' : 'Notifications',
      load: () => session.api.get(path),
      content: (data, refresh) {
        final items = records(
          record(data)[announcements ? 'items' : 'notifications'],
        );
        Future<void> mutate(String endpoint, String method) async {
          await session.api.request(endpoint, method: method);
          await refresh();
        }

        return [
          if (items.isEmpty)
            const Surface(children: [Text('You’re all caught up.')]),
          if (!announcements && canMark && items.isNotEmpty) ...[
            ActionRow([
              ActionButton(
                'Mark all as read',
                () => mutate('$path/read-all', 'PATCH'),
              ),
              ActionButton('Clear inbox', () async {
                if (await confirm(
                  context,
                  'Clear notifications?',
                  'Remove all notifications from your inbox.',
                )) {
                  await mutate(path, 'DELETE');
                }
              }),
            ]),
            const SizedBox(height: 14),
          ],
          for (final item in items)
            Surface(
              title: str(item['title'], 'Update'),
              children: [
                Text(
                  str(item['publishAt'] ?? item['createdAt']).split('T').first,
                ),
                const SizedBox(height: 7),
                Text(str(item['message'] ?? item['body'] ?? item['content'])),
                if (canMark &&
                    item['isRead'] != true &&
                    item['read'] != true &&
                    item['readAt'] == null)
                  ActionRow([
                    ActionButton(
                      'Mark as read',
                      () => mutate('$path/${id(item['id'])}/read', 'PATCH'),
                    ),
                  ]),
              ],
            ),
        ];
      },
    );
  }
}

class Placements extends StatefulWidget {
  const Placements(this.session, {super.key});
  final Session session;
  @override
  State<Placements> createState() => _PlacementsState();
}

class _PlacementsState extends State<Placements> {
  String tab = 'jobs';
  String search = '';
  String company = '';

  @override
  Widget build(BuildContext context) {
    final api = widget.session.api;
    if (!widget.session.can('opportunity.view')) {
      return const Screen(
        title: 'Placements',
        nested: false,
        children: [Text('Placements are unavailable for this account.')],
      );
    }
    final path = switch (tab) {
      'applications' => '$opportunities/mine',
      'saved' => '$opportunities/saved-searches',
      _ => opportunities,
    };
    return RemoteScreen(
      key: ValueKey(tab),
      title: 'Placements',
      nested: false,
      load: () => api.get(path),
      content: (data, refresh) {
        final field = switch (tab) {
          'applications' => 'applications',
          'saved' => 'savedSearches',
          _ => 'jobPosts',
        };
        final items = records(record(data)[field])
            .where(
              (item) =>
                  tab != 'jobs' ||
                  ('${item['title']} ${item['companyName']} ${item['description']}'
                          .toLowerCase()
                          .contains(search.toLowerCase().trim()) &&
                      str(
                        item['companyName'],
                      ).toLowerCase().contains(company.toLowerCase().trim())),
            )
            .toList();
        final tabs = {
          'jobs': 'Opportunities',
          if (widget.session.can('application.view'))
            'applications': 'Applications',
          'saved': 'Saved searches',
        };
        return [
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final item in tabs.entries)
                ChoiceChip(
                  label: Text(item.value),
                  selected: tab == item.key,
                  onSelected: (_) => setState(() => tab = item.key),
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (tab == 'jobs') ...[
            TextFormField(
              initialValue: search,
              onChanged: (value) => setState(() => search = value),
              decoration: const InputDecoration(
                labelText: 'Search opportunities',
                prefixIcon: Icon(Icons.search),
              ),
            ),
            ActionRow([
              ActionButton(
                company.isEmpty ? 'Filters' : 'Company: $company',
                () async {
                  await openPage(
                    context,
                    Builder(
                      builder: (route) => Screen(
                        title: 'Opportunity filters',
                        children: [
                          Surface(
                            children: [
                              Editor(
                                fields: const [FieldSpec('company', 'Company')],
                                initial: {'company': company},
                                button: 'Apply filters',
                                submit: (values) async {
                                  if (mounted) {
                                    setState(
                                      () => company = str(values['company']),
                                    );
                                  }
                                  if (route.mounted) Navigator.pop(route);
                                },
                              ),
                            ],
                          ),
                          Surface(
                            children: [
                              Editor(
                                fields: const [
                                  FieldSpec(
                                    'name',
                                    'Search name',
                                    required: true,
                                  ),
                                ],
                                button: 'Save current search',
                                submit: (values) async {
                                  await api.request(
                                    '$opportunities/saved-searches',
                                    method: 'POST',
                                    body: {
                                      ...values,
                                      'query': {
                                        'search': search,
                                        'company': company,
                                      },
                                    },
                                  );
                                  if (route.mounted) Navigator.pop(route);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
                icon: Icons.tune,
              ),
            ]),
            const SizedBox(height: 14),
          ],
          if (items.isEmpty)
            const Surface(children: [Text('Nothing to show here yet.')]),
          for (final item in items)
            if (tab == 'jobs')
              Surface(
                title: str(item['title'], 'Opportunity'),
                children: [
                  Text(
                    [item['companyName'], item['location'], item['workMode']]
                        .map((value) => str(value))
                        .where((value) => value.isNotEmpty)
                        .join(' · '),
                  ),
                  ActionRow([
                    OutlinedButton(
                      onPressed: () async {
                        await openPage(context, Job(widget.session, item));
                        if (context.mounted) {
                          await refresh();
                        }
                      },
                      child: const Text('View opportunity'),
                    ),
                  ]),
                ],
              )
            else if (tab == 'applications')
              Surface(
                title: str(record(item['job'])['title'], 'Application'),
                children: [
                  Text(label(str(item['status']))),
                  ActionRow([
                    OutlinedButton(
                      onPressed: () => openPage(
                        context,
                        RemoteScreen(
                          title: 'Application timeline',
                          load: () => api.get(
                            '$opportunities/mine/${id(item['id'])}/timeline',
                          ),
                          content: (data, _) => [
                            Surface(
                              children: [facts(record(data)['timeline'] ?? [])],
                            ),
                          ],
                        ),
                      ),
                      child: const Text('View timeline'),
                    ),
                  ]),
                ],
              )
            else
              Surface(
                title: str(item['name'], 'Saved search'),
                children: [
                  ActionRow([
                    OutlinedButton(
                      onPressed: () => setState(() {
                        final query = record(item['query']);
                        search = str(query['search'] ?? query['q']);
                        company = str(query['company']);
                        tab = 'jobs';
                      }),
                      child: const Text('Run search'),
                    ),
                    ActionButton('Remove', () async {
                      if (!await confirm(
                        context,
                        'Remove saved search?',
                        'This saved search will be deleted.',
                      )) {
                        return;
                      }
                      await api.request(
                        '$opportunities/saved-searches/${id(item['id'])}',
                        method: 'DELETE',
                      );
                      await refresh();
                    }),
                  ]),
                ],
              ),
        ];
      },
    );
  }
}

class Job extends StatefulWidget {
  const Job(this.session, this.job, {super.key});
  final Session session;
  final Json job;
  @override
  State<Job> createState() => _JobState();
}

class _JobState extends State<Job> {
  bool submitted = false;
  @override
  Widget build(BuildContext context) {
    final job = widget.job;
    final session = widget.session;
    final api = session.api;
    final path = '$opportunities/${id(job['id'])}';
    final applicationUrl = str(job['applicationUrl']);
    final hasApplied = submitted || job['hasApplied'] == true;
    final deadlinePassed = job['deadlinePassed'] == true;
    final campusApplication =
        !hasApplied && !deadlinePassed && applicationUrl.isEmpty;
    return RemoteScreen(
      title: str(job['title'], 'Opportunity'),
      subtitle: str(job['companyName']),
      load: () => Future.wait<Object?>([
        api.get('$path/eligibility'),
        if (campusApplication &&
            session.can('resume.view') &&
            session.can('application.create'))
          api.request('/api/resumes')
        else
          Future.value([]),
      ]),
      content: (data, _) {
        final results = data as List<Object?>;
        final result = record(results.first);
        final eligibility = record(result['eligibility'] ?? result);
        final resumes = records(results.last);
        final fields = records(record(job['applicationForm'])['fields']);
        return [
          Surface(
            title: 'Job details',
            children: [
              Text(
                str(
                  job['description'],
                  'Details will be shared by the employer.',
                ),
              ),
              const SizedBox(height: 14),
              facts({
                for (final key in [
                  'location',
                  'workMode',
                  'employmentType',
                  'applicationDeadline',
                  'salaryRange',
                  'requiredSkills',
                ])
                  key: job[key],
              }),
            ],
          ),
          Surface(
            title: 'Eligibility',
            children: [
              Text(
                eligibility['eligible'] == false
                    ? 'You don’t meet the current requirements.'
                    : 'You meet the current requirements.',
              ),
              if (eligibility['issues'] is List) facts(eligibility['issues']),
            ],
          ),
          if (records(job['attachments']).isNotEmpty)
            Surface(
              title: 'From the hiring team',
              children: [
                for (final attachment in records(job['attachments']))
                  ActionButton(
                    str(attachment['name'], 'Open attachment'),
                    () => external(str(attachment['url'])),
                    icon: Icons.open_in_new,
                  ),
              ],
            ),
          if (hasApplied)
            const Surface(
              title: 'Application submitted',
              children: [Text('Track its progress under Applications.')],
            )
          else if (deadlinePassed)
            const Surface(
              title: 'Applications closed',
              children: [Text('The deadline for this opportunity has passed.')],
            )
          else if (applicationUrl.isNotEmpty &&
              eligibility['eligible'] != false)
            Surface(
              title: 'Apply on the company site',
              children: [
                const Text('Track your application with the employer.'),
                ActionRow([
                  ActionButton(
                    'Open company site',
                    () => external(applicationUrl),
                    primary: true,
                    icon: Icons.open_in_new,
                  ),
                ]),
              ],
            )
          else if (campusApplication &&
              session.can('application.create') &&
              eligibility['eligible'] != false)
            Surface(
              title: 'Application',
              children: [
                const Text(
                  'Your resume and a snapshot of your academic details, contact information, links and projects will be shared with the employer.',
                ),
                const SizedBox(height: 12),
                Editor(
                  button: 'Submit application',
                  fields: [
                    if (resumes.isNotEmpty)
                      FieldSpec(
                        'resumeId',
                        'Resume',
                        options: {
                          '': 'Use primary resume',
                          for (final resume in resumes)
                            str(resume['id']): str(
                              resume['filename'],
                              'Resume',
                            ),
                        },
                      ),
                    for (final field in fields)
                      FieldSpec(
                        str(field['id']),
                        str(field['label']),
                        required: field['required'] == true,
                        lines: field['type'] == 'textarea' ? 3 : 1,
                        type: field['type'] == 'number'
                            ? TextInputType.number
                            : null,
                        options: field['options'] is List
                            ? {
                                for (final option in field['options'] as List)
                                  str(record(option)['value'] ?? option): str(
                                    record(option)['label'] ?? option,
                                  ),
                              }
                            : const {},
                      ),
                  ],
                  submit: (values) async {
                    final resume = str(values.remove('resumeId'));
                    await api.request(
                      '$path/applications',
                      method: 'POST',
                      body: {
                        'answers': values,
                        if (resume.isNotEmpty) 'resumeId': resume,
                      },
                    );
                    if (mounted) setState(() => submitted = true);
                  },
                ),
              ],
            ),
        ];
      },
    );
  }
}

class More extends StatelessWidget {
  const More(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) => Screen(
    title: 'More',
    nested: false,
    children: [
      Surface(
        title: 'Student workspace',
        children: [
          if (session.can('story.view'))
            tile(
              context,
              Icons.auto_stories_outlined,
              'My story',
              Story(session),
            ),
          if (session.can('announcement.view'))
            tile(
              context,
              Icons.campaign_outlined,
              'Announcements',
              Inbox(session, announcements: true),
            ),
          if (session.can('notification.view'))
            tile(
              context,
              Icons.notifications_none,
              'Notifications',
              Inbox(session),
            ),
          if (session.can('profile.share'))
            tile(
              context,
              Icons.share_outlined,
              'Public profile sharing',
              PublicSharing(session),
            ),
        ],
      ),
      Surface(
        title: 'Account',
        children: [
          if (session.can('account.manage'))
            tile(
              context,
              Icons.settings_outlined,
              'Settings and security',
              Settings(session),
            ),
          ListTile(
            leading: const Icon(Icons.policy_outlined),
            title: const Text('Privacy policy'),
            onTap: () async {
              try {
                await external('$webOrigin/privacy');
              } catch (error) {
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(SnackBar(content: Text('$error')));
                }
              }
            },
          ),
          ActionRow([
            ActionButton('Sign out', session.signOut, icon: Icons.logout),
          ]),
        ],
      ),
    ],
  );

  Widget tile(BuildContext context, IconData icon, String title, Widget page) =>
      ListTile(
        leading: Icon(icon),
        title: Text(title),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => openPage(context, page),
      );
}

class Story extends StatelessWidget {
  const Story(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    const path = '/api/story/me/summary';
    return RemoteScreen(
      title: 'My story',
      load: () => Future.wait([
        session.api.get(path),
        if (session.can('profile.view'))
          session.api.get('/api/profile')
        else
          Future.value(<String, dynamic>{}),
      ]),
      content: (data, refresh) {
        final result = data as List<Json>;
        final rawSummary = result.first['summary'] ?? result.first['story'];
        final summaryMap = rawSummary is Map
            ? record(rawSummary)
            : <String, dynamic>{};
        final summaryText = rawSummary is String
            ? rawSummary.trim()
            : str(summaryMap['summary']).trim();
        final highlights =
            (summaryMap['highlights'] is List
                    ? summaryMap['highlights'] as List
                    : const [])
                .map((e) => e.toString().trim())
                .where((e) => e.isNotEmpty)
                .toList();
        final themes =
            (summaryMap['themes'] is List
                    ? summaryMap['themes'] as List
                    : const [])
                .map((e) => e.toString().trim())
                .where((e) => e.isNotEmpty)
                .toList();
        final hasSummary = summaryText.isNotEmpty;
        final profile = record(result.last['student']);
        return [
          Surface(
            title: 'Story summary',
            children: [
              if (!hasSummary)
                Text(
                  str(
                    summaryMap['note'],
                    'Generate a summary from your academic and career experience.',
                  ),
                )
              else ...[
                Text(summaryText),
                if (highlights.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  for (final item in highlights)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Text('• $item'),
                    ),
                ],
                if (themes.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final theme in themes) Chip(label: Text(theme)),
                    ],
                  ),
                ],
              ],
              if (session.can('story.generate'))
                ActionRow([
                  ActionButton(
                    !hasSummary ? 'Generate summary' : 'Regenerate summary',
                    () async {
                      if (!await confirm(
                        context,
                        'Generate story summary?',
                        'Pathfolio will send selected profile details to its configured AI provider.',
                      )) {
                        return;
                      }
                      await session.api.request(
                        path,
                        method: 'POST',
                        body: {'regenerate': hasSummary},
                      );
                      await refresh();
                    },
                    primary: true,
                  ),
                ]),
            ],
          ),
          for (final section in ['achievements', 'projects', 'internships'])
            if (records(profile[section]).isNotEmpty)
              Surface(
                title: label(section),
                children: [facts(profile[section])],
              ),
        ];
      },
    );
  }
}

class PublicSharing extends StatelessWidget {
  const PublicSharing(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    const path = '/api/public-profile/me';
    final storageKey = 'pathfolio.share.${session.account['id']}';
    Future<void> createLink(Json values) async {
      final result = record(
        await session.api.request(path, method: 'POST', body: values),
      );
      final url = str(result['url']);
      if (url.isEmpty) {
        throw const ApiException('Pathfolio did not return the public link.');
      }
      await session.storage.write(key: storageKey, value: url);
    }

    return RemoteScreen(
      title: 'Public profile sharing',
      load: () async => {
        ...await session.api.get(path),
        'url': await session.storage.read(key: storageKey),
      },
      content: (data, refresh) {
        final result = record(data);
        final share = record(result['share']);
        final enabled = share['enabled'] == true;
        final url = str(result['url'] ?? share['url']);
        return [
          Surface(
            title: enabled ? 'Public link active' : 'Create a public link',
            children: [
              if (enabled) Text('${str(share['viewCount'], '0')} views'),
              Editor(
                key: ValueKey(
                  '${share['bio']}-${share['includeResume']}-$enabled',
                ),
                fields: const [
                  FieldSpec('bio', 'Public bio', lines: 3),
                  FieldSpec(
                    'includeResume',
                    'Include primary resume',
                    toggle: true,
                  ),
                ],
                initial: share,
                button: enabled ? 'Save link settings' : 'Create link',
                submit: (values) async {
                  if (enabled) {
                    await session.api.request(
                      path,
                      method: 'PATCH',
                      body: values,
                    );
                  } else {
                    await createLink(values);
                  }
                  await refresh();
                },
              ),
              if (enabled)
                ActionRow([
                  if (url.isNotEmpty)
                    ActionButton('Share public link', () async {
                      final resolved = Uri.parse(webOrigin).resolve(url);
                      if (resolved.scheme != 'https' ||
                          resolved.host != Uri.parse(webOrigin).host) {
                        throw const ApiException(
                          'Invalid public profile link.',
                        );
                      }
                      await SharePlus.instance.share(
                        ShareParams(text: resolved.toString()),
                      );
                    }, icon: Icons.share_outlined)
                  else
                    ActionButton('Replace public link', () async {
                      if (!await confirm(
                        context,
                        'Replace public link?',
                        'The existing link will stop working.',
                      )) {
                        return;
                      }
                      await createLink({
                        'bio': share['bio'],
                        'includeResume': share['includeResume'],
                      });
                      await refresh();
                    }),
                  ActionButton('Revoke link', () async {
                    if (!await confirm(
                      context,
                      'Revoke public link?',
                      'Anyone with the existing link will lose access.',
                    )) {
                      return;
                    }
                    await session.api.request(path, method: 'DELETE');
                    await session.storage.delete(key: storageKey);
                    await refresh();
                  }),
                ]),
            ],
          ),
        ];
      },
    );
  }
}

class Settings extends StatelessWidget {
  const Settings(this.session, {super.key});
  final Session session;
  static const visibilitySections = {
    'personal': 'Personal information',
    'academic': 'Academic credentials',
    'interests': 'Interests and passions',
    'achievements': 'Achievements and badges',
    'familyContext': 'Family context',
  };
  @override
  Widget build(BuildContext context) => RemoteScreen(
    title: 'Settings and security',
    load: () => Future.wait([
      session.api.get('/api/settings/privacy'),
      session.api.get('/api/auth/sessions'),
    ]),
    content: (data, refresh) {
      final results = data as List<Json>;
      final settings = record(
        record(results.first['student'])['profileSettings'],
      );
      return [
        Surface(
          title: 'Account security',
          children: [
            OutlinedButton(
              onPressed: () =>
                  openPage(context, AccountScreen(session, 'change')),
              child: const Text('Change password'),
            ),
            for (final item in records(results.last['sessions']))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  item['current'] == true
                      ? 'This session'
                      : str(item['userAgent'], 'Another session'),
                ),
                subtitle: Text(str(item['createdAt'])),
                trailing: IconButton(
                  icon: const Icon(Icons.logout),
                  tooltip: 'Revoke session',
                  onPressed: () async {
                    if (!await confirm(
                      context,
                      'Revoke session?',
                      'The device will need to sign in again.',
                    )) {
                      return;
                    }
                    try {
                      await session.api.request(
                        '/api/auth/sessions/${id(item['id'])}',
                        method: 'DELETE',
                      );
                      if (item['current'] == true) {
                        await session.clear();
                      } else {
                        await refresh();
                      }
                    } catch (error) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(
                          context,
                        ).showSnackBar(SnackBar(content: Text('$error')));
                      }
                    }
                  },
                ),
              ),
            ActionButton('Sign out all devices', () async {
              if (!await confirm(
                context,
                'Sign out all devices?',
                'This ends every active session.',
              )) {
                return;
              }
              await session.api.request(
                '/api/settings/security/sessions/revoke-all',
                method: 'POST',
              );
              await session.clear();
            }),
          ],
        ),
        if (session.can('notification.view')) PushSettings(session),
        Surface(
          title: 'Profile privacy',
          children: [
            Editor(
              initial: {
                'visibility': settings['visibility'] == 'shareable'
                    ? 'shareable'
                    : 'private',
                for (final key in visibilitySections.keys)
                  key: record(settings['fieldVisibility'])[key] ?? 'student',
              },
              fields: [
                const FieldSpec(
                  'visibility',
                  'Visibility',
                  required: true,
                  options: {'private': 'Private', 'shareable': 'Shareable'},
                ),
                for (final entry in visibilitySections.entries)
                  FieldSpec(
                    entry.key,
                    entry.value,
                    required: true,
                    options: const {
                      'student': 'Only me',
                      'staff': 'College staff',
                      'shareable': 'Shareable profile',
                    },
                  ),
              ],
              submit: (values) async {
                await session.api.request(
                  '/api/settings/privacy',
                  method: 'PATCH',
                  body: {
                    'visibility': values['visibility'],
                    'fieldVisibility': {
                      ...record(settings['fieldVisibility']),
                      for (final key in visibilitySections.keys)
                        key: values[key],
                    },
                  },
                );
                await refresh();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Privacy settings saved.')),
                  );
                }
              },
            ),
          ],
        ),
        Surface(
          title: 'Account deletion',
          children: [
            ActionButton('Delete account', () async {
              if (!await confirm(
                context,
                'Permanently delete your account?',
                'Your account and student record will be deleted.',
              )) {
                return;
              }
              await session.api.request(
                '/api/profile/account',
                method: 'DELETE',
              );
              await session.clear();
            }, icon: Icons.delete_outline),
          ],
        ),
      ];
    },
  );
}
