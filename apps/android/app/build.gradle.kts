import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// The public client key (ADR-047) comes from a git-ignored file. A missing file or
// value yields an empty key, which the app detects and reports (ConfigurationCheck).
val secrets = Properties().apply {
    val file = rootProject.file("secrets.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
val mirachApiKey: String = secrets.getProperty("MIRACH_API_KEY", "").trim()
// WEB-type OAuth client ID for Credential Manager (optional: blank hides the Google button).
val googleWebClientId: String = secrets.getProperty("GOOGLE_WEB_CLIENT_ID", "").trim()

// Release signing (upload key) lives OUTSIDE the repository, see scripts/create-upload-key.sh.
// Without the file everything but `bundleRelease` still works (release APK stays unsigned).
val signingPropertiesFile: File = File(
    System.getenv("MIRACH_ANDROID_SIGNING")
        ?: "${System.getProperty("user.home")}/.config/mirach/android-upload.properties",
)
val signingProperties: Properties? = signingPropertiesFile.takeIf { it.isFile }
    ?.let { file -> Properties().apply { file.inputStream().use { load(it) } } }
    ?.takeIf { props -> listOf("storeFile", "storePassword", "keyAlias", "keyPassword").all { !props.getProperty(it).isNullOrBlank() } }

gradle.taskGraph.whenReady {
    if (signingProperties == null && hasTask(":app:bundleRelease")) {
        throw GradleException(
            "bundleRelease needs the upload key: create ${signingPropertiesFile.path} " +
                "(keys storeFile, storePassword, keyAlias, keyPassword) with apps/android/scripts/create-upload-key.sh, " +
                "or point MIRACH_ANDROID_SIGNING at another properties file.",
        )
    }
}

android {
    namespace = "app.mirachbudget.android"
    compileSdk = 37

    defaultConfig {
        applicationId = "app.mirachbudget.android"
        minSdk = 26
        targetSdk = 36
        versionCode = providers.gradleProperty("mirach.versionCode").get().toInt()
        versionName = providers.gradleProperty("mirach.versionName").get()

        buildConfigField("String", "API_BASE_URL", "\"https://mirach-api.onrender.com\"")
        buildConfigField("String", "MIRACH_API_KEY", "\"$mirachApiKey\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"$googleWebClientId\"")
    }

    signingConfigs {
        if (signingProperties != null) {
            create("release") {
                storeFile = file(signingProperties.getProperty("storeFile"))
                storePassword = signingProperties.getProperty("storePassword")
                keyAlias = signingProperties.getProperty("keyAlias")
                keyPassword = signingProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            // Debug builds talk to the API running on this machine (docs/entorno-local.md).
            // 10.0.2.2 is the host's loopback as seen from the emulator. The key is a fixed
            // local value, not a secret: the local API is started with the same one.
            buildConfigField("String", "API_BASE_URL", "\"http://10.0.2.2:3333\"")
            buildConfigField("String", "MIRACH_API_KEY", "\"mirach-local-dev-api-key-not-a-secret\"")
        }
        release {
            signingConfigs.findByName("release")?.let { signingConfig = it }
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play.services.auth)
    implementation(libs.googleid)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    // Generated API client (core/api/generated, see scripts/generate-api.sh): Retrofit + OkHttp.
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging.interceptor)
    implementation(libs.retrofit)
    implementation(libs.retrofit.converter.kotlinx.serialization)
    implementation(libs.retrofit.converter.scalars)
    debugImplementation(libs.androidx.compose.ui.tooling)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.okhttp.mockwebserver)
}
