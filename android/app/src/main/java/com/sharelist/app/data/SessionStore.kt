package com.sharelist.app.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

private val Context.dataStore by preferencesDataStore(name = "sharelist")

enum class ThemeMode { SYSTEM, LIGHT, DARK }

data class Session(val token: String, val user: User)

/**
 * Saved on the phone: the login session, language and theme.
 * Like the website's AuthContext / LanguageContext / ThemeContext.
 */
class SessionStore(private val context: Context, private val scope: CoroutineScope) {

    private object Keys {
        val token = stringPreferencesKey("token")
        val user = stringPreferencesKey("user")
        val language = stringPreferencesKey("language")
        val theme = stringPreferencesKey("theme")
    }

    private val _session = MutableStateFlow<Session?>(null)
    val session: StateFlow<Session?> = _session.asStateFlow()

    private val _language = MutableStateFlow("en")
    val language: StateFlow<String> = _language.asStateFlow()

    private val _theme = MutableStateFlow(ThemeMode.SYSTEM)
    val theme: StateFlow<ThemeMode> = _theme.asStateFlow()

    private val _loaded = MutableStateFlow(false)
    /** True once the saved values have been read (show nothing before that, to avoid a flash). */
    val loaded: StateFlow<Boolean> = _loaded.asStateFlow()

    init {
        scope.launch {
            val prefs = context.dataStore.data.first()
            val token = prefs[Keys.token]
            val user = prefs[Keys.user]?.let { runCatching { ApiClient.json.decodeFromString<User>(it) }.getOrNull() }
            if (token != null && user != null) {
                ApiClient.token = token
                _session.value = Session(token, user)
            }
            _language.value = prefs[Keys.language] ?: "en"
            _theme.value = prefs[Keys.theme]?.let { runCatching { ThemeMode.valueOf(it) }.getOrNull() } ?: ThemeMode.SYSTEM
            _loaded.value = true

            // Check the saved token is still valid (expired after 7 days); refresh the user.
            if (token != null) {
                apiCall { me() }
                    .onSuccess { r -> _session.value?.let { save(it.copy(user = r.user)) } }
                    .onFailure { if (it is ApiError.Server && it.status == 401) logout() }
            }
        }
    }

    fun save(session: Session) {
        ApiClient.token = session.token
        _session.value = session
        scope.launch {
            context.dataStore.edit {
                it[Keys.token] = session.token
                it[Keys.user] = ApiClient.json.encodeToString(session.user)
            }
        }
    }

    fun logout() {
        ApiClient.token = null
        _session.value = null
        scope.launch {
            context.dataStore.edit {
                it.remove(Keys.token)
                it.remove(Keys.user)
            }
        }
    }

    fun setLanguage(lang: String) {
        _language.value = lang
        scope.launch { context.dataStore.edit { it[Keys.language] = lang } }
    }

    fun setTheme(mode: ThemeMode) {
        _theme.value = mode
        scope.launch { context.dataStore.edit { it[Keys.theme] = mode.name } }
    }
}
