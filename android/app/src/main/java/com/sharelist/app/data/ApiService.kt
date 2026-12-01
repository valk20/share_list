package com.sharelist.app.data

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Every backend endpoint the app uses (docs/06_API_ROUTES.md).
 * Paths are relative to BuildConfig.API_BASE_URL (".../api/v1/").
 * The "Authorization: Bearer <token>" header is added by ApiClient when logged in.
 */
interface ApiService {

    // ---- Auth & users ----
    @POST("auth/login")
    suspend fun login(@Body body: LoginBody): AuthResponse

    @POST("auth/register")
    suspend fun register(@Body body: RegisterBody): AuthResponse

    @GET("users/me")
    suspend fun me(): UserResponse

    @PUT("users/me")
    suspend fun updateMe(@Body body: UpdateMeBody): UserResponse

    @GET("users/me/stats")
    suspend fun myStats(): UserStats

    @DELETE("users/me")
    suspend fun deleteMe(): MessageResponse

    @GET("users/me/likes")
    suspend fun myLikedLists(): ListsResponse

    @GET("users/{id}")
    suspend fun user(@Path("id") id: Int): UserResponse

    @GET("users/{id}/lists")
    suspend fun userLists(@Path("id") id: Int): ListsResponse

    // ---- Lists ----
    @GET("lists")
    suspend fun feed(
        @Query("category") category: String? = null,
        @Query("search") search: String? = null,
        @Query("sort") sort: String? = null,
        @Query("page") page: Int? = null,
        @Query("limit") limit: Int? = null,
    ): ListsResponse

    @GET("lists/mylists")
    suspend fun myLists(): ListsResponse

    @GET("lists/{id}")
    suspend fun list(@Path("id") id: Int): ListDetail

    @POST("lists")
    suspend fun createList(@Body body: CreateListBody): CreateListResponse

    @PUT("lists/{id}")
    suspend fun updateList(@Path("id") id: Int, @Body body: UpdateListBody): MessageResponse

    @DELETE("lists/{id}")
    suspend fun deleteList(@Path("id") id: Int): MessageResponse

    @POST("lists/{id}/fork")
    suspend fun forkList(@Path("id") id: Int): ForkResponse

    // ---- Items ----
    @POST("lists/{listId}/items")
    suspend fun addItem(@Path("listId") listId: Int, @Body body: ItemTitleBody): CreatedItem

    @PATCH("items/{id}/toggle")
    suspend fun setItemCompleted(@Path("id") id: Int, @Body body: ToggleItemBody): MessageResponse

    @PUT("items/{id}")
    suspend fun renameItem(@Path("id") id: Int, @Body body: ItemTitleBody): MessageResponse

    @DELETE("items/{id}")
    suspend fun deleteItem(@Path("id") id: Int): MessageResponse

    // ---- Likes & comments (these two return a bare JSON array) ----
    @GET("lists/{listId}/likes")
    suspend fun likes(@Path("listId") listId: Int): List<Like>

    @POST("lists/{listId}/likes/toggle")
    suspend fun toggleLike(@Path("listId") listId: Int): ToggleLikeResponse

    @GET("lists/{listId}/comments")
    suspend fun comments(@Path("listId") listId: Int): List<Comment>

    @POST("lists/{listId}/comments")
    suspend fun addComment(@Path("listId") listId: Int, @Body body: CommentBody): Comment

    @DELETE("comments/{id}")
    suspend fun deleteComment(@Path("id") id: Int): MessageResponse
}
