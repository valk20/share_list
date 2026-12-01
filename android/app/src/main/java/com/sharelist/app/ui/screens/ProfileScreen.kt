package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.sharelist.app.Routes
import com.sharelist.app.data.DataEvents
import com.sharelist.app.data.ListSummary
import com.sharelist.app.data.Session
import com.sharelist.app.data.SessionStore
import com.sharelist.app.data.UpdateMeBody
import com.sharelist.app.data.UserStats
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.fmt
import com.sharelist.app.ui.components.Avatar
import com.sharelist.app.ui.components.EmptyBox
import com.sharelist.app.ui.components.ErrorBox
import com.sharelist.app.ui.components.ListRow
import com.sharelist.app.ui.components.LoadingBox
import com.sharelist.app.ui.components.LocalToast
import com.sharelist.app.ui.components.ScreenScaffold
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

class ProfileViewModel : ViewModel() {
    var myLists by mutableStateOf<List<ListSummary>>(emptyList()); private set
    var liked by mutableStateOf<List<ListSummary>>(emptyList()); private set
    var likedError by mutableStateOf<Throwable?>(null); private set
    var loading by mutableStateOf(true); private set
    var refreshing by mutableStateOf(false); private set
    var error by mutableStateOf<Throwable?>(null); private set
    var busy by mutableStateOf(false); private set

    init {
        load()
        viewModelScope.launch { DataEvents.version.drop(1).collect { load(quiet = true) } }
    }

    fun refresh() { refreshing = true; load(quiet = true) }

    fun load(quiet: Boolean = false) {
        if (!quiet) loading = true
        viewModelScope.launch {
            val mine = async { apiCall { myLists() } }
            val likes = async { apiCall { myLikedLists() } }
            mine.await().onSuccess { myLists = it.lists; error = null }.onFailure { error = it }
            likes.await().onSuccess { liked = it.lists; likedError = null }.onFailure { likedError = it }
            loading = false
            refreshing = false
        }
    }

    fun updateMe(store: SessionStore, username: String, email: String, onDone: () -> Unit, onError: (Throwable) -> Unit) {
        val current = store.session.value ?: return
        busy = true
        viewModelScope.launch {
            apiCall {
                updateMe(
                    UpdateMeBody(
                        username = username.takeIf { it != current.user.username },
                        email = email.takeIf { it != current.user.email },
                    )
                )
            }
                .onSuccess { r ->
                    // The backend sends a fresh token because the username is inside it
                    store.save(Session(r.token ?: current.token, r.user))
                    DataEvents.changed()
                    onDone()
                }
                .onFailure(onError)
            busy = false
        }
    }

    fun loadStats(onDone: (UserStats) -> Unit, onError: (Throwable) -> Unit) {
        busy = true
        viewModelScope.launch {
            apiCall { myStats() }.onSuccess(onDone).onFailure(onError)
            busy = false
        }
    }

    fun deleteAccount(store: SessionStore, onDone: () -> Unit, onError: (Throwable) -> Unit) {
        busy = true
        viewModelScope.launch {
            apiCall { deleteMe() }
                .onSuccess { store.logout(); DataEvents.changed(); onDone() }
                .onFailure(onError)
            busy = false
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(store: SessionStore, nav: NavController) {
    val t = LocalStrings.current
    val toast = LocalToast.current
    val session by store.session.collectAsStateWithLifecycle()
    val user = session?.user

    if (user == null) {
        ScreenScaffold(title = t.profile) {
            EmptyBox(t.signInToSeeProfile, action = t.signIn, onAction = { nav.navigate(Routes.AUTH) })
        }
        return
    }

    val vm: ProfileViewModel = viewModel()
    var tab by rememberSaveable { mutableIntStateOf(0) }
    var editing by remember { mutableStateOf(false) }
    var deleteStats by remember { mutableStateOf<UserStats?>(null) }
    val onError: (Throwable) -> Unit = { toast(t.error(it)) }

    ScreenScaffold(
        title = t.profile,
        actions = {
            IconButton(onClick = { nav.navigate(Routes.SETTINGS) }) { Icon(Icons.Outlined.Settings, t.settings) }
            IconButton(onClick = {
                store.logout()
                nav.navigate(Routes.FEED) { popUpTo(0) }
            }) { Icon(Icons.AutoMirrored.Outlined.Logout, t.signOut) }
        },
    ) {
        PullToRefreshBox(isRefreshing = vm.refreshing, onRefresh = vm::refresh, modifier = Modifier.fillMaxSize()) {
            LazyColumn(Modifier.fillMaxSize()) {
                // ---- Header ----
                item {
                    Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Avatar(user.username, 64)
                        Spacer(Modifier.width(16.dp))
                        Column(Modifier.weight(1f)) {
                            Text(user.username, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            user.email?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                            if (user.createdAt != null) {
                                Text(t.memberSince.fmt(t.date(user.createdAt)), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        IconButton(onClick = { editing = true }) { Icon(Icons.Outlined.Edit, t.editProfile) }
                    }
                }

                // ---- Tabs ----
                item {
                    PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.background) {
                        Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("${t.myLists} (${vm.myLists.size})") })
                        Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("${t.likedLists} (${vm.liked.size})") })
                    }
                }

                val lists = if (tab == 0) vm.myLists else vm.liked
                val tabError = if (tab == 0) vm.error else vm.likedError
                when {
                    vm.loading -> item { LoadingBox(Modifier.padding(24.dp)) }
                    tabError != null -> item { ErrorBox(t.error(tabError), onRetry = { vm.load() }, modifier = Modifier) }
                    lists.isEmpty() -> item {
                        if (tab == 0) EmptyBox(t.noMyLists, action = t.newList, onAction = { nav.navigate(Routes.CREATE) })
                        else EmptyBox(t.noLiked)
                    }
                    else -> items(lists, key = { "$tab-${it.id}" }) { list ->
                        ListRow(list, onClick = { nav.navigate(Routes.list(list.id)) }, showOwner = tab == 1)
                    }
                }

                // ---- Danger zone ----
                item {
                    HorizontalDivider(Modifier.padding(top = 24.dp), color = MaterialTheme.colorScheme.outlineVariant)
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { vm.loadStats(onDone = { deleteStats = it }, onError = onError) },
                            enabled = !vm.busy,
                        ) { Text(t.deleteAccount, color = MaterialTheme.colorScheme.error) }
                    }
                }
            }
        }
    }

    if (editing) {
        var username by remember { mutableStateOf(user.username) }
        var email by remember { mutableStateOf(user.email.orEmpty()) }
        AlertDialog(
            onDismissRequest = { editing = false },
            title = { Text(t.editProfile) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = username, onValueChange = { username = it }, label = { Text(t.username) }, singleLine = true)
                    OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text(t.email) }, singleLine = true)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        vm.updateMe(store, username.trim(), email.trim().lowercase(),
                            onDone = { editing = false; toast(t.saved) }, onError = onError)
                    },
                    enabled = !vm.busy && username.isNotBlank() && email.isNotBlank(),
                ) { Text(t.save) }
            },
            dismissButton = { TextButton(onClick = { editing = false }) { Text(t.cancel) } },
        )
    }

    deleteStats?.let { s ->
        AlertDialog(
            onDismissRequest = { deleteStats = null },
            title = { Text(t.deleteAccount) },
            text = { Text(t.deleteAccountBody.fmt(s.listsCount, s.itemsCount, s.commentsCount, s.likesCount)) },
            confirmButton = {
                TextButton(
                    onClick = {
                        deleteStats = null
                        vm.deleteAccount(store, onDone = { nav.navigate(Routes.FEED) { popUpTo(0) } }, onError = onError)
                    },
                    enabled = !vm.busy,
                ) { Text(t.delete, color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = { TextButton(onClick = { deleteStats = null }) { Text(t.cancel) } },
        )
    }
}
