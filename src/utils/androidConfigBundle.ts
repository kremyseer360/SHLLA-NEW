import { APP_ID, APP_VERSION } from '../types/shilla';

export interface ConfigBundleFile {
  filename: string;
  label: string;
  description: string;
  content: string;
  mime: string;
}

export function getFixedAndroidConfigBundle(): ConfigBundleFile[] {
  const capacitorConfig = {
    appId: APP_ID,
    appName: 'شِلّة بلس',
    webDir: 'dist',
    backgroundColor: '#000000',
    android: {
      backgroundColor: '#000000',
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: false,
    },
    ios: {
      backgroundColor: '#000000',
      contentInset: 'automatic',
      preferredContentMode: 'mobile',
    },
    plugins: {
      SplashScreen: {
        backgroundColor: '#06100e',
        launchShowDuration: 800,
        showSpinner: false,
      },
    },
  };

  const manifestJson = {
    name: 'شِلّة بلس | SHILLA PLUS',
    short_name: 'شِلّة بلس',
    description: 'حاسبة وجلسة ألعاب الورق الحديثة مع مزامنة مشفّرة وأرشيف أوفلاين',
    start_url: '/?source=pwa',
    display: 'standalone',
    orientation: 'portrait',
    dir: 'rtl',
    lang: 'ar',
    background_color: '#0a1412',
    theme_color: '#0a1412',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };

  const serviceWorkerJs = `const CACHE_NAME = 'shilla-plus-v${APP_VERSION}';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Do not duplicate bundled audio/mp3 files into CacheStorage
  if (/\\.(mp3|wav|m4a|ogg|flac)$/i.test(url.pathname)) return;
  // Never cache ntfy.sh live sync responses
  if (url.hostname.includes('ntfy.sh')) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached || caches.match('/index.html'));
      return cached || fetchPromise;
    })
  );
});
`;

  const androidManifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <uses-feature android:name="android.hardware.camera" android:required="false" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="false">

        <activity
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:name=".MainActivity"
            android:label="@string/title_activity_main"
            android:theme="@style/AppTheme.NoActionBarLaunch"
            android:launchMode="singleTask"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

  const buildGradleApp = `android {
    namespace "${APP_ID}"
    compileSdk rootProject.ext.compileSdkVersion
    defaultConfig {
        applicationId "${APP_ID}"
        minSdkVersion rootProject.ext.minSdkVersion
        targetSdkVersion rootProject.ext.targetSdkVersion
        versionCode 1700
        versionName "${APP_VERSION}"
        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }
    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}
`;

  const fixChecklist = `# دليل إصلاح مستودع Android / Capacitor (شِلّة بلس v${APP_VERSION})

1. وحّد المعرّف \`${APP_ID}\` في كل من:
   - capacitor.config.json (\`appId\`)
   - android/app/build.gradle (\`namespace\` و \`applicationId\`)
   - احذف ExampleInstrumentedTest.java القديم (\`com.getcapacitor.app\`) أو عدّل الحزمة.

2. أضف صلاحية الكاميرا داخل android/app/src/main/AndroidManifest.xml (مضمنة في الملف المرفق) حتى يعمل ماسح QR على أندرويد.

3. احذف مجلد \`.idea/\` من المستودع وأضفه إلى \`.gitignore\`.

4. حدّث الحزم وشغّل المزامنة لتحديث package-lock.json و capacitor.settings.gradle تلقائياً:
   npm install
   npm run build
   npx cap sync android

5. استبدل \`icon-maskable-512.png\` القديم بأيقونة \`icon-512.png\` الجديدة الموحدة، ثم أعد تشغيل سكريبت \`android_assets.py\`.

6. تم حذف تخزين ملفات MP3 المكررة من \`sw.js\` حتى لا تتضاعف مساحة التطبيق على الهاتف.

7. تم حذف التعليق المسرّب لرمز المطور وبث الإعلانات العام غير المشفّر، واستبدال \`Function()\` بمحلل رياضي آمن.
`;

  return [
    {
      filename: 'capacitor.config.json',
      label: 'capacitor.config.json',
      description: `معرّف موحّد ${APP_ID} وخلفية أموليد #000000 لنظامي Android و iOS`,
      content: JSON.stringify(capacitorConfig, null, 2),
      mime: 'application/json',
    },
    {
      filename: 'manifest.json',
      label: 'manifest.json',
      description: `إصدار PWA موحّد وأيقونات متناسقة`,
      content: JSON.stringify(manifestJson, null, 2),
      mime: 'application/json',
    },
    {
      filename: 'sw.js',
      label: 'sw.js',
      description: 'كاش نظيف بدون تكرار ملفات MP3 وبدون كاش لـ ntfy.sh',
      content: serviceWorkerJs,
      mime: 'text/javascript',
    },
    {
      filename: 'AndroidManifest.xml',
      label: 'AndroidManifest.xml',
      description: 'يضيف صلاحية الكاميرا CAMERA و WAKE_LOCK ويعطل cleartext',
      content: androidManifestXml,
      mime: 'application/xml',
    },
    {
      filename: 'build.gradle.snippet',
      label: 'android/app/build.gradle (مقطع)',
      description: `توحيد namespace و applicationId إلى ${APP_ID} و versionName ${APP_VERSION}`,
      content: buildGradleApp,
      mime: 'text/plain',
    },
    {
      filename: 'build-android.yml',
      label: '.github/workflows/build-android.yml',
      description: 'يبني APK للأندرويد تلقائياً على GitHub عند كل Push',
      content: `name: Build Android APK
on:
  push:
    branches: [ main, master ]
  workflow_dispatch:
jobs:
  build-android:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - run: npm ci
      - run: npm run build
      - run: npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
      - run: if [ ! -d "android" ]; then npx cap add android; fi
      - run: npx cap sync android
      - run: chmod +x android/gradlew
      - working-directory: android
        run: ./gradlew assembleDebug --no-daemon
      - uses: actions/upload-artifact@v4
        with:
          name: shilla-plus-android-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
`,
      mime: 'text/yaml',
    },
    {
      filename: 'build-ios.yml',
      label: '.github/workflows/build-ios.yml',
      description: 'يبني نسخة آيفون (IPA غير موقّع) تلقائياً على macOS في GitHub',
      content: `name: Build iOS App (IPA)
on:
  push:
    branches: [ main, master ]
  workflow_dispatch:
jobs:
  build-ios:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm install --no-save @capacitor/core @capacitor/cli @capacitor/ios
      - run: if [ ! -d "ios" ]; then npx cap add ios; fi
      - run: npx cap sync ios
      - working-directory: ios/App
        run: |
          xcodebuild -project App.xcodeproj -scheme App -configuration Release -sdk iphoneos -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build
          mkdir -p Payload
          cp -r build/Build/Products/Release-iphoneos/App.app Payload/App.app
          zip -r ../../ShillaPlus-unsigned.ipa Payload
      - uses: actions/upload-artifact@v4
        with:
          name: shilla-plus-ios-unsigned-ipa
          path: ShillaPlus-unsigned.ipa
`,
      mime: 'text/yaml',
    },
    {
      filename: 'ANDROID_IOS_BUILD_GUIDE.md',
      label: 'دليل بناء APK و iOS على GitHub',
      description: 'خطوات رفع المشروع والحصول على APK للأندرويد و IPA للآيفون',
      content: fixChecklist + `\n8. ملفات GitHub Actions جاهزة في \`.github/workflows/build-android.yml\` و \`.github/workflows/build-ios.yml\` — بمجرد رفع المشروع على GitHub بتلاقي APK للأندرويد و IPA للآيفون (جاهز لـ AltStore / Sideloadly / التوقيع) داخل تبويب Actions.`,
      mime: 'text/markdown',
    },
  ];
}
