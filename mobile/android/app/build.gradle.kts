plugins {
    id("com.android.application")
    id("kotlin-android")
    id("dev.flutter.flutter-gradle-plugin")
    id("com.google.gms.google-services") version "4.6.0" apply false
}

if (file("google-services.json").isFile) {
    apply(plugin = "com.google.gms.google-services")
}

val releaseKeystore = System.getenv("PATHFOLIO_KEYSTORE")
if (System.getenv("PATHFOLIO_RELEASE") == "true") {
    require(!releaseKeystore.isNullOrBlank()) { "A release signing keystore is required." }
    require(!System.getenv("PATHFOLIO_KEYSTORE_PASSWORD").isNullOrBlank()) { "PATHFOLIO_KEYSTORE_PASSWORD is required." }
    require(!System.getenv("PATHFOLIO_KEY_ALIAS").isNullOrBlank()) { "PATHFOLIO_KEY_ALIAS is required." }
    require(!System.getenv("PATHFOLIO_KEY_PASSWORD").isNullOrBlank()) { "PATHFOLIO_KEY_PASSWORD is required." }
}

android {
    namespace = "in.potenfyr.pathfolio"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "in.potenfyr.pathfolio"
        minSdk = maxOf(23, flutter.minSdkVersion)
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    if (!releaseKeystore.isNullOrBlank()) {
        signingConfigs {
            create("pathfolioRelease") {
                storeFile = file(releaseKeystore)
                storePassword = System.getenv("PATHFOLIO_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("PATHFOLIO_KEY_ALIAS")
                keyPassword = System.getenv("PATHFOLIO_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (releaseKeystore.isNullOrBlank()) "debug" else "pathfolioRelease")
        }
    }
}

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:33.12.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-messaging")
    implementation("com.google.android.gms:play-services-auth:21.3.0")
}

flutter {
    source = "../.."
}
