import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nest_electro/src/app.dart';
import 'package:nest_electro/src/core/config/api_config.dart';

void main() {
  ApiConfig.ensureConfiguredFor(isRelease: kReleaseMode);
  runApp(const ProviderScope(child: NestElectroApp()));
}
