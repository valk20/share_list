package com.sharelist.app.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * A counter bumped after anything changes lists on the server (create, edit, delete,
 * fork, like, comment...). Screens still on the back stack watch it and reload,
 * so going back shows fresh data.
 */
object DataEvents {
    private val _version = MutableStateFlow(0)
    val version: StateFlow<Int> = _version.asStateFlow()

    fun changed() {
        _version.value++
    }
}
