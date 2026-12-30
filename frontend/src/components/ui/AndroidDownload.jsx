import React from 'react';
import { Download, Smartphone } from 'lucide-react';
import './AndroidDownload.css';

const defaultApk = 'https://github.com/PathfolioApp/Pathfolio-Web/releases/download/android-latest/Pathfolio.apk';
const apk = import.meta.env.VITE_ANDROID_APK_URL?.trim() || defaultApk;

export function AndroidDownload() {
  return (
    <a className="pf-android-download" href={apk} aria-label="Download Pathfolio for Android (APK)">
      <span className="pf-android-download__icon" aria-hidden="true"><Smartphone size={19} /></span>
      <span className="pf-android-download__copy">
        <strong>Pathfolio for Android</strong>
        <small>Get the latest APK</small>
      </span>
      <span className="pf-android-download__action">
        Download <Download size={16} aria-hidden="true" />
      </span>
    </a>
  );
}
