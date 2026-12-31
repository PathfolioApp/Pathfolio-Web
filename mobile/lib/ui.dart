import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';

const forest = Color(0xff264e36);
const paper = Color(0xfffbf9f5);
const border = Color(0xffe8e3d8);
const ink = Color(0xff18201c);
const muted = Color(0xff48544f);

ThemeData pathfolioTheme() {
  final base = ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: ColorScheme.fromSeed(
      seedColor: forest,
      primary: forest,
      surface: Colors.white,
    ),
    scaffoldBackgroundColor: paper,
  );
  return base.copyWith(
    appBarTheme: const AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      surfaceTintColor: paper,
    ),
    textTheme: base.textTheme.copyWith(
      headlineLarge: const TextStyle(
        fontFamily: 'Newsreader',
        fontSize: 38,
        height: 1.1,
        color: ink,
      ),
      headlineSmall: const TextStyle(
        fontFamily: 'Newsreader',
        fontSize: 26,
        height: 1.13,
        color: ink,
      ),
      bodyLarge: const TextStyle(fontSize: 16, height: 1.45, color: ink),
      bodyMedium: const TextStyle(fontSize: 14, height: 1.45, color: muted),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xffd8d2c4)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        side: const BorderSide(color: Color(0xffc2cec4)),
      ),
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: Color(0xffdce8df),
      height: 72,
    ),
  );
}

Future<T?> openPage<T>(BuildContext context, Widget child) =>
    Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => child));

Future<void> external(String value) async {
  final link = Uri.tryParse(value);
  if (link == null ||
      link.scheme != 'https' ||
      link.host.isEmpty ||
      !await launchUrl(link, mode: LaunchMode.externalApplication)) {
    throw const ApiException('This link could not be opened.');
  }
}

Future<bool> confirm(BuildContext context, String title, String detail) async =>
    await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(title),
        content: Text(detail),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    ) ??
    false;

class Surface extends StatelessWidget {
  const Surface({super.key, this.title, this.trailing, required this.children});
  final String? title;
  final Widget? trailing;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(18),
    margin: const EdgeInsets.only(bottom: 12),
    decoration: BoxDecoration(
      color: Colors.white,
      border: Border.all(color: border),
      borderRadius: BorderRadius.circular(21),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title != null) ...[
          Row(
            children: [
              Expanded(
                child: Text(
                  title!,
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
              ),
              ...[trailing].whereType<Widget>(),
            ],
          ),
          const SizedBox(height: 10),
        ],
        ...children,
      ],
    ),
  );
}

class Screen extends StatelessWidget {
  const Screen({
    super.key,
    required this.title,
    required this.children,
    this.subtitle,
    this.refresh,
    this.nested = true,
  });
  final String title;
  final String? subtitle;
  final List<Widget> children;
  final Future<void> Function()? refresh;
  final bool nested;
  @override
  Widget build(BuildContext context) {
    final list = ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      children: [
        Text(title, style: Theme.of(context).textTheme.headlineLarge),
        if (subtitle != null) ...[const SizedBox(height: 7), Text(subtitle!)],
        const SizedBox(height: 22),
        ...children,
      ],
    );
    final content = refresh == null
        ? list
        : RefreshIndicator(onRefresh: refresh!, child: list);
    return nested
        ? Scaffold(
            appBar: AppBar(),
            body: SafeArea(top: false, child: content),
          )
        : content;
  }
}

class Problem extends StatelessWidget {
  const Problem(this.error, {super.key, this.retry});
  final Object error;
  final VoidCallback? retry;
  @override
  Widget build(BuildContext context) => Surface(
    children: [
      Text(
        error.toString(),
        style: TextStyle(color: Theme.of(context).colorScheme.error),
      ),
      if (retry != null)
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(onPressed: retry, child: const Text('Try again')),
        ),
    ],
  );
}

class RemoteScreen extends StatefulWidget {
  const RemoteScreen({
    super.key,
    required this.title,
    required this.load,
    required this.content,
    this.nested = true,
    this.subtitle,
  });
  final String title;
  final String? subtitle;
  final Future<Object?> Function() load;
  final List<Widget> Function(Object? data, Future<void> Function() refresh)
  content;
  final bool nested;

  @override
  State<RemoteScreen> createState() => _RemoteScreenState();
}

class _RemoteScreenState extends State<RemoteScreen> {
  Object? _data;
  Object? _error;
  bool _loading = true;
  int _revision = 0;

  @override
  void initState() {
    super.initState();
    refresh();
  }

  Future<void> refresh() async {
    final revision = ++_revision;
    try {
      final result = await widget.load();
      if (!mounted || revision != _revision) return;
      setState(() {
        _data = result;
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted || revision != _revision) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Screen(
    title: widget.title,
    subtitle: widget.subtitle,
    nested: widget.nested,
    refresh: refresh,
    children: [
      if (_loading) const LinearProgressIndicator(),
      if (_error != null) Problem(_error!, retry: refresh),
      if (!_loading && (_error == null || _data != null))
        ...widget.content(_data, refresh),
    ],
  );
}

class ActionButton extends StatefulWidget {
  const ActionButton(
    this.text,
    this.action, {
    super.key,
    this.primary = false,
    this.icon,
  });
  final String text;
  final Future<void> Function() action;
  final bool primary;
  final IconData? icon;
  @override
  State<ActionButton> createState() => _ActionButtonState();
}

class _ActionButtonState extends State<ActionButton> {
  bool _busy = false;
  Future<void> _run() async {
    setState(() => _busy = true);
    try {
      await widget.action();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final icon = _busy
        ? const SizedBox.square(
            dimension: 16,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        : widget.icon == null
        ? null
        : Icon(widget.icon, size: 19);
    final child = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[icon, const SizedBox(width: 8)],
        Flexible(child: Text(widget.text)),
      ],
    );
    return widget.primary
        ? FilledButton(onPressed: _busy ? null : _run, child: child)
        : OutlinedButton(onPressed: _busy ? null : _run, child: child);
  }
}

class ActionRow extends StatelessWidget {
  const ActionRow(this.children, {super.key});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 10),
    child: Wrap(spacing: 8, runSpacing: 8, children: children),
  );
}

class FieldSpec {
  const FieldSpec(
    this.key,
    this.title, {
    this.required = false,
    this.secret = false,
    this.lines = 1,
    this.type,
    this.options = const {},
    this.toggle = false,
    this.min = 0,
  });
  final String key;
  final String title;
  final bool required;
  final bool secret;
  final int lines;
  final TextInputType? type;
  final Map<String, String> options;
  final bool toggle;
  final int min;
}

class Editor extends StatefulWidget {
  const Editor({
    super.key,
    required this.fields,
    required this.submit,
    this.initial = const {},
    this.button = 'Save changes',
  });
  final List<FieldSpec> fields;
  final Json initial;
  final String button;
  final Future<void> Function(Json) submit;

  @override
  State<Editor> createState() => _EditorState();
}

class _EditorState extends State<Editor> {
  final form = GlobalKey<FormState>();
  late final Json values = {...widget.initial};
  bool busy = false;
  Object? error;

  Future<void> save() async {
    if (!form.currentState!.validate()) return;
    form.currentState!.save();
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.submit({
        for (final field in widget.fields)
          field.key: values[field.key] ?? (field.toggle ? false : ''),
      });
    } catch (failure) {
      if (mounted) setState(() => error = failure);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String? validate(FieldSpec field, String? value) {
    final input = value?.trim() ?? '';
    if (field.required && input.isEmpty) {
      return 'Enter ${field.title.toLowerCase()}.';
    }
    if (input.isNotEmpty && input.length < field.min) {
      return 'Use at least ${field.min} characters.';
    }
    if (field.type == TextInputType.emailAddress &&
        input.isNotEmpty &&
        !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(input)) {
      return 'Enter a valid email address.';
    }
    return null;
  }

  @override
  Widget build(BuildContext context) => Form(
    key: form,
    child: AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final field in widget.fields)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: field.toggle
                  ? SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(field.title),
                      value: values[field.key] == true,
                      onChanged: busy
                          ? null
                          : (value) =>
                                setState(() => values[field.key] = value),
                    )
                  : field.options.isNotEmpty
                  ? DropdownButtonFormField<String>(
                      initialValue: field.options.containsKey(values[field.key])
                          ? values[field.key] as String
                          : null,
                      decoration: InputDecoration(labelText: field.title),
                      isExpanded: true,
                      items: field.options.entries
                          .map(
                            (item) => DropdownMenuItem(
                              value: item.key,
                              child: Text(item.value),
                            ),
                          )
                          .toList(),
                      onChanged: busy
                          ? null
                          : (value) => values[field.key] = value,
                      onSaved: (value) => values[field.key] = value,
                      validator: (value) => validate(field, value),
                    )
                  : TextFormField(
                      initialValue: str(values[field.key]),
                      enabled: !busy,
                      obscureText: field.secret,
                      autocorrect: !field.secret,
                      keyboardType: field.type,
                      maxLines: field.lines,
                      autofillHints: field.secret
                          ? const [AutofillHints.password]
                          : field.type == TextInputType.emailAddress
                          ? const [AutofillHints.email]
                          : null,
                      decoration: InputDecoration(labelText: field.title),
                      validator: (value) => validate(field, value),
                      onSaved: (value) => values[field.key] = field.secret
                          ? value ?? ''
                          : (value ?? '').trim(),
                    ),
            ),
          if (error != null) Problem(error!),
          FilledButton(
            onPressed: busy ? null : save,
            child: busy
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(widget.button),
          ),
        ],
      ),
    ),
  );
}

Future<void> editPage(
  BuildContext context,
  String title,
  List<FieldSpec> fields,
  Future<void> Function(Json) submit, {
  Json initial = const {},
  String button = 'Save changes',
}) async {
  await openPage(
    context,
    Builder(
      builder: (route) => Screen(
        title: title,
        children: [
          Surface(
            children: [
              Editor(
                fields: fields,
                initial: initial,
                button: button,
                submit: (values) async {
                  await submit(values);
                  if (route.mounted) Navigator.pop(route);
                },
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

Widget facts(Object? data) {
  if (data is List) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final value in data)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: facts(value),
          ),
      ],
    );
  }
  if (data is Map) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final item in record(data).entries.where(
          (e) =>
              ![
                'id',
                'studentId',
                'token',
                'storageKey',
                'filePath',
                'fileId',
                'key',
              ].contains(e.key) &&
              e.value != null &&
              e.value != '' &&
              (e.value is! List || (e.value as List).isNotEmpty),
        ))
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label(item.key),
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    color: ink,
                  ),
                ),
                facts(item.value),
              ],
            ),
          ),
      ],
    );
  }
  return Text(data is bool ? (data ? 'Yes' : 'No') : str(data, '-'));
}

List<String> split(Object? value, [Pattern separator = ',']) => str(value)
    .split(separator)
    .map((item) => item.trim())
    .where((item) => item.isNotEmpty)
    .toList();
