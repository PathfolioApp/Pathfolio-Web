import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:share_plus/share_plus.dart';

import 'account.dart';
import 'api.dart';
import 'push.dart';
import 'timers.dart';
import 'ui.dart';

const opportunities = '/api/opportunities';
const _bookmarksKey = 'pathfolio.saved_jobs.v1';

BadgeTone statusTone(String status) {
  final s = status.toLowerCase();
  if (s.contains('select') || s.contains('offer') || s.contains('hired')) {
    return BadgeTone.success;
  }
  if (s.contains('shortlist') || s.contains('interview') || s.contains('review')) {
    return BadgeTone.warning;
  }
  if (s.contains('reject') || s.contains('withdraw') || s.contains('close')) {
    return BadgeTone.error;
  }
  return BadgeTone.primary;
}

class Dashboard extends StatelessWidget {
  const Dashboard(this.session, {super.key, required this.onNavigate});
  final Session session;
  final ValueChanged<int> onNavigate;

  @override
  Widget build(BuildContext context) {
    final api = session.api;
    final c = pfColors(context);
    final timerCtrl = TimerScope.maybeOf(context);
    final personal = record(session.account['personal']);
    final firstName = str(personal['fullName'], 'student').trim().split(' ').first;
    final academic = record(session.account['academic']);

    // Compute lightweight profile completeness percentage from account snapshot
    final checks = [
      str(personal['fullName']).isNotEmpty,
      str(personal['phone']).isNotEmpty,
      str(personal['headline']).isNotEmpty,
      str(academic['department']).isNotEmpty,
      academic['cgpa'] != null,
      records(session.account['projects']).isNotEmpty,
      records(session.account['internships']).isNotEmpty,
    ];
    final completion =
        (checks.where((v) => v).length / checks.length * 100).round();

    return RemoteScreen(
      title: 'Welcome, $firstName',
      subtitle: str(
        academic['department'],
        'Your student career workspace',
      ),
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
        final stats =
            aggregate['me'] is Map ? record(aggregate['me']) : aggregate;
        final announcements = records(results.first['items']);
        final metrics = stats.entries.where((e) => e.value is num).take(4).toList();

        return [
          if (session.can('opportunity.view'))
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(20),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [c.heroStart, c.heroEnd],
                ),
                boxShadow: [
                  BoxShadow(
                    color: c.heroStart.withValues(alpha: 0.22),
                    blurRadius: 16,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(
                          Icons.work_outline_rounded,
                          size: 18,
                          color: Color(0xffdce8df),
                        ),
                      ),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Text(
                          'Placement activity',
                          style: TextStyle(
                            fontFamily: 'Newsreader',
                            fontSize: 19,
                            fontWeight: FontWeight.w500,
                            color: Colors.white,
                          ),
                        ),
                      ),
                      InkWell(
                        borderRadius: BorderRadius.circular(999),
                        onTap: () => onNavigate(1),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 11,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'Browse',
                                style: TextStyle(
                                  fontFamily: 'Inter',
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: Colors.white,
                                ),
                              ),
                              SizedBox(width: 3),
                              Icon(
                                Icons.arrow_forward_rounded,
                                size: 13,
                                color: Colors.white,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (metrics.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        for (var i = 0; i < metrics.length; i++) ...[
                          if (i > 0) const SizedBox(width: 6),
                          Expanded(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 9,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.10),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    str(metrics[i].value),
                                    style: const TextStyle(
                                      fontFamily: 'Inter',
                                      color: Colors.white,
                                      fontSize: 19,
                                      fontWeight: FontWeight.w600,
                                      height: 1.1,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  FittedBox(
                                    fit: BoxFit.scaleDown,
                                    alignment: Alignment.centerLeft,
                                    child: Text(
                                      switch (metrics[i].key.toLowerCase()) {
                                        'applications' => 'Applied',
                                        'shortlisted' => 'Shortlisted',
                                        'interviews' => 'Interviews',
                                        'selected' => 'Selected',
                                        _ => label(metrics[i].key),
                                      },
                                      maxLines: 1,
                                      style: const TextStyle(
                                        fontFamily: 'Inter',
                                        color: Color(0xffd7e5da),
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ],
              ),
            ),

          // Quick Actions 4-up row
          Row(
            children: [
              _QuickAction(
                icon: Icons.work_outline_rounded,
                label: 'Jobs',
                onTap: () => onNavigate(1),
              ),
              const SizedBox(width: 8),
              _QuickAction(
                icon: Icons.timer_outlined,
                label: 'Timers',
                onTap: timerCtrl == null
                    ? () => onNavigate(4)
                    : () => openPage(
                          context,
                          TimersScreen(controller: timerCtrl),
                        ),
              ),
              const SizedBox(width: 8),
              _QuickAction(
                icon: Icons.description_outlined,
                label: 'Resumes',
                onTap: () => onNavigate(2),
              ),
              const SizedBox(width: 8),
              _QuickAction(
                icon: Icons.auto_stories_outlined,
                label: 'My story',
                onTap: () => openPage(context, Story(session)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Live Focus Timer / Upcoming Deadlines card
          if (timerCtrl != null)
            ListenableBuilder(
              listenable: timerCtrl,
              builder: (context, _) {
                final next = timerCtrl.upcomingReminders.firstOrNull;
                return SectionGroup(
                  title: 'Focus & deadlines',
                  children: [
                    SectionRow(
                      icon: timerCtrl.isRunning
                          ? Icons.timer_rounded
                          : Icons.play_circle_outline_rounded,
                      title: timerCtrl.isRunning
                          ? '${timerCtrl.mode} running'
                          : 'Interview prep timer',
                      subtitle: timerCtrl.isRunning
                          ? 'Tap to open active countdown'
                          : '${timerCtrl.completedToday} ${timerCtrl.completedToday == 1 ? 'session' : 'sessions'} done today',
                      badge: timerCtrl.formattedRemaining,
                      onTap: () => openPage(
                        context,
                        TimersScreen(controller: timerCtrl),
                      ),
                    ),
                    if (next != null)
                      SectionRow(
                        icon: Icons.alarm_on_rounded,
                        iconColor: c.warning,
                        title: next.title,
                        subtitle: next.subtitle.isNotEmpty
                            ? next.subtitle
                            : 'Scheduled deadline reminder',
                        badge: formatCountdown(next.targetAt),
                        onTap: () => openPage(
                          context,
                          TimersScreen(controller: timerCtrl),
                        ),
                      ),
                  ],
                );
              },
            ),

          if (session.can('announcement.view'))
            SectionGroup(
              title: 'Campus announcements',
              children: [
                if (announcements.isEmpty)
                  SectionRow(
                    icon: Icons.campaign_outlined,
                    iconColor: c.muted,
                    title: 'All caught up',
                    subtitle: 'No new campus announcements right now',
                    onTap: () =>
                        openPage(context, Inbox(session, announcements: true)),
                  )
                else ...[
                  for (final item in announcements.take(3))
                    SectionRow(
                      icon: Icons.campaign_outlined,
                      title: str(item['title'], 'Announcement'),
                      subtitle: str(
                        item['publishAt'] ?? item['createdAt'],
                      ).split('T').first,
                      onTap: () => openPage(
                        context,
                        Inbox(session, announcements: true),
                      ),
                    ),
                  SectionRow(
                    icon: Icons.arrow_forward_rounded,
                    iconColor: c.muted,
                    title: 'View all announcements',
                    onTap: () =>
                        openPage(context, Inbox(session, announcements: true)),
                  ),
                ],
              ],
            ),

          if (session.can('profile.view'))
            Surface(
              title: 'Profile readiness',
              trailing: StatusBadge(
                '$completion%',
                tone: completion >= 75 ? BadgeTone.success : BadgeTone.warning,
              ),
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(
                    value: completion / 100,
                    minHeight: 6,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        completion >= 85
                            ? 'Looking sharp for campus drives.'
                            : 'Add skills, links, or projects to stand out.',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                    TextButton(
                      onPressed: () => onNavigate(3),
                      child: const Text('Open profile'),
                    ),
                  ],
                ),
              ],
            ),
        ];
      },
    );
  }
}

class _QuickAction extends StatelessWidget {
  const _QuickAction({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    return Expanded(
      child: Material(
        color: c.surface,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: c.border),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: c.primaryContainer,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(icon, size: 18, color: c.onPrimaryContainer),
                ),
                const SizedBox(height: 6),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: c.ink,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class Inbox extends StatefulWidget {
  const Inbox(this.session, {super.key, this.announcements = false});
  final Session session;
  final bool announcements;

  @override
  State<Inbox> createState() => _InboxState();
}

class _InboxState extends State<Inbox> {
  String filter = 'all';

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final path =
        widget.announcements ? '/api/announcements' : '/api/notifications';
    final canMark =
        widget.announcements || widget.session.can('notification.update');

    return RemoteScreen(
      title: widget.announcements ? 'Announcements' : 'Notifications',
      subtitle: widget.announcements
          ? 'Updates from your campus placement cell'
          : 'Alerts and application updates',
      load: () => widget.session.api.get(path),
      content: (data, refresh) {
        final rawItems = records(
          record(data)[widget.announcements ? 'items' : 'notifications'],
        );
        bool isUnread(Json item) =>
            item['isRead'] != true &&
            item['read'] != true &&
            item['readAt'] == null;
        final items = filter == 'unread'
            ? rawItems.where(isUnread).toList()
            : rawItems;

        Future<void> mutate(String endpoint, String method) async {
          await widget.session.api.request(endpoint, method: method);
          await refresh();
        }

        return [
          if (!widget.announcements && rawItems.isNotEmpty) ...[
            FilterPillBar(
              options: {
                'all': 'All (${rawItems.length})',
                'unread': 'Unread (${rawItems.where(isUnread).length})',
              },
              selected: filter,
              onSelected: (v) => setState(() => filter = v),
            ),
            const SizedBox(height: 10),
          ],
          if (!widget.announcements && canMark && rawItems.isNotEmpty) ...[
            Row(
              children: [
                ActionButton(
                  'Mark all read',
                  () => mutate('$path/read-all', 'PATCH'),
                  icon: Icons.done_all_rounded,
                ),
                const SizedBox(width: 8),
                ActionButton(
                  'Clear',
                  () async {
                    if (await confirm(
                      context,
                      'Clear notifications?',
                      'Remove all notifications from your inbox.',
                      destructive: true,
                    )) {
                      await mutate(path, 'DELETE');
                    }
                  },
                  icon: Icons.delete_sweep_outlined,
                ),
              ],
            ),
            const SizedBox(height: 12),
          ],
          if (items.isEmpty)
            EmptyState(
              icon: widget.announcements
                  ? Icons.campaign_outlined
                  : Icons.notifications_none_rounded,
              title: "You're all caught up",
              subtitle: widget.announcements
                  ? 'New campus announcements will appear here.'
                  : 'No notifications to show right now.',
            ),
          for (final item in items)
            Surface(
              title: str(item['title'], 'Update'),
              subtitle: str(
                item['publishAt'] ?? item['createdAt'],
              ).split('T').first,
              trailing: isUnread(item)
                  ? Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: c.primary,
                        shape: BoxShape.circle,
                      ),
                    )
                  : null,
              children: [
                Text(
                  str(item['message'] ?? item['body'] ?? item['content']),
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                if (canMark && isUnread(item))
                  ActionRow([
                    ActionButton(
                      'Mark as read',
                      () => mutate('$path/${id(item['id'])}/read', 'PATCH'),
                      icon: Icons.check_rounded,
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
  final storage = const FlutterSecureStorage();
  String tab = 'jobs';
  String search = '';
  String company = '';
  Set<String> bookmarks = {};

  @override
  void initState() {
    super.initState();
    _loadBookmarks();
  }

  Future<void> _loadBookmarks() async {
    try {
      final raw = await storage.read(key: _bookmarksKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List && mounted) {
          setState(() => bookmarks = decoded.map((e) => e.toString()).toSet());
        }
      }
    } catch (_) {}
  }

  Future<void> _toggleBookmark(String jobId) async {
    if (jobId.isEmpty) return;
    setState(() {
      if (!bookmarks.remove(jobId)) bookmarks.add(jobId);
    });
    try {
      await storage.write(
        key: _bookmarksKey,
        value: jsonEncode(bookmarks.toList()),
      );
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final api = widget.session.api;
    final c = pfColors(context);
    if (!widget.session.can('opportunity.view')) {
      return const Screen(
        title: 'Placements',
        nested: false,
        children: [
          EmptyState(
            icon: Icons.work_off_outlined,
            title: 'Placements unavailable',
            subtitle: 'This account does not have access to placements.',
          ),
        ],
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
      subtitle: 'Discover drives and track applications',
      nested: false,
      load: () => api.get(path),
      content: (data, refresh) {
        final field = switch (tab) {
          'applications' => 'applications',
          'saved' => 'savedSearches',
          _ => 'jobPosts',
        };
        final items = records(record(data)[field]).where((item) {
          if (tab == 'bookmarked') {
            return bookmarks.contains(str(item['id']));
          }
          if (tab != 'jobs') return true;
          return '${item['title']} ${item['companyName']} ${item['description']}'
                  .toLowerCase()
                  .contains(search.toLowerCase().trim()) &&
              str(
                item['companyName'],
              ).toLowerCase().contains(company.toLowerCase().trim());
        }).toList();

        final tabs = {
          'jobs': 'Opportunities',
          if (widget.session.can('application.view'))
            'applications': 'Applications',
          'bookmarked': 'Saved (${bookmarks.length})',
          'saved': 'Searches',
        };

        return [
          FilterPillBar(
            options: tabs,
            selected: tab,
            onSelected: (v) => setState(() => tab = v),
          ),
          const SizedBox(height: 12),
          if (tab == 'jobs') ...[
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    initialValue: search,
                    onChanged: (value) => setState(() => search = value),
                    decoration: const InputDecoration(
                      hintText: 'Search roles or companies',
                      prefixIcon: Icon(Icons.search_rounded, size: 19),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.outlined(
                  tooltip: company.isEmpty ? 'Filters' : 'Company: $company',
                  style: IconButton.styleFrom(
                    minimumSize: const Size(44, 44),
                    side: BorderSide(
                      color: company.isNotEmpty ? c.primary : c.borderStrong,
                    ),
                    backgroundColor:
                        company.isNotEmpty ? c.primaryContainer : c.surface,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  icon: Icon(
                    Icons.tune_rounded,
                    size: 19,
                    color: company.isNotEmpty ? c.onPrimaryContainer : c.ink,
                  ),
                  onPressed: () async {
                    await openPage(
                      context,
                      Builder(
                        builder: (route) => Screen(
                          title: 'Opportunity filters',
                          children: [
                            Surface(
                              title: 'Filter by company',
                              children: [
                                Editor(
                                  fields: const [
                                    FieldSpec('company', 'Company name'),
                                  ],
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
                              title: 'Save this search',
                              children: [
                                Editor(
                                  fields: const [
                                    FieldSpec(
                                      'name',
                                      'Search name',
                                      required: true,
                                    ),
                                  ],
                                  button: 'Save search',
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
                ),
              ],
            ),
            if (company.isNotEmpty) ...[
              const SizedBox(height: 8),
              Wrap(
                children: [
                  InputChip(
                    label: Text('Company: $company'),
                    onDeleted: () => setState(() => company = ''),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 12),
          ],
          if (items.isEmpty)
            EmptyState(
              icon: tab == 'bookmarked'
                  ? Icons.bookmark_border_rounded
                  : tab == 'applications'
                  ? Icons.assignment_outlined
                  : Icons.work_outline_rounded,
              title: switch (tab) {
                'bookmarked' => 'No saved opportunities',
                'applications' => 'No applications yet',
                'saved' => 'No saved searches',
                _ => 'No opportunities found',
              },
              subtitle: switch (tab) {
                'bookmarked' => 'Tap the bookmark icon on any role to save it.',
                'applications' => 'Apply to open drives to track them here.',
                'saved' => 'Save filters for quick access to matching roles.',
                _ => 'Check back soon for new campus drives.',
              },
              actionLabel: tab != 'jobs' ? 'Browse opportunities' : null,
              onAction: tab != 'jobs'
                  ? () => setState(() => tab = 'jobs')
                  : null,
            ),
          for (final item in items)
            if (tab == 'jobs' || tab == 'bookmarked')
              _JobCard(
                item: item,
                saved: bookmarks.contains(str(item['id'])),
                onToggleSave: () => _toggleBookmark(str(item['id'])),
                onOpen: () async {
                  await openPage(context, Job(widget.session, item));
                  if (context.mounted) await refresh();
                },
              )
            else if (tab == 'applications')
              Surface(
                title: str(record(item['job'])['title'], 'Application'),
                subtitle: str(record(item['job'])['companyName']),
                trailing: StatusBadge(
                  label(str(item['status'], 'Submitted')),
                  tone: statusTone(str(item['status'])),
                ),
                children: [
                  ActionRow([
                    OutlinedButton.icon(
                      icon: const Icon(Icons.timeline_rounded, size: 17),
                      label: const Text('View timeline'),
                      onPressed: () => openPage(
                        context,
                        RemoteScreen(
                          title: 'Application timeline',
                          load: () => api.get(
                            '$opportunities/mine/${id(item['id'])}/timeline',
                          ),
                          content: (data, _) => [
                            Surface(
                              children: [
                                facts(record(data)['timeline'] ?? []),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ]),
                ],
              )
            else
              Surface(
                title: str(item['name'], 'Saved search'),
                children: [
                  ActionRow([
                    FilledButton.tonal(
                      onPressed: () => setState(() {
                        final query = record(item['query']);
                        search = str(query['search'] ?? query['q']);
                        company = str(query['company']);
                        tab = 'jobs';
                      }),
                      child: const Text('Run search'),
                    ),
                    ActionButton(
                      'Remove',
                      () async {
                        if (!await confirm(
                          context,
                          'Remove saved search?',
                          'This saved search will be deleted.',
                          destructive: true,
                        )) {
                          return;
                        }
                        await api.request(
                          '$opportunities/saved-searches/${id(item['id'])}',
                          method: 'DELETE',
                        );
                        await refresh();
                      },
                      destructive: true,
                    ),
                  ]),
                ],
              ),
        ];
      },
    );
  }
}

class _JobCard extends StatelessWidget {
  const _JobCard({
    required this.item,
    required this.saved,
    required this.onToggleSave,
    required this.onOpen,
  });

  final Json item;
  final bool saved;
  final VoidCallback onToggleSave;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    final company = str(item['companyName'], 'Company');
    final initial = company.isNotEmpty ? company[0].toUpperCase() : 'C';
    final metaParts = <String>[];
    for (final raw in [company, str(item['location']), str(item['workMode'])]) {
      if (raw.isNotEmpty &&
          !metaParts.any((p) => p.toLowerCase() == raw.toLowerCase())) {
        metaParts.add(raw);
      }
    }
    final meta = metaParts.join(' · ');
    final deadline = str(item['applicationDeadline']).split('T').first;
    final hasApplied = item['hasApplied'] == true;
    final closed = item['deadlinePassed'] == true;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: c.surface,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onOpen,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: c.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: c.primaryContainer,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        initial,
                        style: TextStyle(
                          fontFamily: 'Newsreader',
                          fontSize: 18,
                          fontWeight: FontWeight.w500,
                          color: c.onPrimaryContainer,
                        ),
                      ),
                    ),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            str(item['title'], 'Opportunity'),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            meta,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: saved ? 'Remove saved' : 'Save opportunity',
                      visualDensity: VisualDensity.compact,
                      icon: Icon(
                        saved
                            ? Icons.bookmark_rounded
                            : Icons.bookmark_border_rounded,
                        size: 20,
                        color: saved ? c.primary : c.faint,
                      ),
                      onPressed: onToggleSave,
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    if (str(item['salaryRange']).isNotEmpty)
                      StatusBadge(
                        str(item['salaryRange']),
                        tone: BadgeTone.primary,
                      ),
                    if (str(item['employmentType']).isNotEmpty)
                      StatusBadge(label(str(item['employmentType']))),
                    if (deadline.isNotEmpty)
                      StatusBadge(
                        'Due $deadline',
                        tone: closed ? BadgeTone.error : BadgeTone.warning,
                        icon: Icons.schedule_rounded,
                      ),
                    if (hasApplied)
                      const StatusBadge(
                        'Applied',
                        tone: BadgeTone.success,
                        icon: Icons.check_circle_outline_rounded,
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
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

  Future<void> scheduleDeadlineReminder(BuildContext context) async {
    final timerCtrl = TimerScope.maybeOf(context);
    if (timerCtrl == null) return;
    final rawDeadline = str(widget.job['applicationDeadline']);
    DateTime target = DateTime.tryParse(rawDeadline) ??
        DateTime.now().add(const Duration(hours: 24));
    if (target.isBefore(DateTime.now())) {
      target = DateTime.now().add(const Duration(hours: 1));
    } else if (target.difference(DateTime.now()).inHours > 6) {
      target = target.subtract(const Duration(hours: 3));
    }
    await timerCtrl.addReminder(
      title: '${str(widget.job['title'], 'Opportunity')} deadline',
      subtitle: str(widget.job['companyName']),
      targetAt: target,
      jobId: str(widget.job['id']),
    );
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Deadline reminder notification scheduled.'),
        ),
      );
      setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final job = widget.job;
    final session = widget.session;
    final c = pfColors(context);
    final timerCtrl = TimerScope.maybeOf(context);
    final api = session.api;
    final path = '$opportunities/${id(job['id'])}';
    final applicationUrl = str(job['applicationUrl']);
    final hasApplied = submitted || job['hasApplied'] == true;
    final deadlinePassed = job['deadlinePassed'] == true;
    final campusApplication =
        !hasApplied && !deadlinePassed && applicationUrl.isEmpty;
    final alreadyReminded =
        timerCtrl?.hasReminderForJob(str(job['id'])) ?? false;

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
        final eligible = eligibility['eligible'] != false;

        return [
          if (!deadlinePassed && timerCtrl != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: OutlinedButton.icon(
                icon: Icon(
                  alreadyReminded
                      ? Icons.alarm_on_rounded
                      : Icons.add_alarm_rounded,
                  size: 18,
                  color: alreadyReminded ? c.success : c.primary,
                ),
                label: Text(
                  alreadyReminded
                      ? 'Reminder scheduled'
                      : 'Remind me before deadline',
                ),
                onPressed:
                    alreadyReminded ? null : () => scheduleDeadlineReminder(context),
              ),
            ),
          Surface(
            color: eligible ? c.successBg : c.errorBg,
            children: [
              Row(
                children: [
                  Icon(
                    eligible
                        ? Icons.check_circle_outline_rounded
                        : Icons.info_outline_rounded,
                    size: 19,
                    color: eligible ? c.success : c.error,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      eligible
                          ? 'You meet the current eligibility requirements.'
                          : "You don't meet the current requirements.",
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: eligible ? c.success : c.error,
                      ),
                    ),
                  ),
                ],
              ),
              if (eligibility['issues'] is List &&
                  (eligibility['issues'] as List).isNotEmpty) ...[
                const SizedBox(height: 8),
                facts(eligibility['issues']),
              ],
            ],
          ),
          Surface(
            title: 'Job details',
            children: [
              Text(
                str(
                  job['description'],
                  'Details will be shared by the employer.',
                ),
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 12),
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
          if (records(job['attachments']).isNotEmpty)
            Surface(
              title: 'From the hiring team',
              children: [
                ActionRow([
                  for (final attachment in records(job['attachments']))
                    ActionButton(
                      str(attachment['name'], 'Open attachment'),
                      () => external(str(attachment['url'])),
                      icon: Icons.open_in_new_rounded,
                    ),
                ]),
              ],
            ),
          if (hasApplied)
            Surface(
              color: c.successBg,
              title: 'Application submitted',
              children: [
                Text(
                  'Track its progress under Placements -> Applications.',
                  style: TextStyle(fontSize: 13, color: c.success),
                ),
              ],
            )
          else if (deadlinePassed)
            const Surface(
              title: 'Applications closed',
              children: [Text('The deadline for this opportunity has passed.')],
            )
          else if (applicationUrl.isNotEmpty && eligible)
            Surface(
              title: 'Apply on the company site',
              children: [
                const Text('Track your application directly with the employer.'),
                ActionRow([
                  ActionButton(
                    'Open company site',
                    () => external(applicationUrl),
                    primary: true,
                    icon: Icons.open_in_new_rounded,
                  ),
                ]),
              ],
            )
          else if (campusApplication &&
              session.can('application.create') &&
              eligible)
            Surface(
              title: 'Submit application',
              children: [
                Text(
                  'Your resume and a snapshot of your academic details, contact information, links and projects will be shared with the employer.',
                  style: Theme.of(context).textTheme.bodySmall,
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
  Widget build(BuildContext context) {
    final themeCtrl = ThemeScope.maybeOf(context);
    final timerCtrl = TimerScope.maybeOf(context);
    final c = pfColors(context);

    return Screen(
      title: 'More',
      subtitle: 'Tools, workspace & preferences',
      nested: false,
      children: [
        if (themeCtrl != null)
          Surface(
            title: 'Appearance',
            subtitle: 'Choose your preferred reading theme',
            children: [ThemeModePicker(controller: themeCtrl)],
          ),
        SectionGroup(
          title: 'Tools & prep',
          children: [
            if (timerCtrl != null)
              ListenableBuilder(
                listenable: timerCtrl,
                builder: (context, _) => SectionRow(
                  icon: Icons.timer_outlined,
                  title: 'Focus timer & deadlines',
                  subtitle: timerCtrl.isRunning
                      ? 'Timer running'
                      : '${timerCtrl.upcomingReminders.length} scheduled ${timerCtrl.upcomingReminders.length == 1 ? 'reminder' : 'reminders'}',
                  badge: timerCtrl.isRunning
                      ? timerCtrl.formattedRemaining
                      : null,
                  onTap: () =>
                      openPage(context, TimersScreen(controller: timerCtrl)),
                ),
              ),
            if (session.can('story.view'))
              SectionRow(
                icon: Icons.auto_stories_outlined,
                title: 'My story',
                subtitle: 'AI summary & career highlights',
                onTap: () => openPage(context, Story(session)),
              ),
          ],
        ),
        SectionGroup(
          title: 'Student workspace',
          children: [
            if (session.can('announcement.view'))
              SectionRow(
                icon: Icons.campaign_outlined,
                title: 'Announcements',
                subtitle: 'Updates from campus placements',
                onTap: () =>
                    openPage(context, Inbox(session, announcements: true)),
              ),
            if (session.can('notification.view'))
              SectionRow(
                icon: Icons.notifications_none_rounded,
                title: 'Notifications',
                subtitle: 'Inbox & status alerts',
                onTap: () => openPage(context, Inbox(session)),
              ),
            if (session.can('profile.share'))
              SectionRow(
                icon: Icons.share_outlined,
                title: 'Public profile sharing',
                subtitle: 'Manage your shareable portfolio link',
                onTap: () => openPage(context, PublicSharing(session)),
              ),
          ],
        ),
        SectionGroup(
          title: 'Account',
          children: [
            if (session.can('account.manage'))
              SectionRow(
                icon: Icons.settings_outlined,
                title: 'Settings and security',
                subtitle: 'Sessions, privacy & notifications',
                onTap: () => openPage(context, Settings(session)),
              ),
            SectionRow(
              icon: Icons.policy_outlined,
              iconColor: c.muted,
              title: 'Privacy policy',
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
            SectionRow(
              icon: Icons.logout_rounded,
              title: 'Sign out',
              destructive: true,
              onTap: session.signOut,
            ),
          ],
        ),
      ],
    );
  }
}

class Story extends StatelessWidget {
  const Story(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    const path = '/api/story/me/summary';
    final c = pfColors(context);
    return RemoteScreen(
      title: 'My story',
      subtitle: 'Your career narrative & highlights',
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
        final summaryMap =
            rawSummary is Map ? record(rawSummary) : <String, dynamic>{};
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
                  style: Theme.of(context).textTheme.bodyMedium,
                )
              else ...[
                Text(summaryText, style: Theme.of(context).textTheme.bodyLarge),
                if (highlights.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  for (final item in highlights)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            Icons.check_circle_outline_rounded,
                            size: 16,
                            color: c.primary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              item,
                              style: Theme.of(context).textTheme.bodyMedium,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
                if (themes.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final theme in themes)
                        StatusBadge(theme, tone: BadgeTone.primary),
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
                    icon: Icons.auto_awesome_outlined,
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
      title: 'Public profile',
      subtitle: 'Share your portfolio with recruiters',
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
            trailing: enabled
                ? StatusBadge(
                    '${str(share['viewCount'], '0')} views',
                    tone: BadgeTone.success,
                  )
                : const StatusBadge('Private'),
            children: [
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
                  if (url.isNotEmpty) ...[
                    ActionButton(
                      'Copy link',
                      () async {
                        final resolved = Uri.parse(webOrigin).resolve(url);
                        await copyText(
                          context,
                          resolved.toString(),
                          'Public profile link',
                        );
                      },
                      icon: Icons.copy_rounded,
                    ),
                    ActionButton(
                      'Share link',
                      () async {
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
                      },
                      icon: Icons.share_outlined,
                    ),
                  ] else
                    ActionButton('Replace link', () async {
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
                  ActionButton(
                    'Revoke',
                    () async {
                      if (!await confirm(
                        context,
                        'Revoke public link?',
                        'Anyone with the existing link will lose access.',
                        destructive: true,
                      )) {
                        return;
                      }
                      await session.api.request(path, method: 'DELETE');
                      await session.storage.delete(key: storageKey);
                      await refresh();
                    },
                    destructive: true,
                  ),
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
  Widget build(BuildContext context) {
    final themeCtrl = ThemeScope.maybeOf(context);
    final timerCtrl = TimerScope.maybeOf(context);
    return RemoteScreen(
      title: 'Settings and security',
      subtitle: 'Privacy, sessions & appearance',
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
          if (themeCtrl != null)
            Surface(
              title: 'Appearance',
              children: [ThemeModePicker(controller: themeCtrl)],
            ),
          if (timerCtrl != null)
            SectionGroup(
              title: 'Timers & reminders',
              children: [
                SectionRow(
                  icon: Icons.timer_outlined,
                  title: 'Open focus timer & deadlines',
                  subtitle: '${timerCtrl.upcomingReminders.length} scheduled',
                  onTap: () =>
                      openPage(context, TimersScreen(controller: timerCtrl)),
                ),
              ],
            ),
          Surface(
            title: 'Account security',
            children: [
              OutlinedButton.icon(
                icon: const Icon(Icons.lock_outline_rounded, size: 17),
                onPressed: () =>
                    openPage(context, AccountScreen(session, 'change')),
                label: const Text('Change password'),
              ),
              const SizedBox(height: 8),
              for (final item in records(results.last['sessions']))
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                    item['current'] == true
                        ? 'This device'
                        : str(item['userAgent'], 'Another session'),
                  ),
                  subtitle: Text(str(item['createdAt']).split('T').first),
                  trailing: IconButton(
                    icon: const Icon(Icons.logout_rounded, size: 19),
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
              ActionRow([
                ActionButton('Sign out all devices', () async {
                  if (!await confirm(
                    context,
                    'Sign out all devices?',
                    'This ends every active session.',
                    destructive: true,
                  )) {
                    return;
                  }
                  await session.api.request(
                    '/api/settings/security/sessions/revoke-all',
                    method: 'POST',
                  );
                  await session.clear();
                }),
              ]),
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
            title: 'Danger zone',
            children: [
              ActionRow([
                ActionButton(
                  'Delete account',
                  () async {
                    if (!await confirm(
                      context,
                      'Permanently delete your account?',
                      'Your account and student record will be deleted.',
                      destructive: true,
                    )) {
                      return;
                    }
                    await session.api.request(
                      '/api/profile/account',
                      method: 'DELETE',
                    );
                    await session.clear();
                  },
                  icon: Icons.delete_outline_rounded,
                  destructive: true,
                ),
              ]),
            ],
          ),
        ];
      },
    );
  }
}
