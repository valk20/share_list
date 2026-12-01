// Top-level build file. Versions live in gradle/libs.versions.toml.
// AGP 9 compiles Kotlin itself, so there is no separate kotlin-android plugin.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
}

// Build output lives OUTSIDE the repo (~/.sharelist-android-build/<module>).
// The repo is inside OneDrive, which locks files in app/build/ while it syncs and
// breaks the build with AccessDeniedException. Keeping build files out of OneDrive avoids that.
subprojects {
    layout.buildDirectory.set(File(System.getProperty("user.home"), ".sharelist-android-build/${project.name}"))
}
