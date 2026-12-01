package com.sharelist.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.sharelist.app.Routes
import com.sharelist.app.data.DataEvents
import com.sharelist.app.data.ListSummary
import com.sharelist.app.data.apiCall
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.ui.components.CategoryDot
import com.sharelist.app.ui.components.EmptyBox
import com.sharelist.app.ui.components.ErrorBox
import com.sharelist.app.ui.components.ListRow
import com.sharelist.app.ui.components.LoadingBox
import com.sharelist.app.ui.components.ScreenScaffold
import com.sharelist.app.ui.theme.ListCategories
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

private const val PAGE_SIZE = 20

class FeedViewModel : ViewModel() {
    var lists by mutableStateOf<List<ListSummary>>(emptyList()); private set
    var loading by mutableStateOf(true); private set
    var refreshing by mutableStateOf(false); private set
    var loadingMore by mutableStateOf(false); private set
    var error by mutableStateOf<Throwable?>(null); private set
    var canLoadMore by mutableStateOf(false); private set

    var search by mutableStateOf(""); private set
    var category by mutableStateOf<String?>(null); private set
    var sort by mutableStateOf("newest"); private set

    private var page = 1
    private var loadJob: Job? = null

    init {
        load()
        viewModelScope.launch { DataEvents.version.drop(1).collect { load(quiet = true) } }
    }

    fun onSearch(text: String) {
        search = text
        // Wait until typing stops before asking the server (like the website)
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            delay(350)
            fetch(reset = true)
        }
    }

    fun onCategory(c: String?) { category = c; load() }
    fun onSort(s: String) { sort = s; load() }

    fun refresh() {
        refreshing = true
        load(quiet = true)
    }

    fun load(quiet: Boolean = false) {
        if (!quiet) loading = true
        loadJob?.cancel()
        loadJob = viewModelScope.launch { fetch(reset = true) }
    }

    fun loadMore() {
        if (loadingMore || !canLoadMore) return
        loadingMore = true
        viewModelScope.launch { fetch(reset = false) }
    }

    private suspend fun fetch(reset: Boolean) {
        val nextPage = if (reset) 1 else page + 1
        apiCall { feed(category, search.trim().ifEmpty { null }, sort, nextPage, PAGE_SIZE) }
            .onSuccess { r ->
                lists = if (reset) r.lists else lists + r.lists
                page = nextPage
                canLoadMore = r.lists.size == PAGE_SIZE
                error = null
            }
            .onFailure { if (reset) error = it }
        loading = false
        refreshing = false
        loadingMore = false
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedScreen(nav: NavController) {
    val t = LocalStrings.current
    val vm: FeedViewModel = viewModel()

    ScreenScaffold(
        title = t.appName,
        actions = {
            IconButton(onClick = { nav.navigate(Routes.SETTINGS) }) { Icon(Icons.Outlined.Settings, t.settings) }
        },
    ) {
        // Search pill
        TextField(
            value = vm.search,
            onValueChange = vm::onSearch,
            placeholder = { Text(t.searchPlaceholder) },
            leadingIcon = { Icon(Icons.Filled.Search, null) },
            trailingIcon = {
                if (vm.search.isNotEmpty()) {
                    IconButton(onClick = { vm.onSearch("") }) { Icon(Icons.Filled.Close, t.clearSearch) }
                }
            },
            singleLine = true,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            shape = CircleShape,
            colors = TextFieldDefaults.colors(
                focusedIndicatorColor = Color.Transparent,
                unfocusedIndicatorColor = Color.Transparent,
                unfocusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
                focusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
        )

        // Category chips
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                FilterChip(selected = vm.category == null, onClick = { vm.onCategory(null) }, label = { Text(t.catAll) })
            }
            items(ListCategories) { c ->
                FilterChip(
                    selected = vm.category == c,
                    onClick = { vm.onCategory(if (vm.category == c) null else c) },
                    label = { Text(t.category(c)) },
                    leadingIcon = { CategoryDot(c) },
                )
            }
        }

        // Newest / popular
        SingleChoiceSegmentedButtonRow(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 8.dp)
        ) {
            listOf("newest" to t.sortNewest, "popular" to t.sortPopular).forEachIndexed { i, (key, label) ->
                SegmentedButton(
                    selected = vm.sort == key,
                    onClick = { vm.onSort(key) },
                    shape = SegmentedButtonDefaults.itemShape(i, 2),
                ) { Text(label) }
            }
        }

        PullToRefreshBox(
            isRefreshing = vm.refreshing,
            onRefresh = vm::refresh,
            modifier = Modifier.fillMaxSize(),
        ) {
            when {
                vm.loading -> LoadingBox()
                vm.error != null -> ErrorBox(t.error(vm.error), onRetry = { vm.load() })
                vm.lists.isEmpty() -> LazyColumn(Modifier.fillMaxSize()) { item { EmptyBox(t.emptyFeed) } }
                else -> LazyColumn(Modifier.fillMaxSize()) {
                    items(vm.lists, key = { it.id }) { list ->
                        ListRow(list, onClick = { nav.navigate(Routes.list(list.id)) })
                    }
                    if (vm.canLoadMore) {
                        item {
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .padding(16.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (vm.loadingMore) CircularProgressIndicator()
                                else OutlinedButton(onClick = vm::loadMore) { Text(t.loadMore) }
                            }
                        }
                    }
                }
            }
        }
    }
}
