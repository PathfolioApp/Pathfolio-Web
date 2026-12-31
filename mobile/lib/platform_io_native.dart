import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

Future<void> sharePdfBytes(Uint8List bytes, String filename) async {
  final cache = await getTemporaryDirectory();
  final directory = Directory('${cache.path}/pathfolio-pdfs');
  await directory.create(recursive: true);
  await for (final old in directory.list()) {
    if (old is File &&
        DateTime.now().difference(await old.lastModified()).inHours >= 1) {
      await old.delete();
    }
  }
  final safe = filename
      .replaceAll(RegExp(r'[^\w .-]'), '_')
      .replaceFirst(RegExp(r'\.pdf$', caseSensitive: false), '');
  final file = await File(
    '${directory.path}/${DateTime.now().microsecondsSinceEpoch}-${safe.isEmpty ? 'Pathfolio' : safe}.pdf',
  ).writeAsBytes(bytes);
  await SharePlus.instance.share(
    ShareParams(files: [XFile(file.path, mimeType: 'application/pdf')]),
  );
}
