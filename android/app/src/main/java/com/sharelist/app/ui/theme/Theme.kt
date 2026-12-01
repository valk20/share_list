package com.sharelist.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp

/** Colours taken from the website's CSS tokens (frontend/src/index.css). */
object Brand {
    val Indigo = Color(0xFF6366F1)
    val IndigoDark = Color(0xFF4F46E5)
    val Cyan = Color(0xFF06B6D4)
    val Emerald = Color(0xFF10B981)
    val Amber = Color(0xFFF59E0B)
    val Rose = Color(0xFFF43F5E)
}

/** Colour dot per category, same as frontend/src/constants/categories.ts */
val CategoryColors = mapOf(
    "travel" to Color(0xFF0EA5E9),
    "books" to Color(0xFFB45309),
    "movies" to Color(0xFFDB2777),
    "tech" to Color(0xFF6366F1),
    "fitness" to Color(0xFF16A34A),
    "shopping" to Color(0xFFEA580C),
    "productivity" to Color(0xFF7C3AED),
)

/** Must match the lowercase values stored in lists.category */
val ListCategories = listOf("travel", "books", "movies", "tech", "fitness", "shopping", "productivity")

fun categoryColor(c: String?): Color = CategoryColors[c] ?: Color(0xFF94A3B8)

private val DarkColors = darkColorScheme(
    primary = Brand.Indigo,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF312E81),
    onPrimaryContainer = Color(0xFFE0E7FF),
    secondary = Brand.Cyan,
    tertiary = Brand.Emerald,
    background = Color(0xFF090D16),
    onBackground = Color(0xFFF8FAFC),
    surface = Color(0xFF0F172A),
    onSurface = Color(0xFFF8FAFC),
    surfaceVariant = Color(0xFF1E293B),
    onSurfaceVariant = Color(0xFF94A3B8),
    surfaceContainer = Color(0xFF0F172A),
    surfaceContainerHigh = Color(0xFF1E293B),
    surfaceContainerHighest = Color(0xFF1E293B),
    surfaceContainerLow = Color(0xFF0B1120),
    outline = Color(0xFF334155),
    outlineVariant = Color(0x2994A3B8),
    error = Color(0xFFFB7185),
)

private val LightColors = lightColorScheme(
    primary = Brand.IndigoDark,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE0E7FF),
    onPrimaryContainer = Color(0xFF312E81),
    secondary = Color(0xFF0891B2),
    tertiary = Color(0xFF059669),
    background = Color(0xFFF8FAFC),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = Color(0xFF475569),
    surfaceContainer = Color.White,
    surfaceContainerHigh = Color(0xFFF1F5F9),
    surfaceContainerHighest = Color(0xFFE2E8F0),
    surfaceContainerLow = Color(0xFFF8FAFC),
    outline = Color(0xFFCBD5E1),
    outlineVariant = Color(0x1F0F172A),
    error = Color(0xFFE11D48),
)

@Composable
fun ShareListTheme(dark: Boolean, content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (dark) DarkColors else LightColors,
        shapes = Shapes(
            small = RoundedCornerShape(6.dp),
            medium = RoundedCornerShape(10.dp),
            large = RoundedCornerShape(16.dp),
        ),
        content = content,
    )
}
