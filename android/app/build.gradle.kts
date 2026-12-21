import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val releaseSigningProperties = Properties()
val releaseSigningFile = rootProject.file("keystore.properties")
if (releaseSigningFile.exists()) {
    releaseSigningFile.inputStream().use { releaseSigningProperties.load(it) }
}
val releaseStoreFile = System.getenv("CONNECT_RELEASE_STORE_FILE")
    ?: releaseSigningProperties.getProperty("storeFile")
val releaseStorePassword = System.getenv("CONNECT_RELEASE_STORE_PASSWORD")
    ?: releaseSigningProperties.getProperty("storePassword")
val releaseKeyAlias = System.getenv("CONNECT_RELEASE_KEY_ALIAS")
    ?: releaseSigningProperties.getProperty("keyAlias")
val releaseKeyPassword = System.getenv("CONNECT_RELEASE_KEY_PASSWORD")
    ?: releaseSigningProperties.getProperty("keyPassword")


if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

android {
    namespace = "com.banjaraconnect.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.banjaraconnect.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    signingConfigs {
        create("release") {
            if (!releaseStoreFile.isNullOrBlank()) {
                storeFile = file(releaseStoreFile)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (!releaseStoreFile.isNullOrBlank() &&
                !releaseStorePassword.isNullOrBlank() &&
                !releaseKeyAlias.isNullOrBlank() &&
                !releaseKeyPassword.isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.firebase:firebase-messaging:24.1.0")
}
