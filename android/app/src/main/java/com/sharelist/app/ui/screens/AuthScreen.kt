package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material.icons.rounded.Checklist
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.sharelist.app.Routes
import com.sharelist.app.data.LoginBody
import com.sharelist.app.data.RegisterBody
import com.sharelist.app.data.Session
import com.sharelist.app.data.SessionStore
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.Strings
import com.sharelist.app.ui.components.ScreenScaffold
import kotlinx.coroutines.launch

private val EMAIL = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

class AuthViewModel : ViewModel() {
    var registering by mutableStateOf(false)
    var identifier by mutableStateOf("") // login: username or email
    var username by mutableStateOf("")
    var email by mutableStateOf("")
    var password by mutableStateOf("")
    var confirm by mutableStateOf("")
    var busy by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null)

    /** Same checks as frontend/src/services/authService.ts; returns an error text or null. */
    private fun validate(t: Strings): String? = if (registering) when {
        username.trim().length < 3 -> t.errUsernameShort
        !EMAIL.matches(email.trim()) -> t.errEmail
        password.length < 6 -> t.errPasswordShort
        password != confirm -> t.errPasswordMismatch
        else -> null
    } else when {
        identifier.isBlank() || password.isEmpty() -> t.errRequired
        else -> null
    }

    fun submit(t: Strings, store: SessionStore, onDone: () -> Unit) {
        validate(t)?.let { error = it; return }
        error = null
        busy = true
        viewModelScope.launch {
            val result = if (registering) {
                apiCall { register(RegisterBody(username.trim(), email.trim().lowercase(), password)) }
            } else {
                // An "@" means it's an email, like the website
                val id = identifier.trim()
                val body = if ('@' in id) LoginBody(email = id.lowercase(), passwordHash = password)
                else LoginBody(username = id, passwordHash = password)
                apiCall { login(body) }
            }
            busy = false
            result
                .onSuccess {
                    store.save(Session(it.token, it.user))
                    password = ""
                    confirm = ""
                    onDone()
                }
                .onFailure { error = t.error(it) }
        }
    }
}

@Composable
fun AuthScreen(store: SessionStore, nav: NavController, onSignedIn: (() -> Unit)? = null) {
    val t = LocalStrings.current
    val vm: AuthViewModel = viewModel()
    var showPassword by rememberSaveable { mutableStateOf(false) }

    // By default go back to where the user came from (e.g. the list they wanted to like)
    val done: () -> Unit = onSignedIn ?: { if (!nav.popBackStack()) nav.navigate(Routes.FEED) }

    ScreenScaffold(
        title = if (vm.registering) t.createAccount else t.signIn,
        actions = {
            IconButton(onClick = { nav.navigate(Routes.SETTINGS) }) { Icon(Icons.Outlined.Settings, t.settings) }
        },
    ) {
        Column(
            Modifier
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.primary) {
                Icon(
                    Icons.Rounded.Checklist,
                    null,
                    Modifier
                        .padding(12.dp)
                        .size(32.dp),
                    tint = MaterialTheme.colorScheme.onPrimary,
                )
            }
            Text(
                if (vm.registering) t.createAccount else t.welcomeBack,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                if (vm.registering) t.registerSubtitle else t.signInSubtitle,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(4.dp))

            if (vm.registering) {
                OutlinedTextField(
                    value = vm.username, onValueChange = { vm.username = it },
                    label = { Text(t.username) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = vm.email, onValueChange = { vm.email = it },
                    label = { Text(t.email) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                    modifier = Modifier.fillMaxWidth(),
                )
            } else {
                OutlinedTextField(
                    value = vm.identifier, onValueChange = { vm.identifier = it },
                    label = { Text(t.usernameOrEmail) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            OutlinedTextField(
                value = vm.password, onValueChange = { vm.password = it },
                label = { Text(t.password) }, singleLine = true,
                visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                trailingIcon = {
                    IconButton(onClick = { showPassword = !showPassword }) {
                        Icon(if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, null)
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            )
            if (vm.registering) {
                OutlinedTextField(
                    value = vm.confirm, onValueChange = { vm.confirm = it },
                    label = { Text(t.confirmPassword) }, singleLine = true,
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            vm.error?.let {
                Text(it, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center)
            }

            Button(
                onClick = { vm.submit(t, store, onDone = { done() }) },
                enabled = !vm.busy,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
            ) {
                if (vm.busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                else Text(if (vm.registering) t.register else t.signIn)
            }

            TextButton(onClick = { vm.registering = !vm.registering; vm.error = null }) {
                Text(if (vm.registering) t.haveAccount else t.noAccount)
            }
            Text(t.devHint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
