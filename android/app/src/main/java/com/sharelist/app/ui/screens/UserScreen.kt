package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.sharelist.app.Routes
import com.sharelist.app.data.DataEvents
import com.sharelist.app.data.ListSummary
import com.sharelist.app.data.User
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.fmt
import com.sharelist.app.ui.components.Avatar
import com.sharelist.app.ui.components.EmptyBox
import com.sharelist.app.ui.components.ErrorBox
import com.sharelist.app.ui.components.ListRow
import com.sharelist.app.ui.components.LoadingBox
import com.sharelist.app.ui.components.ScreenScaffold
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

/** Someone's public profile: GET /users/:id and GET /users/:id/lists */
class UserViewModel(private val userId: Int) : ViewModel() {
    var user by mutableStateOf<User?>(null); private set
    var lists by mutableStateOf<List<ListSummary>>(emptyList()); private set
    var listsError by mutableStateOf<Throwable?>(null); private set
    var loading by mutableStateOf(true); private set
    var error by mutableStateOf<Throwable?>(null); private set

    init {
        load()
        viewModelScope.launch { DataEvents.version.drop(1).collect { load() } }
    }

    fun load() {
        viewModelScope.launch {
            val u = async { apiCall { user(userId) } }
            val l = async { apiCall { userLists(userId) } }
            u.await().onSuccess { user = it.user; error = null }.onFailure { error = it }
            l.await().onSuccess { lists = it.lists; listsError = null }.onFailure { listsError = it }
            loading = false
        }
    }
}

@Composable
fun UserScreen(userId: Int, nav: NavController) {
    val t = LocalStrings.current
    val vm: UserViewModel = viewModel { UserViewModel(userId) }
    val user = vm.user

    ScreenScaffold(title = user?.username ?: "", onBack = { nav.popBackStack() }) {
        when {
            vm.loading -> LoadingBox()
            user == null -> ErrorBox(t.error(vm.error), onRetry = vm::load)
            else -> LazyColumn(Modifier.fillMaxSize()) {
                item {
                    Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Avatar(user.username, 64)
                        Spacer(Modifier.width(16.dp))
                        Column {
                            Text(user.username, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            if (user.createdAt != null) {
                                Text(t.memberSince.fmt(t.date(user.createdAt)), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                    Text(
                        "${t.publicLists} (${vm.lists.size})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
                when {
                    vm.listsError != null -> item { ErrorBox(t.error(vm.listsError), onRetry = vm::load, modifier = Modifier) }
                    vm.lists.isEmpty() -> item { EmptyBox(t.noUserLists) }
                    else -> items(vm.lists, key = { it.id }) { list ->
                        ListRow(list, onClick = { nav.navigate(Routes.list(list.id)) }, showOwner = false)
                    }
                }
            }
        }
    }
}
