import java.util.Properties

plugins { id("com.android.application") }

// Signing values come from keystore.properties (never committed) or from environment variables.
val signing = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
fun secret(name: String): String? = signing.getProperty(name) ?: System.getenv("PERFECTEDU_" + name.uppercase())

android {
    namespace = "in.co.perfectedu.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "in.co.perfectedu.app"
        minSdk = 24
        targetSdk = 36
        versionCode = (System.getenv("APP_BUILD") ?: "1").toInt()
        versionName = "1.0.0"
    }
    signingConfigs {
        create("upload") {
            secret("storeFile")?.let { storeFile = file(it) }
            storePassword = secret("storePassword")
            keyAlias = secret("keyAlias")
            keyPassword = secret("keyPassword")
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (secret("storeFile") != null) signingConfig = signingConfigs.getByName("upload")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
