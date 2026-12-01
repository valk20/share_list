package com.sharelist.app.data

import android.util.Log
import com.sharelist.app.BuildConfig
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.HttpException
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.cancellation.CancellationException

/** Why a request failed. The UI turns this into a translated message (see i18n/Strings.kt). */
sealed class ApiError(message: String) : Exception(message) {
    /** The server could not be reached (backend down, wrong URL in gradle.properties). */
    class Network : ApiError("Cannot reach the server")

    /** Express answered an unknown route with an HTML 404: the endpoint is not built yet. */
    class NotAvailable : ApiError("Not available on the server yet")

    /** The backend answered with an error status and (usually) { "message": "..." }. */
    class Server(val status: Int, val serverMessage: String?) : ApiError(serverMessage ?: "HTTP $status")

    class Unknown(cause: Throwable) : ApiError(cause.message ?: cause.javaClass.simpleName)
}

object ApiClient {
    /** Current JWT, kept in sync with SessionStore. Null = logged out. */
    @Volatile
    var token: String? = null

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true          // accept numbers sent as strings (e.g. COUNT() results)
        coerceInputValues = true  // null for a non-null field with a default -> use the default
        explicitNulls = false     // don't send "field": null in request bodies
    }

    private val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .addInterceptor { chain ->
            val request = chain.request().newBuilder()
                .header("Accept", "application/json")
                .apply { token?.let { header("Authorization", "Bearer $it") } }
                .build()
            chain.proceed(request)
        }
        .apply {
            if (BuildConfig.DEBUG) {
                // Logs method, URL and status to Logcat (tag "okhttp.OkHttpClient"); never bodies,
                // because login/register bodies contain the password.
                addInterceptor(HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BASIC })
            }
        }
        .build()

    val api: ApiService = Retrofit.Builder()
        .baseUrl(BuildConfig.API_BASE_URL)
        .client(http)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()
        .create(ApiService::class.java)
}

/**
 * Run an API call and turn every failure into an [ApiError], so screens only
 * handle Result.success / Result.failure.
 */
suspend fun <T> apiCall(block: suspend ApiService.() -> T): Result<T> = try {
    Result.success(ApiClient.api.block())
} catch (e: CancellationException) {
    throw e
} catch (e: HttpException) {
    val body = e.response()?.errorBody()?.string().orEmpty()
    val message = runCatching {
        ApiClient.json.parseToJsonElement(body).jsonObject["message"]?.jsonPrimitive?.content
    }.getOrNull()
    Log.w("ShareListApi", "HTTP ${e.code()}: ${message ?: "(no JSON message)"}")
    if (e.code() == 404 && message == null) Result.failure(ApiError.NotAvailable())
    else Result.failure(ApiError.Server(e.code(), message))
} catch (e: IOException) {
    Log.w("ShareListApi", "Network error: ${e.message}")
    Result.failure(ApiError.Network())
} catch (e: Exception) {
    Log.e("ShareListApi", "Unexpected error", e)
    Result.failure(ApiError.Unknown(e))
}
