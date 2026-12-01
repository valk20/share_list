package com.sharelist.app.data

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.intOrNull

/*
 * These classes mirror what the backend sends (snake_case MySQL columns),
 * like the files in frontend/src/services. Unknown fields are ignored (see ApiClient.json).
 */

/** MySQL BOOLEAN comes back as 0 / 1, newer code sends true / false: accept both. */
object FlexibleBoolean : KSerializer<Boolean> {
    override val descriptor = PrimitiveSerialDescriptor("FlexibleBoolean", PrimitiveKind.BOOLEAN)
    override fun serialize(encoder: Encoder, value: Boolean) = encoder.encodeBoolean(value)
    override fun deserialize(decoder: Decoder): Boolean {
        val element = (decoder as? JsonDecoder)?.decodeJsonElement() ?: return decoder.decodeBoolean()
        val p = element as? JsonPrimitive ?: return false
        return p.booleanOrNull ?: p.intOrNull?.let { it != 0 } ?: (p.content == "1" || p.content == "true")
    }
}

// ---- Users / auth -----------------------------------------------------------

@Serializable
data class User(
    val id: Int,
    val username: String,
    val email: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
)

@Serializable
data class AuthResponse(val message: String? = null, val user: User, val token: String)

/** GET /users/me and PUT /users/me (the PUT also returns a fresh token). */
@Serializable
data class UserResponse(val user: User, val token: String? = null)

/** The backend field is called "passwordHash" but expects the plain password (see docs/00_HANDOFF.md). */
@Serializable
data class LoginBody(
    val email: String? = null,
    val username: String? = null,
    val passwordHash: String,
)

@Serializable
data class RegisterBody(val username: String, val email: String, val passwordHash: String)

@Serializable
data class UpdateMeBody(val username: String? = null, val email: String? = null)

@Serializable
data class UserStats(
    @SerialName("lists_count") val listsCount: Int = 0,
    @SerialName("items_count") val itemsCount: Int = 0,
    @SerialName("comments_count") val commentsCount: Int = 0,
    @SerialName("likes_count") val likesCount: Int = 0,
)

// ---- Lists ------------------------------------------------------------------

/** A row in the feed, a user's lists, my lists or my liked lists (missing fields default). */
@Serializable
data class ListSummary(
    val id: Int,
    val title: String,
    val category: String? = null,
    @SerialName("is_public") @Serializable(with = FlexibleBoolean::class) val isPublic: Boolean = true,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("forked_from_id") val forkedFromId: Int? = null,
    @SerialName("owner_id") val ownerId: Int? = null,
    @SerialName("owner_username") val ownerUsername: String? = null,
    @SerialName("likes_count") val likesCount: Int = 0,
    @SerialName("comments_count") val commentsCount: Int = 0,
    @SerialName("items_count") val itemsCount: Int = 0,
    @SerialName("completed_count") val completedCount: Int? = null,
    val description: String? = null,
)

@Serializable
data class ListsResponse(val lists: List<ListSummary> = emptyList())

@Serializable
data class ListItem(
    val id: Int,
    val title: String,
    @SerialName("is_completed") @Serializable(with = FlexibleBoolean::class) val isCompleted: Boolean = false,
    @SerialName("created_at") val createdAt: String? = null,
)

@Serializable
data class ListDetail(
    val id: Int,
    @SerialName("owner_id") val ownerId: Int,
    @SerialName("owner_username") val ownerUsername: String? = null,
    val title: String,
    val category: String? = null,
    @SerialName("is_public") @Serializable(with = FlexibleBoolean::class) val isPublic: Boolean = true,
    @SerialName("forked_from_id") val forkedFromId: Int? = null,
    @SerialName("created_at") val createdAt: String? = null,
    val description: String? = null,
    val items: List<ListItem> = emptyList(),
)

@Serializable
data class CreateListBody(
    val title: String,
    val description: String? = null,
    val category: String,
    @SerialName("is_public") val isPublic: Boolean,
    val items: List<String>,
)

@Serializable
data class CreatedList(val id: Int)

@Serializable
data class CreateListResponse(val message: String? = null, val list: CreatedList)

/** Only the fields that are set get sent (Json.explicitNulls = false). */
@Serializable
data class UpdateListBody(
    val title: String? = null,
    val description: String? = null,
    val category: String? = null,
    @SerialName("is_public") val isPublic: Boolean? = null,
)

@Serializable
data class ForkResponse(val message: String? = null, val newListId: Int)

// ---- Items ------------------------------------------------------------------

@Serializable
data class ItemTitleBody(val title: String)

@Serializable
data class ToggleItemBody(@SerialName("is_completed") val isCompleted: Boolean)

@Serializable
data class CreatedItem(
    val id: Int,
    val title: String,
    @SerialName("is_completed") @Serializable(with = FlexibleBoolean::class) val isCompleted: Boolean = false,
)

// ---- Likes & comments -------------------------------------------------------

/** Someone who liked a list. "id" is the USER id. */
@Serializable
data class Like(val id: Int, val username: String, @SerialName("created_at") val createdAt: String? = null)

@Serializable
data class ToggleLikeResponse(val liked: Boolean, @SerialName("likes_count") val likesCount: Int)

@Serializable
data class Comment(
    val id: Int,
    val content: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("user_id") val userId: Int,
    val username: String,
)

@Serializable
data class CommentBody(val content: String)

@Serializable
data class MessageResponse(val message: String? = null)
