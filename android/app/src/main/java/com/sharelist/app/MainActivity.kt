package com.sharelist.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.sharelist.app.data.SessionStore
import com.sharelist.app.data.ThemeMode
import com.sharelist.app.i18n.LocalStrings
import com.sharelist.app.i18n.stringsFor
import com.sharelist.app.ui.components.LocalToast
import com.sharelist.app.ui.screens.AuthScreen
import com.sharelist.app.ui.screens.EditListScreen
import com.sharelist.app.ui.screens.FeedScreen
import com.sharelist.app.ui.screens.ListDetailScreen
import com.sharelist.app.ui.screens.ProfileScreen
import com.sharelist.app.ui.screens.SettingsScreen
import com.sharelist.app.ui.screens.UserScreen
import com.sharelist.app.ui.theme.ShareListTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val store = (application as ShareListApp).sessionStore
        setContent { AppRoot(store) }
    }
}

/** Route names. Arguments are path segments, e.g. "list/12". */
object Routes {
    const val FEED = "feed"
    const val CREATE = "create"
    const val AUTH = "auth"
    const val PROFILE = "profile"
    const val SETTINGS = "settings"
    fun list(id: Int) = "list/$id"
    fun edit(id: Int) = "edit/$id"
    fun user(id: Int) = "user/$id"
}

@Composable
fun AppRoot(store: SessionStore) {
    val loaded by store.loaded.collectAsStateWithLifecycle()
    val lang by store.language.collectAsStateWithLifecycle()
    val themeMode by store.theme.collectAsStateWithLifecycle()
    val session by store.session.collectAsStateWithLifecycle()

    val dark = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }
    val strings = stringsFor(lang)

    ShareListTheme(dark = dark) {
        CompositionLocalProvider(
            LocalStrings provides strings,
            // Hebrew flips the whole layout, like dir="rtl" on the website
            LocalLayoutDirection provides if (strings.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr,
        ) {
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                if (!loaded) return@Surface

                val nav = rememberNavController()
                val snackbar = remember { SnackbarHostState() }
                val scope = rememberCoroutineScope()
                val toast: (String) -> Unit = { msg ->
                    scope.launch {
                        snackbar.currentSnackbarData?.dismiss()
                        snackbar.showSnackbar(msg)
                    }
                }

                CompositionLocalProvider(LocalToast provides toast) {
                    Scaffold(
                        contentWindowInsets = WindowInsets(0, 0, 0, 0),
                        snackbarHost = { SnackbarHost(snackbar) },
                        bottomBar = { BottomBar(nav, loggedIn = session != null) },
                    ) { padding ->
                        NavHost(
                            navController = nav,
                            startDestination = Routes.FEED,
                            modifier = Modifier
                                .padding(padding)
                                .consumeWindowInsets(padding),
                        ) {
                            composable(Routes.FEED) { FeedScreen(nav) }
                            composable(Routes.CREATE) {
                                // Logged out: sign in right here, then the editor appears in its place
                                if (session == null) AuthScreen(store, nav, onSignedIn = {}) else EditListScreen(nav, listId = null)
                            }
                            composable(Routes.AUTH) { AuthScreen(store, nav) }
                            composable(Routes.PROFILE) { ProfileScreen(store, nav) }
                            composable(Routes.SETTINGS) { SettingsScreen(store, nav) }
                            composable("list/{id}", arguments = listOf(navArgument("id") { type = NavType.IntType })) {
                                ListDetailScreen(it.arguments!!.getInt("id"), store, nav)
                            }
                            composable("edit/{id}", arguments = listOf(navArgument("id") { type = NavType.IntType })) {
                                EditListScreen(nav, listId = it.arguments!!.getInt("id"))
                            }
                            composable("user/{id}", arguments = listOf(navArgument("id") { type = NavType.IntType })) {
                                UserScreen(it.arguments!!.getInt("id"), nav)
                            }
                        }
                    }
                }
            }
        }
    }
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)

@Composable
private fun BottomBar(nav: NavHostController, loggedIn: Boolean) {
    val t = LocalStrings.current
    val entry by nav.currentBackStackEntryAsState()
    val current = entry?.destination?.route
    val tabs = listOf(
        Tab(Routes.FEED, t.feed, Icons.Filled.Explore),
        Tab(Routes.CREATE, t.newList, Icons.Filled.AddCircle),
        if (loggedIn) Tab(Routes.PROFILE, t.profile, Icons.Filled.Person)
        else Tab(Routes.AUTH, t.signIn, Icons.AutoMirrored.Filled.Login),
    )
    // Only on the top-level screens, like an app's main tabs
    if (current != null && tabs.none { it.route == current } && current != Routes.SETTINGS) return

    NavigationBar {
        tabs.forEach { tab ->
            NavigationBarItem(
                selected = current == tab.route,
                onClick = {
                    nav.navigate(tab.route) {
                        popUpTo(nav.graph.findStartDestination().id) { saveState = true }
                        launchSingleTop = true
                        restoreState = true
                    }
                },
                icon = { Icon(tab.icon, null) },
                label = { Text(tab.label) },
            )
        }
    }
}
