package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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
import com.sharelist.app.data.CreateListBody
import com.sharelist.app.data.DataEvents
import com.sharelist.app.data.UpdateListBody
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.fmt
import com.sharelist.app.ui.components.CategoryDot
import com.sharelist.app.ui.components.ErrorBox
import com.sharelist.app.ui.components.LoadingBox
import com.sharelist.app.ui.components.LocalToast
import com.sharelist.app.ui.components.ScreenScaffold
import com.sharelist.app.ui.theme.ListCategories
import kotlinx.coroutines.launch

private const val MAX_DESCRIPTION = 500

/** listId == null: create a new list. Otherwise edit that list's title, description, category and visibility. */
class EditListViewModel(private val listId: Int?) : ViewModel() {
    var title by mutableStateOf("")
    var description by mutableStateOf("")
    var category by mutableStateOf(ListCategories.first())
    var isPublic by mutableStateOf(true)
    val items = mutableStateListOf("")

    var loading by mutableStateOf(listId != null); private set
    var loadError by mutableStateOf<Throwable?>(null); private set
    var saving by mutableStateOf(false); private set

    init { if (listId != null) load() }

    fun load() {
        val id = listId ?: return
        loading = true
        viewModelScope.launch {
            apiCall { list(id) }
                .onSuccess {
                    title = it.title
                    description = it.description.orEmpty()
                    category = it.category ?: ListCategories.first()
                    isPublic = it.isPublic
                    loadError = null
                }
                .onFailure { loadError = it }
            loading = false
        }
    }

    /** Calls onDone with the list id to open. */
    fun save(onDone: (Int) -> Unit, onError: (Throwable) -> Unit) {
        saving = true
        viewModelScope.launch {
            val result = if (listId == null) {
                apiCall {
                    createList(
                        CreateListBody(
                            title = title.trim(),
                            description = description.trim().ifEmpty { null },
                            category = category,
                            isPublic = isPublic,
                            items = items.map { it.trim() }.filter { it.isNotEmpty() },
                        )
                    )
                }.map { it.list.id }
            } else {
                // Send "" to clear the description
                apiCall { updateList(listId, UpdateListBody(title.trim(), description.trim(), category, isPublic)) }.map { listId }
            }
            saving = false
            result.onSuccess { DataEvents.changed(); onDone(it) }.onFailure(onError)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EditListScreen(nav: NavController, listId: Int?) {
    val t = LocalStrings.current
    val toast = LocalToast.current
    val vm: EditListViewModel = viewModel { EditListViewModel(listId) }
    val creating = listId == null
    var showErrors by remember { mutableStateOf(false) }

    ScreenScaffold(
        title = if (creating) t.createTitle else t.editTitle,
        onBack = if (creating) null else ({ nav.popBackStack() }),
    ) {
        when {
            vm.loading -> LoadingBox()
            vm.loadError != null -> ErrorBox(t.error(vm.loadError), onRetry = vm::load)
            else -> Column(
                Modifier
                    .verticalScroll(rememberScrollState())
                    .imePadding()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                val titleError = showErrors && vm.title.isBlank()
                val descError = vm.description.length > MAX_DESCRIPTION

                OutlinedTextField(
                    value = vm.title,
                    onValueChange = { vm.title = it },
                    label = { Text(t.fieldTitle) },
                    isError = titleError,
                    supportingText = if (titleError) ({ Text(t.titleRequired) }) else null,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )

                OutlinedTextField(
                    value = vm.description,
                    onValueChange = { vm.description = it },
                    label = { Text(t.fieldDescription) },
                    isError = descError,
                    supportingText = {
                        Text(if (descError) t.descTooLong else "${vm.description.length}/$MAX_DESCRIPTION")
                    },
                    minLines = 2,
                    maxLines = 5,
                    modifier = Modifier.fillMaxWidth(),
                )

                // Category dropdown
                var open by remember { mutableStateOf(false) }
                ExposedDropdownMenuBox(expanded = open, onExpandedChange = { open = it }) {
                    OutlinedTextField(
                        value = t.category(vm.category),
                        onValueChange = {},
                        readOnly = true,
                        label = { Text(t.fieldCategory) },
                        leadingIcon = { CategoryDot(vm.category, 10) },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) },
                        modifier = Modifier
                            .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                            .fillMaxWidth(),
                    )
                    ExposedDropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                        ListCategories.forEach { c ->
                            DropdownMenuItem(
                                text = { Text(t.category(c)) },
                                leadingIcon = { CategoryDot(c, 10) },
                                onClick = { vm.category = c; open = false },
                            )
                        }
                    }
                }

                // Public switch
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(t.fieldPublic, fontWeight = FontWeight.SemiBold)
                        Text(t.publicHint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Spacer(Modifier.width(12.dp))
                    Switch(checked = vm.isPublic, onCheckedChange = { vm.isPublic = it })
                }

                // Items: only when creating (on an existing list, items are edited on the list page)
                if (creating) {
                    Text(t.fieldItems, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    vm.items.forEachIndexed { i, value ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = value,
                                onValueChange = { vm.items[i] = it },
                                placeholder = { Text(t.itemHint.fmt(i + 1)) },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            if (vm.items.size > 1) {
                                IconButton(onClick = { vm.items.removeAt(i) }) { Icon(Icons.Outlined.Close, t.delete) }
                            }
                        }
                    }
                    TextButton(onClick = { vm.items.add("") }) {
                        Icon(Icons.Filled.Add, null)
                        Spacer(Modifier.width(6.dp))
                        Text(t.add)
                    }
                }

                Spacer(Modifier.height(4.dp))
                Button(
                    onClick = {
                        showErrors = true
                        if (vm.title.isBlank() || descError) return@Button
                        vm.save(
                            onDone = { id ->
                                toast(if (creating) t.listCreated else t.saved)
                                if (creating) {
                                    // Replace the "create" screen with the new list
                                    nav.navigate(Routes.list(id)) { popUpTo(Routes.CREATE) { inclusive = true } }
                                } else {
                                    nav.popBackStack()
                                }
                            },
                            onError = { toast(t.error(it)) },
                        )
                    },
                    enabled = !vm.saving,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    if (vm.saving) CircularProgressIndicator(Modifier.height(20.dp), strokeWidth = 2.dp)
                    else Text(if (creating) t.createButton else t.saveButton)
                }
            }
        }
    }
}
