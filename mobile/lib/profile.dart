import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'api.dart';
import 'ui.dart';

const profilePath = '/api/profile';
const profileSections = {
  'personal': 'Personal information',
  'academic': 'Education',
  'social': 'Social and portfolio links',
  'interests': 'Interests',
  'achievements': 'Achievements',
  'internships': 'Internships',
  'projects': 'Projects',
  'familyContext': 'Family context',
};
const profileFields = <String, List<String>>{
  'personal': ['fullName', 'dateOfBirth', 'phone', 'headline', 'location'],
  'academic': [
    'department',
    'batchYear',
    'degreeProgram',
    'graduationYear',
    'currentSemester',
    'cgpa',
    'activeBacklogs',
    'historicalBacklogs',
    'gapYears',
    'tenthSchool',
    'tenthBoard',
    'tenthYear',
    'tenthPercentage',
    'twelfthSchool',
    'twelfthBoard',
    'twelfthYear',
    'twelfthStream',
    'twelfthPercentage',
  ],
  'social': ['linkedin', 'links'],
  'interests': ['hobbies', 'passions'],
  'achievements': ['title', 'category', 'description', 'year'],
  'internships': [
    'companyName',
    'role',
    'location',
    'startDate',
    'endDate',
    'currentlyWorking',
    'workMode',
    'description',
    'responsibilities',
    'skills',
  ],
  'projects': [
    'projectName',
    'projectType',
    'startDate',
    'endDate',
    'currentlyWorking',
    'featured',
    'description',
    'contributions',
    'technologies',
    'projectUrl',
    'repoUrl',
  ],
  'familyContext': ['details', 'consentGiven'],
};
const collections = {'achievements', 'internships', 'projects'};
const toggles = {'consentGiven', 'currentlyWorking', 'featured'};
const delimited = {'skills', 'technologies', 'hobbies', 'passions'};
const multiline = {
  'description',
  'details',
  'links',
  'contributions',
  'responsibilities',
};

class StudentProfile extends StatelessWidget {
  const StudentProfile(this.session, {super.key});
  final Session session;

  @override
  Widget build(BuildContext context) {
    final c = pfColors(context);
    if (!session.can('profile.view')) {
      return const Screen(
        title: 'Profile',
        nested: false,
        children: [
          EmptyState(
            icon: Icons.person_off_outlined,
            title: 'Profile unavailable',
            subtitle: 'Your profile is unavailable for this account.',
          ),
        ],
      );
    }
    const sectionIcons = <String, IconData>{
      'personal': Icons.badge_outlined,
      'academic': Icons.school_outlined,
      'social': Icons.link_rounded,
      'interests': Icons.interests_outlined,
      'achievements': Icons.emoji_events_outlined,
      'internships': Icons.work_history_outlined,
      'projects': Icons.code_rounded,
      'familyContext': Icons.family_restroom_outlined,
    };

    return RemoteScreen(
      title: 'My profile',
      subtitle: 'Academic record, experience & portfolio',
      nested: false,
      load: () => Future.wait([
        session.api.get(profilePath),
        session.api.get('$profilePath/edit-state'),
      ]),
      content: (data, refresh) {
        final results = data as List<Json>;
        final student = record(results.first['student']);
        final personal = record(student['personal']);
        final academic = record(student['academic']);
        final modes = record(results.last['modes']);
        final requests = records(results.last['requests']);
        final avatar = Uri.tryParse(
          str(personal['avatarUrl'] ?? student['avatarUrl']),
        );
        final canEditPhoto = editable(modes, 'personal');
        final emailText = str(personal['email']);
        final dept = str(academic['department']);
        final cgpa = academic['cgpa'];
        final roll = str(academic['rollNumber']);

        return [
          Surface(
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: c.primaryContainer,
                    foregroundImage: avatar?.scheme == 'https'
                        ? NetworkImage(avatar.toString())
                        : null,
                    onForegroundImageError: avatar?.scheme == 'https'
                        ? (_, _) {}
                        : null,
                    child: Icon(
                      Icons.person_outline_rounded,
                      color: c.onPrimaryContainer,
                      size: 26,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          str(personal['fullName'], 'Student'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context).textTheme.headlineSmall,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          str(personal['headline'], emailText),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ),
                  ),
                  if (emailText.isNotEmpty)
                    IconButton(
                      tooltip: 'Copy email',
                      visualDensity: VisualDensity.compact,
                      icon: Icon(Icons.copy_rounded, size: 17, color: c.muted),
                      onPressed: () => copyText(context, emailText, 'Email'),
                    ),
                ],
              ),
              if (dept.isNotEmpty || roll.isNotEmpty || cgpa != null) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    if (roll.isNotEmpty)
                      StatusBadge(roll, tone: BadgeTone.primary),
                    if (cgpa != null)
                      StatusBadge(
                        'CGPA ${str(cgpa)}',
                        tone: BadgeTone.success,
                      ),
                    if (dept.isNotEmpty) StatusBadge(dept),
                  ],
                ),
              ],
              if (canEditPhoto)
                ActionRow([
                  ActionButton(
                    'Change photo',
                    () async {
                      if (await updatePhoto()) await refresh();
                    },
                    icon: Icons.photo_camera_outlined,
                  ),
                ]),
            ],
          ),
          SectionGroup(
            title: 'Profile sections',
            children: [
              for (final section in profileSections.entries)
                SectionRow(
                  icon: sectionIcons[section.key] ?? Icons.article_outlined,
                  title: section.value,
                  subtitle: collections.contains(section.key)
                      ? '${records(student[section.key]).length} ${records(student[section.key]).length == 1 ? 'entry' : 'entries'}'
                      : editable(modes, section.key)
                      ? 'View or edit'
                      : 'View details',
                  badge: collections.contains(section.key)
                      ? '${records(student[section.key]).length}'
                      : null,
                  onTap: () async {
                    await openPage(
                      context,
                      ProfileSection(
                        session,
                        section.key,
                        editable(modes, section.key),
                      ),
                    );
                    await refresh();
                  },
                ),
            ],
          ),
          SectionGroup(
            title: 'Change requests',
            children: [
              if (requests.isEmpty)
                SectionRow(
                  icon: Icons.history_rounded,
                  iconColor: c.faint,
                  title: 'No change requests',
                  subtitle: 'Approval-gated edits appear here',
                )
              else
                for (final item in requests)
                  SectionRow(
                    icon: Icons.pending_actions_outlined,
                    title: profileSections[item['section']] ??
                        label(str(item['section'])),
                    subtitle: label(str(item['status'])),
                    badge: label(str(item['status'])),
                    onTap: () => openPage(
                      context,
                      Screen(
                        title: 'Change request',
                        children: [
                          Surface(children: [facts(item)]),
                          if (session.can('profile.update') &&
                              ['pending', 'rejected'].contains(item['status']))
                            Builder(
                              builder: (route) => ActionButton(
                                item['status'] == 'pending'
                                    ? 'Withdraw'
                                    : 'Resubmit',
                                () async {
                                  final decision = item['status'] == 'pending'
                                      ? 'withdraw'
                                      : 'resubmit';
                                  await session.api.request(
                                    '$profilePath/change-requests/${id(item['id'])}/$decision',
                                    method: 'POST',
                                  );
                                  await refresh();
                                  if (route.mounted) Navigator.pop(route);
                                },
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
            ],
          ),
        ];
      },
    );
  }

  bool editable(Json modes, String section) {
    final mode = modes[section];
    return session.can('profile.update') &&
        ['open', 'approval'].contains(mode is Map ? mode['mode'] : mode);
  }

  Future<bool> updatePhoto() async {
    final picked = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'webp'],
    );
    final photo = picked?.files.singleOrNull;
    if (photo?.path == null) return false;
    final signature = record(
      await session.api.request(
        '$profilePath/uploads/signature',
        method: 'POST',
        body: {'folder': 'avatars'},
      ),
    );
    final cloud = str(signature['cloudName']);
    if (cloud.isEmpty || str(signature['signature']).isEmpty) {
      throw const ApiException('Photo uploads are unavailable.');
    }
    final request =
        http.MultipartRequest(
            'POST',
            Uri.https('api.cloudinary.com', '/v1_1/$cloud/image/upload'),
          )
          ..fields.addAll({
            'api_key': str(signature['apiKey']),
            'timestamp': str(signature['timestamp']),
            'signature': str(signature['signature']),
            'folder': str(signature['folder']),
            if (signature['publicId'] != null) ...{
              'public_id': str(signature['publicId']),
              'overwrite': 'false',
            },
          })
          ..files.add(
            await http.MultipartFile.fromPath(
              'file',
              photo!.path!,
              filename: photo.name,
            ),
          );
    final response = await session.api.send(request);
    final url = str(record(jsonDecode(response.body))['secure_url']);
    if (Uri.tryParse(url)?.scheme != 'https') {
      throw const ApiException('Unable to upload the photo.');
    }
    await session.api.request(
      '$profilePath/avatar',
      method: 'POST',
      body: {'avatarUrl': url},
    );
    return true;
  }
}

class ProfileSection extends StatelessWidget {
  const ProfileSection(this.session, this.section, this.editable, {super.key});
  final Session session;
  final String section;
  final bool editable;
  PathfolioApi get api => session.api;

  List<FieldSpec> get fields => [
    for (final field in profileFields[section]!)
      FieldSpec(
        field,
        switch (field) {
          'links' => 'Social links (platform and URL, one per line)',
          'consentGiven' => 'Consent to storing family context',
          'dateOfBirth' ||
          'startDate' ||
          'endDate' => '${label(field)} (YYYY-MM-DD)',
          _ => label(field),
        },
        required: [
          'fullName',
          'dateOfBirth',
          'title',
          'projectName',
          'companyName',
          'role',
        ].contains(field),
        lines: multiline.contains(field) ? 3 : 1,
        toggle: toggles.contains(field),
        type: field == 'phone' ? TextInputType.phone : null,
      ),
  ];

  Future<void> edit(
    BuildContext context,
    Json item,
    Future<void> Function() refresh,
  ) async {
    final initial = <String, dynamic>{
      for (final field in fields)
        field.key: switch (item[field.key]) {
          List values =>
            field.key == 'links'
                ? records(values)
                      .map(
                        (link) =>
                            '${str(link['platform'], 'website')} ${str(link['url'])}',
                      )
                      .join('\n')
                : values
                      .map((value) => str(value is Map ? value['name'] : value))
                      .join(multiline.contains(field.key) ? '\n' : ', '),
          final value => value,
        },
    };
    await editPage(
      context,
      profileSections[section]!,
      fields,
      initial: initial,
      (values) async {
        final endpoint = section == 'familyContext'
            ? 'family-context'
            : section;
        final itemId = id(item['id']);
        final path =
            '$profilePath/$endpoint${itemId.isEmpty ? '' : '/$itemId'}';
        final body = values.map(
          (key, value) => MapEntry(key, switch (key) {
            'links' => split(value, '\n').map((line) {
              final parts = line.split(RegExp(r'\s+'));
              return {'platform': parts.first, 'url': parts.skip(1).join(' ')};
            }).toList(),
            'hobbies' || 'passions' => split(value).map((name) {
              final previous = records(
                item[key],
              ).where((entry) => entry['name'] == name);
              return previous.isNotEmpty
                  ? previous.first
                  : {
                      'name': name,
                      'proficiency': key == 'hobbies'
                          ? 'beginner'
                          : 'exploring',
                    };
            }).toList(),
            _ => delimited.contains(key) ? split(value) : value,
          }),
        );
        final result = record(
          await api.request(
            path,
            method: collections.contains(section) && itemId.isEmpty
                ? 'POST'
                : 'PATCH',
            body: body,
          ),
        );
        if (context.mounted &&
            (result['pending'] == true || result['status'] == 'pending')) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Change submitted for review.')),
          );
        }
        await refresh();
      },
    );
  }

  @override
  Widget build(BuildContext context) => RemoteScreen(
    title: profileSections[section]!,
    load: () => api.get(profilePath),
    content: (data, refresh) {
      final value = record(record(data)['student'])[section];
      if (!collections.contains(section)) {
        final entry = record(value);
        return [
          Surface(
            children: [
              if (entry.isEmpty)
                const Text('No details yet.')
              else
                facts({
                  for (final key in profileFields[section]!) key: entry[key],
                }),
              if (editable)
                ActionRow([
                  ActionButton(
                    'Edit details',
                    () => edit(context, entry, refresh),
                    primary: true,
                  ),
                ]),
            ],
          ),
          if (section == 'academic') ...academic(context, entry, refresh),
        ];
      }
      final entries = records(value);
      return [
        if (entries.isEmpty) const Surface(children: [Text('No entries yet.')]),
        if (editable) ...[
          ActionButton(
            'Add entry',
            () => edit(context, {}, refresh),
            primary: true,
            icon: Icons.add,
          ),
          const SizedBox(height: 12),
        ],
        for (final item in entries)
          Surface(
            title: str(
              item['title'] ?? item['projectName'] ?? item['companyName'],
              'Entry',
            ),
            children: [
              facts({
                for (final key in profileFields[section]!)
                  if (!['title', 'projectName', 'companyName'].contains(key))
                    key: item[key],
              }),
              if (section == 'projects' || section == 'internships') ...[
                attachment(
                  context,
                  section == 'projects' ? 'document' : 'certificate',
                  '$profilePath/$section/${id(item['id'])}/${section == 'projects' ? 'document' : 'certificate'}',
                  item[section == 'projects' ? 'document' : 'certificate'],
                  refresh,
                ),
              ],
              if (editable)
                ActionRow([
                  ActionButton('Edit', () => edit(context, item, refresh)),
                  ActionButton(
                    'Remove entry',
                    () => remove(
                      context,
                      '$profilePath/$section/${id(item['id'])}',
                      'entry',
                      refresh,
                    ),
                  ),
                ]),
            ],
          ),
      ];
    },
  );

  Future<void> remove(
    BuildContext context,
    String path,
    String noun,
    Future<void> Function() refresh,
  ) async {
    if (!await confirm(
      context,
      'Remove $noun?',
      'This will remove the $noun from your profile.',
    )) {
      return;
    }
    await api.request(path, method: 'DELETE');
    await refresh();
  }

  Widget attachment(
    BuildContext context,
    String name,
    String path,
    Object? value,
    Future<void> Function() refresh, {
    String? uploadPath,
    String? deletePath,
    String? filePath,
    Map<String, String> fields = const {},
  }) => ActionRow([
    if (value != null && value != '')
      ActionButton(
        'Share $name',
        () => api.sharePdf(filePath ?? '$path/file', '$name.pdf'),
        icon: Icons.picture_as_pdf_outlined,
      ),
    if (editable)
      ActionButton(
        value == null || value == '' ? 'Upload $name' : 'Replace $name',
        () async {
          if (await api.pdfUpload(uploadPath ?? path, fields: fields)) {
            await refresh();
          }
        },
      ),
    if (editable && value != null && value != '')
      ActionButton(
        'Remove $name',
        () => remove(context, deletePath ?? path, name, refresh),
      ),
  ]);

  List<Widget> academic(
    BuildContext context,
    Json entry,
    Future<void> Function() refresh,
  ) => [
    Surface(
      title: 'Academic documents',
      children: [
        for (final (caption, type, field) in [
          ('10th marksheet', 'tenth_marksheet', 'tenthMarksheet'),
          ('12th marksheet', 'twelfth_marksheet', 'twelfthMarksheet'),
        ])
          attachment(
            context,
            caption,
            '$profilePath/academic/documents/$type',
            entry[field],
            refresh,
            uploadPath: '$profilePath/academic/documents/upload',
            fields: {'type': type},
          ),
      ],
    ),
    Surface(
      title: 'Semesters',
      children: [
        if (editable)
          ActionButton(
            'Add semester',
            () => semesterEditor(context, {}, refresh),
            icon: Icons.add,
          ),
        for (final item in records(entry['semesters'])) ...[
          const Divider(),
          Text(
            'Semester ${str(item['semester'])}',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          facts({
            for (final key in ['sgpa', 'cgpa', 'academicYear']) key: item[key],
          }),
          attachment(
            context,
            'transcript',
            '$profilePath/academic/documents/semester_transcript',
            item['transcript'],
            refresh,
            filePath: '$profilePath/academic/semesters/${id(item['id'])}/file',
            deletePath:
                '$profilePath/academic/documents/semester_transcript?semesterId=${id(item['id'])}',
            uploadPath: '$profilePath/academic/documents/upload',
            fields: {
              'type': 'semester_transcript',
              'semester': str(item['semester']),
            },
          ),
          if (editable)
            ActionRow([
              ActionButton(
                'Edit scores',
                () => semesterEditor(context, item, refresh),
              ),
              ActionButton(
                'Remove semester',
                () => remove(
                  context,
                  '$profilePath/academic/semesters/${id(item['id'])}',
                  'semester',
                  refresh,
                ),
              ),
            ]),
        ],
      ],
    ),
  ];

  Future<void> semesterEditor(
    BuildContext context,
    Json item,
    Future<void> Function() refresh,
  ) => editPage(
    context,
    'Semester scores',
    const [
      FieldSpec(
        'semester',
        'Semester',
        required: true,
        type: TextInputType.number,
      ),
      FieldSpec(
        'sgpa',
        'SGPA',
        type: TextInputType.numberWithOptions(decimal: true),
      ),
      FieldSpec(
        'cgpa',
        'CGPA',
        type: TextInputType.numberWithOptions(decimal: true),
      ),
      FieldSpec('academicYear', 'Academic year'),
    ],
    initial: item,
    (values) async {
      await api.request(
        '$profilePath/academic/semesters',
        method: 'POST',
        body: values,
      );
      await refresh();
    },
  );
}
