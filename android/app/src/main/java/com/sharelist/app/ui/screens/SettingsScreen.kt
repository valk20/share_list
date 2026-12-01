package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavController
import com.sharelist.app.BuildConfig
import com.sharelist.app.data.SessionStore
import com.sharelist.app.data.ThemeMode
import com.sharelist.app.ui.components.ScreenScaffold
import com.sharelist.app.i18n.LocalStrings

@Composable
fun SettingsScreen(store: SessionStore, nav: NavController) {
    val t = LocalStrings.current
    val lang by store.language.collectAsStateWithLifecycle()
    val theme by store.theme.collectAsStateWithLifecycle()

    ScreenScaffold(title = t.settings, onBack = { nav.popBackStack() }) {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            Section(t.language)
            // Each language is written in itself, so it can be found whichever is active
            Choice("English", lang == "en") { store.setLanguage("en") }
            Choice("עברית", lang == "he") { store.setLanguage("he") }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Section(t.theme)
            Choice(t.themeSystem, theme == ThemeMode.SYSTEM) { store.setTheme(ThemeMode.SYSTEM) }
            Choice(t.themeLight, theme == ThemeMode.LIGHT) { store.setTheme(ThemeMode.LIGHT) }
            Choice(t.themeDark, theme == ThemeMode.DARK) { store.setTheme(ThemeMode.DARK) }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Section(t.server)
            Text(
                BuildConfig.API_BASE_URL,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 16.dp),
            )
            Text(
                "v${BuildConfig.VERSION_NAME}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(16.dp),
            )
        }
    }
}

@Composable
private fun Section(title: String) {
    Text(
        title,
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 4.dp),
    )
}

@Composable
private fun Choice(label: String, selected: Boolean, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .selectable(selected = selected, onClick = onClick, role = Role.RadioButton)
            .padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(selected = selected, onClick = null)
        Text(label, Modifier.padding(8.dp))
    }
}
