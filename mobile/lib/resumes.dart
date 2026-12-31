import 'dart:convert';

import 'package:flutter/material.dart';

import 'api.dart';
import 'ui.dart';

const resumesPath = '/api/resumes';
const resumeSections = <String, List<String>>{
  'personal': [
    'fullName',
    'email',
    'phone',
    'headline',
    'location',
    'linkedin',
    'github',
    'portfolio',
  ],
  'skills': [
    'languages',
    'frameworks',
    'cloudDevOps',
    'databasesTools',
    'coreConcepts',
  ],
  'experience': [
    'title',
    'company',
    'dates',
    'location',
    'description',
    'bullets',
  ],
  'education': [
    'title',
    'institution',
    'dates',
    'location',
    'grade',
    'description',
  ],
  'projects': ['title', 'dates', 'description', 'bullets', 'url', 'github'],
  'certifications': ['title', 'issuer', 'dates', 'url', 'description'],
  'achievements': ['title', 'dates', 'description', 'bullets'],
  'leadership': ['title', 'company', 'dates', 'description', 'bullets'],
  'additional': ['title', 'description'],
  'coursework': ['title', 'description'],
};

class ResumeLibrary extends StatefulWidget {
  const ResumeLibrary(this.session, {super.key});
  final Session session;
  @override
  State<ResumeLibrary> createState() => _ResumeLibraryState();
}

class _ResumeLibraryState extends State<ResumeLibrary> {
  String query = '';
  String selectedCategory = 'All';

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    final api = session.api;
    final c = pfColors(context);
    if (!session.can('resume.view')) {
      return const Screen(
        title: 'Resumes',
        nested: false,
        children: [
          EmptyState(
            icon: Icons.description_outlined,
            title: 'Resumes unavailable',
            subtitle: 'Resumes are unavailable for this account.',
          ),
        ],
      );
    }

    Future<void> openNewInStudio(Future<void> Function() refresh) async {
      Json student = {};
      if (session.can('profile.view')) {
        student = record((await api.get('/api/profile'))['student']);
      }
      if (!context.mounted) return;
      await openPage(
        context,
        Studio(
          session,
          initial: {
            'personal': record(student['personal']),
            'projects': records(student['projects'])
                .map((item) => {...item, 'title': item['projectName']})
                .toList(),
            'experience': records(student['internships'])
                .map(
                  (item) => {
                    ...item,
                    'title': item['role'],
                    'company': item['companyName'],
                  },
                )
                .toList(),
          },
        ),
      );
      await refresh();
    }

    return RemoteScreen(
      title: 'Resumes',
      subtitle: 'Build, tailor and share your resumes',
      nested: false,
      load: () => api.request(resumesPath),
      content: (data, refresh) {
        final allItems = records(data);
        final categories = <String>{
          'All',
          for (final item in allItems) str(item['category'], 'General'),
        };
        if (!categories.contains(selectedCategory)) {
          selectedCategory = 'All';
        }
        final items = allItems.where((item) {
          final matchCat =
              selectedCategory == 'All' ||
              str(item['category'], 'General') == selectedCategory;
          final matchQuery = '${item['filename']} ${item['category']}'
              .toLowerCase()
              .contains(query.toLowerCase().trim());
          return matchCat && matchQuery;
        }).toList();

        return [
          TextFormField(
            initialValue: query,
            onChanged: (value) => setState(() => query = value),
            decoration: const InputDecoration(
              hintText: 'Search resumes',
              prefixIcon: Icon(Icons.search_rounded, size: 19),
            ),
          ),
          const SizedBox(height: 10),
          if (session.can('resume.create')) ...[
            Row(
              children: [
                Expanded(
                  child: ActionButton(
                    'New in Studio',
                    () => openNewInStudio(refresh),
                    primary: true,
                    icon: Icons.add_rounded,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ActionButton('Upload PDF', () async {
                    if (await api.pdfUpload('$resumesPath/upload')) {
                      await refresh();
                    }
                  }, icon: Icons.upload_file_outlined),
                ),
              ],
            ),
            const SizedBox(height: 8),
          ],
          if (session.can('resume.tailor') ||
              session.can('resume.create') ||
              session.can('resume.update') ||
              session.can('resume.delete'))
            Row(
              children: [
                if (session.can('resume.tailor'))
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.auto_awesome_outlined, size: 16),
                      label: const Text('Tailor to job'),
                      onPressed: () => editPage(
                        context,
                        'Tailor a resume',
                        const [
                          FieldSpec('jobTitle', 'Job title'),
                          FieldSpec('company', 'Company'),
                          FieldSpec(
                            'jobDescription',
                            'Job description',
                            lines: 7,
                            required: true,
                            min: 40,
                          ),
                        ],
                        (values) async {
                          await api.request(
                            '$resumesPath/tailor',
                            method: 'POST',
                            body: values,
                          );
                          await refresh();
                        },
                        button: 'Generate tailored resume',
                      ),
                    ),
                  ),
                if (session.can('resume.tailor') &&
                    (session.can('resume.create') ||
                        session.can('resume.update') ||
                        session.can('resume.delete')))
                  const SizedBox(width: 8),
                if (session.can('resume.create') ||
                    session.can('resume.update') ||
                    session.can('resume.delete'))
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.folder_outlined, size: 16),
                      label: const Text('Categories'),
                      onPressed: () async {
                        await openPage(context, Categories(session));
                        await refresh();
                      },
                    ),
                  ),
              ],
            ),
          if (categories.length > 1) ...[
            const SizedBox(height: 12),
            FilterPillBar(
              options: {for (final cat in categories) cat: cat},
              selected: selectedCategory,
              onSelected: (v) => setState(() => selectedCategory = v),
            ),
          ],
          const SizedBox(height: 12),
          if (items.isEmpty)
            EmptyState(
              icon: Icons.description_outlined,
              title: allItems.isEmpty
                  ? 'No resumes yet'
                  : 'No matching resumes',
              subtitle: allItems.isEmpty
                  ? 'Build one in Studio or upload an existing PDF.'
                  : 'Try clearing your search or category filter.',
              actionLabel: allItems.isEmpty && session.can('resume.create')
                  ? 'Create in Studio'
                  : null,
              onAction: allItems.isEmpty && session.can('resume.create')
                  ? () => openNewInStudio(refresh)
                  : null,
            ),
          for (final item in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Material(
                color: c.surface,
                borderRadius: BorderRadius.circular(16),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () async {
                    await openPage(context, ResumeDetails(session, item));
                    await refresh();
                  },
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: c.border),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: c.primaryContainer,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(
                            Icons.description_outlined,
                            size: 20,
                            color: c.onPrimaryContainer,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                str(item['filename'], 'Resume'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                              const SizedBox(height: 4),
                              Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                children: [
                                  StatusBadge(str(item['category'], 'General')),
                                  if (item['isDefault'] == true)
                                    const StatusBadge(
                                      'Primary',
                                      tone: BadgeTone.success,
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Share PDF',
                          visualDensity: VisualDensity.compact,
                          icon: Icon(
                            Icons.share_outlined,
                            size: 19,
                            color: c.muted,
                          ),
                          onPressed: () async {
                            try {
                              await api.sharePdf(
                                '$resumesPath/${id(item['id'])}/file?mode=download',
                                str(item['filename'], 'Resume.pdf'),
                              );
                            } catch (error) {
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text('$error')),
                                );
                              }
                            }
                          },
                        ),
                        Icon(
                          Icons.chevron_right_rounded,
                          size: 20,
                          color: c.faint,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ];
      },
    );
  }
}

class ResumeDetails extends StatelessWidget {
  const ResumeDetails(this.session, this.initial, {super.key});
  final Session session;
  final Json initial;
  @override
  Widget build(BuildContext context) {
    final api = session.api;
    final path = '$resumesPath/${id(initial['id'])}';
    return RemoteScreen(
      title: str(initial['filename'], 'Resume'),
      load: () async => records(await api.request(resumesPath)).firstWhere(
        (item) => item['id'] == initial['id'],
        orElse: () => <String, dynamic>{},
      ),
      content: (data, refresh) {
        final item = record(data);
        if (item.isEmpty) {
          return [
            const Surface(
              children: [Text('This resume is no longer available.')],
            ),
          ];
        }
        final filename = str(item['filename'], 'Resume.pdf');
        Future<void> mutate(String suffix, String method, [Json? body]) async {
          await api.request('$path$suffix', method: method, body: body);
          await refresh();
        }

        return [
          Surface(
            children: [
              ActionRow([
                ActionButton(
                  'Share PDF',
                  () => api.sharePdf('$path/file?mode=download', filename),
                  primary: true,
                  icon: Icons.share_outlined,
                ),
                if (session.can('resume.update'))
                  ActionButton('Open Studio', () async {
                    await openPage(
                      context,
                      Studio(
                        session,
                        initial: record(item['extractedData']),
                        target: item,
                      ),
                    );
                    await refresh();
                  }),
              ]),
            ],
          ),
          if (session.can('resume.update'))
            Surface(
              title: 'Manage resume',
              children: [
                ActionRow([
                  if (item['isDefault'] != true)
                    ActionButton(
                      'Set as primary',
                      () => mutate('/default', 'PUT'),
                    ),
                  ActionButton(
                    'Analyze again',
                    () => mutate('/analyze', 'POST'),
                  ),
                  ActionButton('Replace PDF', () async {
                    if (await api.pdfUpload('$path/file', method: 'PUT')) {
                      await refresh();
                    }
                  }),
                  ActionButton('Edit details', () async {
                    final categories = await api.request(
                      '$resumesPath/categories',
                    );
                    final options = <String, String>{'General': 'General'};
                    if (categories is List) {
                      for (final value in categories) {
                        final name = str(record(value)['name'] ?? value);
                        if (name.isNotEmpty) options[name] = name;
                      }
                    }
                    final category = str(item['category'], 'General');
                    options[category] = category;
                    if (!context.mounted) return;
                    await editPage(
                      context,
                      'Resume details',
                      [
                        const FieldSpec('filename', 'Filename', required: true),
                        FieldSpec(
                          'category',
                          'Category',
                          required: true,
                          options: options,
                        ),
                        const FieldSpec('tags', 'Tags, separated by commas'),
                      ],
                      initial: {
                        ...item,
                        'category': category,
                        'tags': listText(item['tags']),
                      },
                      (values) async {
                        try {
                          if (values['filename'] != item['filename']) {
                            await api.request(
                              '$path/filename',
                              method: 'PATCH',
                              body: {'filename': values['filename']},
                            );
                          }
                          if (values['category'] != item['category']) {
                            await api.request(
                              '$path/category',
                              method: 'PATCH',
                              body: {'category': values['category']},
                            );
                          }
                          await api.request(
                            '$path/tags',
                            method: 'PATCH',
                            body: {'tags': split(values['tags'])},
                          );
                        } finally {
                          await refresh();
                        }
                      },
                    );
                  }),
                ]),
              ],
            ),
          if (item['analysis'] != null)
            Surface(
              title: 'Resume analysis',
              children: [facts(item['analysis'])],
            ),
          if (item['extractedData'] != null)
            Surface(
              title: 'Resume content',
              children: [facts(item['extractedData'])],
            ),
          if (session.can('resume.delete'))
            ActionButton('Delete resume', () async {
              if (!await confirm(
                context,
                'Delete resume?',
                'The resume will be permanently deleted.',
              )) {
                return;
              }
              await api.request(path, method: 'DELETE');
              if (context.mounted) Navigator.pop(context);
            }, icon: Icons.delete_outline),
        ];
      },
    );
  }
}

String listText(Object? value, [String separator = ', ']) => value is List
    ? value
          .map((entry) => str(entry))
          .where((entry) => entry.isNotEmpty)
          .join(separator)
    : str(value);

class Categories extends StatelessWidget {
  const Categories(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    final api = session.api;
    const path = '$resumesPath/categories';
    const fields = [FieldSpec('name', 'Category name', required: true)];
    return RemoteScreen(
      title: 'Resume categories',
      load: () => api.request(path),
      content: (data, refresh) {
        final categories = data is List
            ? data
                  .map((value) => str(record(value)['name'] ?? value))
                  .where((name) => name.isNotEmpty)
            : <String>[];
        return [
          if (session.can('resume.create'))
            ActionButton(
              'Add category',
              () => editPage(context, 'New category', fields, (values) async {
                await api.request(path, method: 'POST', body: values);
                await refresh();
              }),
              primary: true,
            ),
          const SizedBox(height: 12),
          for (final name in categories)
            Surface(
              title: name,
              children: [
                if (name != 'General')
                  ActionRow([
                    if (session.can('resume.update'))
                      ActionButton(
                        'Rename',
                        () => editPage(context, 'Rename category', fields, (
                          values,
                        ) async {
                          await api.request(
                            '$path/${id(name)}',
                            method: 'PATCH',
                            body: values,
                          );
                          await refresh();
                        }, initial: {'name': name}),
                      ),
                    if (session.can('resume.delete'))
                      ActionButton('Remove', () async {
                        if (!await confirm(
                          context,
                          'Delete category?',
                          'Remove this category from the library.',
                        )) {
                          return;
                        }
                        await api.request(
                          '$path/${id(name)}',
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

class Studio extends StatefulWidget {
  const Studio(this.session, {super.key, required this.initial, this.target});
  final Session session;
  final Json initial;
  final Json? target;
  @override
  State<Studio> createState() => _StudioState();
}

class _StudioState extends State<Studio> {
  static const templates = {
    'classic': 'Classic',
    'modern': 'Modern',
    'compact': 'Compact',
    'technical': 'Technical',
    'editorial': 'Editorial',
  };
  late final Json document = {...widget.initial};
  late final Json layout = record(document['studioLayout']);
  late final List<String> order = {
    if (document['sectionOrder'] is List)
      ...(document['sectionOrder'] as List).whereType<String>(),
    'summary',
    'experience',
    'education',
    'skills',
    'projects',
    'certifications',
    'achievements',
    'leadership',
    'additional',
    'coursework',
  }.toList();
  late String resumeId = str(widget.target?['id']);
  late String filename = str(widget.target?['filename'], 'Resume.pdf');
  late String template = templates.containsKey(layout['template'])
      ? str(layout['template'])
      : 'classic';
  late bool compact = layout['isCompact'] == true;
  late bool condense = layout['condenseDesc'] == true;

  Json get payload => {
    ...document,
    'sectionOrder': order,
    'studioLayout': {
      'version': 1,
      'template': template,
      'isCompact': compact,
      'condenseDesc': condense,
    },
  };

  @override
  Widget build(BuildContext context) {
    final api = widget.session.api;
    return Screen(
      title: 'Resume Studio',
      children: [
        Surface(
          children: [
            TextFormField(
              initialValue: filename,
              enabled: resumeId.isEmpty,
              decoration: const InputDecoration(labelText: 'Resume filename'),
              onChanged: (value) => filename = value.trim(),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: template,
              decoration: const InputDecoration(labelText: 'Template'),
              items: templates.entries
                  .map(
                    (entry) => DropdownMenuItem(
                      value: entry.key,
                      child: Text(entry.value),
                    ),
                  )
                  .toList(),
              onChanged: (value) =>
                  setState(() => template = value ?? 'classic'),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Compact spacing'),
              value: compact,
              onChanged: (value) => setState(() => compact = value),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Condense descriptions'),
              value: condense,
              onChanged: (value) => setState(() => condense = value),
            ),
          ],
        ),
        Surface(
          title: 'Resume sections',
          children: [
            for (final section in ['personal', ...order])
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(label(section)),
                trailing: const Icon(Icons.chevron_right),
                onTap: () =>
                    section == 'summary' ||
                        section == 'personal' ||
                        section == 'skills'
                    ? editSection(section)
                    : openCollection(section),
              ),
            OutlinedButton.icon(
              icon: const Icon(Icons.swap_vert),
              label: const Text('Reorder sections'),
              onPressed: reorder,
            ),
          ],
        ),
        ActionRow([
          ActionButton(
            'Preview',
            () async => openPage(
              context,
              Screen(
                title: 'Resume preview',
                children: [
                  Surface(
                    title: str(
                      record(document['personal'])['fullName'],
                      'Your name',
                    ),
                    children: [
                      Text(str(record(document['personal'])['headline'])),
                    ],
                  ),
                  for (final section in order)
                    if (document[section] != null)
                      Surface(
                        title: label(section),
                        children: [facts(document[section])],
                      ),
                ],
              ),
            ),
            icon: Icons.visibility_outlined,
          ),
          if (widget.session.can('resume.export'))
            ActionButton(
              'Export PDF',
              () => api.sharePdf(
                '$resumesPath/export-pdf',
                filename,
                html: printable(),
              ),
              icon: Icons.picture_as_pdf_outlined,
            ),
          if (resumeId.isEmpty
              ? widget.session.can('resume.create')
              : widget.session.can('resume.update'))
            ActionButton('Save resume', () async {
              if (filename.isEmpty) {
                throw const ApiException('Enter a filename.');
              }
              if (resumeId.isEmpty) {
                final result = record(
                  await api.request(
                    '$resumesPath/studio',
                    method: 'POST',
                    body: {'filename': filename, 'extractedData': payload},
                  ),
                );
                final savedId = str(
                  result['id'] ?? record(result['resume'])['id'],
                );
                if (savedId.isEmpty) {
                  throw const ApiException(
                    'Pathfolio did not return the saved resume.',
                  );
                }
                if (mounted) setState(() => resumeId = savedId);
              } else {
                await api.request(
                  '$resumesPath/${id(resumeId)}/extracted',
                  method: 'PATCH',
                  body: {'extractedData': payload},
                );
              }
              if (context.mounted) {
                ScaffoldMessenger.of(
                  context,
                ).showSnackBar(const SnackBar(content: Text('Resume saved.')));
              }
            }, primary: true),
        ]),
      ],
    );
  }

  Future<void> editSection(String section) async {
    if (section == 'summary') {
      final rawSummary = document['summary'];
      final currentText = rawSummary is Map
          ? str(rawSummary['text'])
          : str(rawSummary);
      await editPage(
        context,
        'Professional summary',
        const [FieldSpec('summary', 'Summary', lines: 6)],
        (values) async {
          setState(() => document['summary'] = {'text': values['summary']});
        },
        initial: {'summary': currentText},
      );
      return;
    }
    final previous = record(document[section]);
    final keys = resumeSections[section]!;
    await editPage(
      context,
      label(section),
      [for (final key in keys) FieldSpec(key, label(key))],
      (values) async {
        setState(
          () => document[section] = {
            ...previous,
            for (final key in keys)
              key: section == 'skills' ? split(values[key]) : values[key],
            if (section == 'skills' && previous['raw'] is List)
              'raw': previous['raw'],
          },
        );
      },
      initial: {for (final key in keys) key: listText(previous[key])},
    );
  }

  Future<void> openCollection(String section) async {
    final items = records(document[section]);
    await openPage(
      context,
      StatefulBuilder(
        builder: (route, update) {
          Future<void> edit(int index) async {
            final item = index < items.length
                ? items[index]
                : <String, dynamic>{};
            final keys = resumeSections[section] ?? ['title', 'description'];
            await editPage(
              route,
              index < items.length ? 'Edit entry' : 'Add entry',
              [
                for (final key in keys)
                  FieldSpec(
                    key,
                    key == 'bullets' ? 'Bullets, one per line' : label(key),
                    lines: ['description', 'bullets'].contains(key) ? 4 : 1,
                  ),
              ],
              initial: {...item, 'bullets': listText(item['bullets'], '\n')},
              (values) async {
                final next = {
                  ...item,
                  ...values,
                  if (values.containsKey('bullets'))
                    'bullets': split(values['bullets'], '\n'),
                };
                update(() {
                  if (index < items.length) {
                    items[index] = next;
                  } else {
                    items.add(next);
                  }
                });
                document[section] = items;
              },
            );
          }

          return Screen(
            title: label(section),
            children: [
              ActionButton(
                'Add entry',
                () => edit(items.length),
                primary: true,
                icon: Icons.add,
              ),
              const SizedBox(height: 12),
              for (var index = 0; index < items.length; index++)
                Surface(
                  title: str(items[index]['title'], 'Entry'),
                  children: [
                    Text(str(items[index]['description'])),
                    ActionRow([
                      ActionButton('Edit', () => edit(index)),
                      ActionButton('Remove', () async {
                        if (!await confirm(
                          route,
                          'Remove entry?',
                          'The entry will be removed from this resume.',
                        )) {
                          return;
                        }
                        update(() => items.removeAt(index));
                        document[section] = items;
                      }),
                    ]),
                  ],
                ),
            ],
          );
        },
      ),
    );
    if (mounted) setState(() {});
  }

  Future<void> reorder() async {
    await openPage(
      context,
      StatefulBuilder(
        builder: (context, update) => Scaffold(
          appBar: AppBar(title: const Text('Reorder sections')),
          body: ReorderableListView(
            padding: const EdgeInsets.all(16),
            onReorder: (from, to) => update(
              () => order.insert(to > from ? to - 1 : to, order.removeAt(from)),
            ),
            children: [
              for (final section in order)
                ListTile(key: ValueKey(section), title: Text(label(section))),
            ],
          ),
        ),
      ),
    );
    if (mounted) setState(() {});
  }

  String printable() {
    final output = StringBuffer();
    const escape = HtmlEscape();
    final personal = record(document['personal']);
    void paragraph(Object? value) {
      if (value is List) {
        for (final item in value) {
          paragraph(item);
        }
      } else if (value is Map) {
        final item = record(value);
        final title = str(item['title']);
        if (title.isNotEmpty) output.write('<h3>${escape.convert(title)}</h3>');
        for (final entry in item.entries.where(
          (entry) => !['title', 'id', 'raw'].contains(entry.key),
        )) {
          paragraph(entry.value);
        }
      } else {
        final text = str(value);
        if (text.isNotEmpty) {
          output.write(
            '<p>${escape.convert(condense && text.length > 220 ? '${text.substring(0, 217)}…' : text)}</p>',
          );
        }
      }
    }

    final color = switch (template) {
      'modern' => '#264e36',
      'technical' => '#102445',
      'editorial' => '#533929',
      _ => '#18201c',
    };
    final font = template == 'editorial' || template == 'classic'
        ? 'Georgia, serif'
        : 'Arial, sans-serif';
    final dense = compact || template == 'compact';
    output.write(
      '<!doctype html><html><head><meta charset="utf-8"><style>'
      '@page{size:A4;margin:16mm}body{font-family:$font;color:$color;font-size:${dense ? 10 : 11}pt}'
      'h1{margin-bottom:3px}h2{border-bottom:1px solid #a8b3ab;font-size:13pt}'
      'h3,p{margin:${dense ? 3 : 6}px 0}h2,h3{break-after:avoid}</style></head><body>',
    );
    output.write(
      '<h1>${escape.convert(str(personal['fullName'], 'Resume'))}</h1>',
    );
    paragraph(personal['headline']);
    paragraph(
      ['email', 'phone', 'location', 'linkedin', 'github', 'portfolio']
          .map((key) => str(personal[key]))
          .where((value) => value.isNotEmpty)
          .join(' · '),
    );
    for (final section in order) {
      final value = document[section];
      if (value == null ||
          value == '' ||
          value is List && value.isEmpty ||
          value is Map && value.isEmpty) {
        continue;
      }
      output.write('<h2>${escape.convert(label(section))}</h2>');
      paragraph(value);
    }
    output.write('</body></html>');
    return output.toString();
  }
}
