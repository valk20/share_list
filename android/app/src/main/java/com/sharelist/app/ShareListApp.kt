package com.sharelist.app

import android.app.Application
import com.sharelist.app.data.SessionStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.Dispatchers

/** Application class: owns the one SessionStore the whole app shares. */
class ShareListApp : Application() {
    lateinit var sessionStore: SessionStore
        private set

    override fun onCreate() {
        super.onCreate()
        sessionStore = SessionStore(this, CoroutineScope(SupervisorJob() + Dispatchers.Main))
    }
}
