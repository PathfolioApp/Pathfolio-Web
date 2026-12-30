import React from 'react';
import { Download } from 'lucide-react';
import './AndroidDownload.css';

const defaultApk = 'https://github.com/PathfolioApp/Pathfolio-Web/releases/download/android-latest/Pathfolio.apk';
const apk = import.meta.env.VITE_ANDROID_APK_URL?.trim() || defaultApk;

export function AndroidDownload() {
  return <a className="pf-android-download" href={apk}><Download size={17} aria-hidden="true" /> Download Android app <small>APK</small></a>;
}
