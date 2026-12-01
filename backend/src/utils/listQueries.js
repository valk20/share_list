// Shared SQL for every endpoint that returns "feed fields"
// (GET /lists, GET /users/:id/lists, GET /users/me/likes).
//
// Counts use correlated subqueries instead of LEFT JOIN + COUNT(DISTINCT ...):
// joining likes, comments and items together multiplies the rows
// (likes x comments x items) before they are counted.
//
// Usage: `SELECT ${FEED_COLUMNS} ${FEED_FROM} WHERE ... ORDER BY ...`
// Table aliases: `l` = lists, `u` = owner (users).

export const FEED_COLUMNS = `
  l.id,
  l.title,
  l.description,
  l.category,
  l.is_public,
  l.created_at,
  l.forked_from_id,
  u.id AS owner_id,
  u.username AS owner_username,
  (SELECT COUNT(*) FROM list_likes lk WHERE lk.list_id = l.id) AS likes_count,
  (SELECT COUNT(*) FROM list_comments c WHERE c.list_id = l.id) AS comments_count,
  (SELECT COUNT(*) FROM list_items li WHERE li.list_id = l.id) AS items_count
`;

export const FEED_FROM = "FROM lists l JOIN users u ON l.owner_id = u.id";

// ORDER BY clauses for GET /lists?sort=. Ties fall back to newest first.
export const FEED_SORTS = {
  newest: "l.created_at DESC, l.id DESC",
  popular: "likes_count DESC, l.created_at DESC, l.id DESC",
};

export const MAX_DESCRIPTION = 500;

// Normalise an optional description from a request body.
// Returns { value } (trimmed string, or null when empty) or { error }.
export function parseDescription(description) {
  if (description === undefined || description === null) return { value: null };
  if (typeof description !== "string") {
    return { error: "Description must be text" };
  }
  const trimmed = description.trim();
  if (trimmed.length > MAX_DESCRIPTION) {
    return { error: `Description can be at most ${MAX_DESCRIPTION} characters` };
  }
  return { value: trimmed === "" ? null : trimmed };
}
