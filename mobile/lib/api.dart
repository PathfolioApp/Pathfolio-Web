import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

typedef Json = Map<String, dynamic>;

Json record(Object? value) =>
    value is Map ? Map<String, dynamic>.from(value) : {};
List<Json> records(Object? value) =>
    value is List ? value.whereType<Map>().map(record).toList() : [];
String str(Object? value, [String fallback = '']) =>
    value is String && value.isNotEmpty || value is num
    ? value.toString()
    : fallback;
String id(Object? value) => Uri.encodeComponent(str(value));
String label(String key) {
  final words = key
      .replaceAllMapped(RegExp(r'([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}')
      .replaceAll(RegExp(r'[_-]'), ' ');
  return words.isEmpty ? words : words[0].toUpperCase() + words.substring(1);
}

const webOrigin = String.fromEnvironment(
  'PATHFOLIO_WEB_URL',
  defaultValue: 'https://pathfolio.potenfyr.in',
);
const downloadUrl =
    'https://github.com/PathfolioApp/Pathfolio-Web/releases/download/android-latest/Pathfolio.apk';

class ApiException implements Exception {
  const ApiException(this.message, [this.status = 0, this.code = '']);
  final String message;
  final int status;
  final String code;
  @override
  String toString() => message;
}

class PathfolioApi {
  PathfolioApi({http.Client? client, String? origin})
    : client = client ?? http.Client(),
      origin =
          (origin ??
                  const String.fromEnvironment(
                    'PATHFOLIO_API_URL',
                    defaultValue: 'https://pathfolio.potenfyr.in',
                  ))
              .replaceFirst(RegExp(r'/+$'), '')
              .replaceFirst(RegExp(r'/api$', caseSensitive: false), '');
  final http.Client client;
  final String origin;
  VoidCallback? onUnauthorized;
  VoidCallback? onPasswordRequired;
  String? token;

  Uri uri(String path) {
    if (!path.startsWith('/api/')) throw ArgumentError.value(path, 'path');
    return Uri.parse('$origin$path');
  }

  Map<String, String> headers({bool json = false, bool authenticated = true}) =>
      {
        'X-Client': 'mobile',
        if (authenticated && token != null) 'Authorization': 'Bearer $token',
        if (json) 'Content-Type': 'application/json',
      };

  Future<http.Response> send(http.BaseRequest request) async {
    final requestToken = request.headers['Authorization'];
    final http.Response response;
    try {
      response = await client
          .send(request)
          .then(http.Response.fromStream)
          .timeout(const Duration(seconds: 90));
    } on TimeoutException {
      throw const ApiException(
        'Pathfolio took too long to respond. Try again.',
      );
    } on http.ClientException {
      throw const ApiException(
        'Could not reach Pathfolio. Check your connection and try again.',
      );
    } on SocketException {
      throw const ApiException(
        'Could not reach Pathfolio. Check your connection and try again.',
      );
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return response;
    }
    Json data = {};
    try {
      data = record(jsonDecode(utf8.decode(response.bodyBytes)));
    } on FormatException {
      // Proxies can return an HTML error page.
    }
    if (requestToken != null && requestToken == 'Bearer $token') {
      if (response.statusCode == 401) onUnauthorized?.call();
      if (data['code'] == 'password_change_required') {
        onPasswordRequired?.call();
      }
    }
    throw ApiException(
      str(data['message'], switch (response.statusCode) {
        401 => 'Sign in to continue.',
        403 => 'Your account does not have permission for this action.',
        429 => 'Too many requests. Try again shortly.',
        _ => 'The request could not be completed.',
      }),
      response.statusCode,
      str(data['code']),
    );
  }

  Future<Object?> request(
    String path, {
    String method = 'GET',
    Json? body,
    bool authenticated = true,
  }) async {
    final request = http.Request(method, uri(path))
      ..headers.addAll(
        headers(json: body != null, authenticated: authenticated),
      );
    if (body != null) request.body = jsonEncode(body);
    final response = await send(request);
    if (response.body.isEmpty) return null;
    try {
      return jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      throw const ApiException('Pathfolio returned an unexpected response.');
    }
  }

  Future<Json> get(String path) async => record(await request(path));

  Future<bool> pdfUpload(
    String path, {
    String method = 'POST',
    Map<String, String> fields = const {},
  }) async {
    final selection = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    final file = selection?.files.singleOrNull;
    if (file?.path == null) return false;
    final request = http.MultipartRequest(method, uri(path))
      ..headers.addAll(headers())
      ..fields.addAll(fields)
      ..files.add(
        await http.MultipartFile.fromPath(
          'file',
          file!.path!,
          filename: file.name,
          contentType: MediaType('application', 'pdf'),
        ),
      );
    await send(request);
    return true;
  }

  Future<void> sharePdf(String path, String name, {String? html}) async {
    final request = http.Request(html == null ? 'GET' : 'POST', uri(path))
      ..headers.addAll(headers(json: html != null));
    if (html != null) {
      request.body = jsonEncode({'html': html, 'filename': name});
    }
    final response = await send(request);
    final bytes = response.bodyBytes;
    if (bytes.length < 5 ||
        ascii.decode(bytes.take(5).toList(), allowInvalid: true) != '%PDF-') {
      throw const ApiException('Pathfolio did not return a PDF.');
    }
    final cache = await getTemporaryDirectory();
    final directory = Directory('${cache.path}/pathfolio-pdfs');
    await directory.create(recursive: true);
    await for (final old in directory.list()) {
      if (old is File &&
          DateTime.now().difference(await old.lastModified()).inHours >= 1) {
        await old.delete();
      }
    }
    final safe = name
        .replaceAll(RegExp(r'[^\w .-]'), '_')
        .replaceFirst(RegExp(r'\.pdf$', caseSensitive: false), '');
    final file = await File(
      '${directory.path}/${DateTime.now().microsecondsSinceEpoch}-${safe.isEmpty ? 'Pathfolio' : safe}.pdf',
    ).writeAsBytes(bytes);
    await SharePlus.instance.share(
      ShareParams(files: [XFile(file.path, mimeType: 'application/pdf')]),
    );
  }
}

class Session extends ChangeNotifier {
  Session(this.api, {FlutterSecureStorage? storage})
    : storage = storage ?? const FlutterSecureStorage() {
    api.onUnauthorized = () => unawaited(clear());
    api.onPasswordRequired = () => unawaited(restore());
  }
  final PathfolioApi api;
  final FlutterSecureStorage storage;
  static const storageKey = 'pathfolio.student.session';
  Json account = {};
  bool loading = true;
  String? error;

  bool can(String permission) {
    final permissions = account['permissions'];
    return permissions is List && permissions.contains(permission);
  }

  bool get requiresPassword => account['mustChangePassword'] == true;
  bool get requiresOnboarding =>
      record(account['onboarding'])['completed'] == false;

  Future<void> restore() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      api.token ??= await storage.read(key: storageKey);
      if (api.token != null) {
        final result = await api.get('/api/auth/me');
        final user = record(result['student']);
        if (user.isEmpty || !isStudent(user)) {
          await clear();
        } else {
          account = user;
        }
      }
    } catch (failure) {
      if (failure is! ApiException || failure.status != 401) {
        error = failure.toString();
      }
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  static bool isStudent(Json user) {
    final portal = record(user['role'])['portal'];
    return portal == null
        ? user['isAdmin'] != true && user['isRecruiter'] != true
        : portal == 'student';
  }

  Future<void> adopt(Json result) async {
    final user = record(result['student'] ?? result['data']);
    final token = str(result['token']);
    if (token.isEmpty || user.isEmpty) {
      throw const ApiException('Pathfolio did not return a session.');
    }
    if (!isStudent(user)) {
      try {
        api.token = token;
        await api.request('/api/auth/logout', method: 'POST');
      } on ApiException {
        // The rejected session still must be discarded locally.
      } finally {
        api.token = null;
      }
      throw const ApiException(
        'Sign in with a student account to use Pathfolio for Android.',
      );
    }
    await storage.write(key: storageKey, value: token);
    api.token = token;
    account = user;
    notifyListeners();
  }

  Future<void> clear() async {
    api.token = null;
    account = {};
    try {
      await storage.delete(key: storageKey);
    } finally {
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    try {
      await api.request('/api/auth/logout', method: 'POST');
    } on ApiException {
      // Clear local session even if the server is unreachable or already revoked.
    } finally {
      await clear();
    }
  }

  Future<void> adoptFirebaseToken(String idToken) async {
    final result = record(
      await api.request(
        '/api/auth/firebase',
        method: 'POST',
        body: {'idToken': idToken},
        authenticated: false,
      ),
    );
    await adopt(result);
  }

  Future<void> adoptEmailLinkToken(String magicToken) async {
    final result = record(
      await api.request(
        '/api/auth/email-link/verify',
        method: 'POST',
        body: {'token': magicToken},
        authenticated: false,
      ),
    );
    await adopt(result);
  }
}
