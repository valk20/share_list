package com.sharelist.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.automirrored.outlined.CallSplit
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.MoreVert
import androidx.compose.material.icons.outlined.Public
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.sharelist.app.Routes
import com.sharelist.app.data.Comment
import com.sharelist.app.data.CommentBody
import com.sharelist.app.data.DataEvents
import com.sharelist.app.data.ItemTitleBody
import com.sharelist.app.data.Like
import com.sharelist.app.data.ListDetail
import com.sharelist.app.data.ListItem
import com.sharelist.app.data.SessionStore
import com.sharelist.app.data.ToggleItemBody
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.fmt
import com.sharelist.app.ui.components.Avatar
import com.sharelist.app.ui.components.ErrorBox
import com.sharelist.app.ui.components.LoadingBox
import com.sharelist.app.ui.components.LocalToast
import com.sharelist.app.ui.components.Pill
import com.sharelist.app.ui.components.ScreenScaffold
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

class ListDetailViewModel(private val listId: Int) : ViewModel() {
    var detail by mutableStateOf<ListDetail?>(null); private set
    var likes by mutableStateOf<List<Like>>(emptyList()); private set
    var comments by mutableStateOf<List<Comment>>(emptyList()); private set
    var loading by mutableStateOf(true); private set
    var error by mutableStateOf<Throwable?>(null); private set
    var busy by mutableStateOf(false); private set

    init {
        load()
        viewModelScope.launch { DataEvents.version.drop(1).collect { load(quiet = true) } }
    }

    fun load(quiet: Boolean = false) {
        if (!quiet) loading = true
        viewModelScope.launch {
            val list = async { apiCall { list(listId) } }
            val likesReq = async { apiCall { likes(listId) } }
            val commentsReq = async { apiCall { comments(listId) } }
            list.await()
                .onSuccess { detail = it; error = null }
                .onFailure { if (detail == null) error = it }
            // Likes and comments are extras: if they fail, still show the list
            likesReq.await().onSuccess { likes = it }
            commentsReq.await().onSuccess { comments = it }
            loading = false
        }
    }

    /** Tick / untick right away, undo if the server says no. */
    fun toggleItem(item: ListItem, onError: (Throwable) -> Unit) {
        val newValue = !item.isCompleted
        updateItems { items -> items.map { if (it.id == item.id) it.copy(isCompleted = newValue) else it } }
        viewModelScope.launch {
            apiCall { setItemCompleted(item.id, ToggleItemBody(newValue)) }
                .onSuccess { DataEvents.changed() }
                .onFailure { e ->
                    updateItems { items -> items.map { if (it.id == item.id) it.copy(isCompleted = item.isCompleted) else it } }
                    onError(e)
                }
        }
    }

    fun addItem(title: String, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { addItem(listId, ItemTitleBody(title)) }.map { created ->
            updateItems { it + ListItem(created.id, created.title, created.isCompleted) }
        }
    }

    fun renameItem(item: ListItem, title: String, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { renameItem(item.id, ItemTitleBody(title)) }.map {
            updateItems { items -> items.map { if (it.id == item.id) it.copy(title = title) else it } }
        }
    }

    fun deleteItem(item: ListItem, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { deleteItem(item.id) }.map { updateItems { items -> items.filter { it.id != item.id } } }
    }

    fun toggleLike(onError: (Throwable) -> Unit) = act(onError) {
        apiCall { toggleLike(listId) }.map {
            likes = apiCall { likes(listId) }.getOrDefault(likes)
        }
    }

    fun fork(onDone: (Int) -> Unit, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { forkList(listId) }.map { onDone(it.newListId) }
    }

    fun deleteList(onDone: () -> Unit, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { deleteList(listId) }.map { onDone() }
    }

    fun addComment(text: String, onDone: () -> Unit, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { addComment(listId, CommentBody(text)) }.map { c ->
            comments = comments + c
            onDone()
        }
    }

    fun deleteComment(comment: Comment, onError: (Throwable) -> Unit) = act(onError) {
        apiCall { deleteComment(comment.id) }.map { comments = comments.filter { it.id != comment.id } }
    }

    private fun updateItems(change: (List<ListItem>) -> List<ListItem>) {
        detail = detail?.let { it.copy(items = change(it.items)) }
    }

    /** Run one action at a time; tell other screens that data changed. */
    private fun act(onError: (Throwable) -> Unit, block: suspend () -> Result<Unit>) {
        if (busy) return
        busy = true
        viewModelScope.launch {
            block().onSuccess { DataEvents.changed() }.onFailure(onError)
            busy = false
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ListDetailScreen(listId: Int, store: SessionStore, nav: NavController) {
    val t = LocalStrings.current
    val toast = LocalToast.current
    val vm: ListDetailViewModel = viewModel { ListDetailViewModel(listId) }
    val session by store.session.collectAsStateWithLifecycle()
    val me = session?.user
    val list = vm.detail
    val isOwner = list != null && me?.id == list.ownerId
    val onError: (Throwable) -> Unit = { toast(t.error(it)) }

    var confirmDelete by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<ListItem?>(null) }

    ScreenScaffold(
        title = list?.title ?: "",
        onBack = { nav.popBackStack() },
        actions = {
            if (isOwner) {
                IconButton(onClick = { nav.navigate(Routes.edit(listId)) }) { Icon(Icons.Outlined.Edit, t.edit) }
                IconButton(onClick = { confirmDelete = true }) { Icon(Icons.Outlined.Delete, t.delete) }
            }
        },
    ) {
        when {
            vm.loading && list == null -> LoadingBox()
            list == null -> ErrorBox(t.error(vm.error), onRetry = { vm.load() })
            else -> {
                val done = list.items.count { it.isCompleted }
                val liked = me != null && vm.likes.any { it.id == me.id }
                var newItem by remember { mutableStateOf("") }
                var newComment by remember { mutableStateOf("") }

                LazyColumn(
                    Modifier
                        .fillMaxSize()
                        .imePadding()
                ) {
                    // ---- Header ----
                    item {
                        Column(Modifier.padding(horizontal = 16.dp)) {
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Pill(t.category(list.category), category = list.category ?: "")
                                Pill(
                                    if (list.isPublic) t.publicLabel else t.privateLabel,
                                    icon = if (list.isPublic) Icons.Outlined.Public else Icons.Outlined.Lock,
                                )
                                if (list.forkedFromId != null) Pill(t.forkedFrom, icon = Icons.AutoMirrored.Outlined.CallSplit)
                            }
                            Spacer(Modifier.height(12.dp))
                            Row(
                                Modifier.clickable { nav.navigate(Routes.user(list.ownerId)) },
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Avatar(list.ownerUsername ?: "?", 28)
                                Spacer(Modifier.width(8.dp))
                                Text(list.ownerUsername ?: "", fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.width(8.dp))
                                Text(t.date(list.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            if (!list.description.isNullOrBlank()) {
                                Spacer(Modifier.height(12.dp))
                                Text(list.description, style = MaterialTheme.typography.bodyLarge)
                            }

                            // Progress
                            if (list.items.isNotEmpty()) {
                                Spacer(Modifier.height(16.dp))
                                LinearProgressIndicator(
                                    progress = { done.toFloat() / list.items.size },
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(t.progress.fmt(done, list.items.size), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }

                            // Like / fork
                            Spacer(Modifier.height(16.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                FilledTonalButton(
                                    onClick = { if (me == null) nav.navigate(Routes.AUTH) else vm.toggleLike(onError) },
                                    enabled = !vm.busy,
                                ) {
                                    Icon(
                                        if (liked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                        null,
                                        Modifier.size(18.dp),
                                        tint = if (liked) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSecondaryContainer,
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text("${t.like} · ${vm.likes.size}")
                                }
                                if (!isOwner && list.isPublic) {
                                    OutlinedButton(
                                        onClick = {
                                            if (me == null) nav.navigate(Routes.AUTH)
                                            else vm.fork(onDone = { newId -> toast(t.forked); nav.navigate(Routes.list(newId)) }, onError = onError)
                                        },
                                        enabled = !vm.busy,
                                    ) {
                                        Icon(Icons.AutoMirrored.Outlined.CallSplit, null, Modifier.size(18.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text(t.fork)
                                    }
                                }
                            }
                            if (vm.likes.isNotEmpty()) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    t.likedBy.fmt(vm.likes.take(5).joinToString(", ") { it.username } + if (vm.likes.size > 5) "…" else ""),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (me == null) {
                                Spacer(Modifier.height(8.dp))
                                Text(t.signInToInteract, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Spacer(Modifier.height(12.dp))
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }

                    // ---- Add item (owner) ----
                    if (isOwner) {
                        item {
                            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = newItem,
                                    onValueChange = { newItem = it },
                                    placeholder = { Text(t.addItemPlaceholder) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                                    keyboardActions = KeyboardActions(onDone = {
                                        if (newItem.isNotBlank()) vm.addItem(newItem.trim(), onError).also { newItem = "" }
                                    }),
                                    modifier = Modifier.weight(1f),
                                )
                                Spacer(Modifier.width(8.dp))
                                Button(
                                    onClick = { vm.addItem(newItem.trim(), onError); newItem = "" },
                                    enabled = newItem.isNotBlank() && !vm.busy,
                                ) { Text(t.add) }
                            }
                        }
                    }

                    // ---- Items ----
                    if (list.items.isEmpty()) {
                        item {
                            Text(t.noItems, Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    items(list.items, key = { "item-${it.id}" }) { item ->
                        ItemRow(
                            item = item,
                            canEdit = isOwner,
                            onToggle = { vm.toggleItem(item, onError) },
                            onRename = { renaming = item },
                            onDelete = { vm.deleteItem(item, onError) },
                        )
                    }

                    // ---- Comments ----
                    item {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        Text(
                            "${t.comments} (${vm.comments.size})",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(16.dp),
                        )
                        if (me != null) {
                            Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = newComment,
                                    onValueChange = { if (it.length <= 1000) newComment = it },
                                    placeholder = { Text(t.writeComment) },
                                    maxLines = 4,
                                    modifier = Modifier.weight(1f),
                                )
                                IconButton(
                                    onClick = { vm.addComment(newComment.trim(), onDone = { newComment = "" }, onError = onError) },
                                    enabled = newComment.isNotBlank() && !vm.busy,
                                ) { Icon(Icons.AutoMirrored.Filled.Send, t.post) }
                            }
                            Spacer(Modifier.height(8.dp))
                        }
                        if (vm.comments.isEmpty()) {
                            Text(t.noComments, Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    items(vm.comments, key = { "comment-${it.id}" }) { c ->
                        CommentRow(
                            comment = c,
                            canDelete = me != null && (me.id == c.userId || isOwner),
                            onUser = { nav.navigate(Routes.user(c.userId)) },
                            onDelete = { vm.deleteComment(c, onError) },
                        )
                    }
                    item { Spacer(Modifier.height(24.dp)) }
                }
            }
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text(t.deleteListTitle) },
            text = { Text(t.deleteListBody) },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    vm.deleteList(onDone = { toast(t.listDeleted); nav.popBackStack() }, onError = onError)
                }) { Text(t.delete, color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text(t.cancel) } },
        )
    }

    renaming?.let { item ->
        var text by remember(item.id) { mutableStateOf(item.title) }
        AlertDialog(
            onDismissRequest = { renaming = null },
            title = { Text(t.rename) },
            text = { OutlinedTextField(value = text, onValueChange = { text = it }, singleLine = true) },
            confirmButton = {
                TextButton(
                    onClick = { vm.renameItem(item, text.trim(), onError); renaming = null },
                    enabled = text.isNotBlank(),
                ) { Text(t.save) }
            },
            dismissButton = { TextButton(onClick = { renaming = null }) { Text(t.cancel) } },
        )
    }
}

@Composable
private fun ItemRow(item: ListItem, canEdit: Boolean, onToggle: () -> Unit, onRename: () -> Unit, onDelete: () -> Unit) {
    val t = LocalStrings.current
    var menu by remember { mutableStateOf(false) }
    Row(
        Modifier
            .fillMaxWidth()
            .clickable(enabled = canEdit, onClick = onToggle)
            .padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(checked = item.isCompleted, onCheckedChange = { onToggle() }, enabled = canEdit)
        Text(
            item.title,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyLarge,
            textDecoration = if (item.isCompleted) TextDecoration.LineThrough else null,
            color = if (item.isCompleted) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
        )
        if (canEdit) {
            IconButton(onClick = { menu = true }) {
                Icon(Icons.Outlined.MoreVert, null)
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(text = { Text(t.rename) }, onClick = { menu = false; onRename() }, leadingIcon = { Icon(Icons.Outlined.Edit, null) })
                    DropdownMenuItem(text = { Text(t.delete) }, onClick = { menu = false; onDelete() }, leadingIcon = { Icon(Icons.Outlined.Delete, null) })
                }
            }
        }
    }
}

@Composable
private fun CommentRow(comment: Comment, canDelete: Boolean, onUser: () -> Unit, onDelete: () -> Unit) {
    val t = LocalStrings.current
    Row(Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
        Column(Modifier.clickable(onClick = onUser)) { Avatar(comment.username, 32) }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(comment.username, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable(onClick = onUser))
                Spacer(Modifier.width(8.dp))
                Text(t.date(comment.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(comment.content, style = MaterialTheme.typography.bodyMedium)
        }
        if (canDelete) {
            IconButton(onClick = onDelete) { Icon(Icons.Outlined.Delete, t.delete, tint = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
}
