/** Detects if a string likely contains HTML from a rich editor */
export function isLikelyHtml(value) {
  if (!value || typeof value !== "string") return false;
  return /<\/?[a-z][\s\S]*>/i.test(value.trim());
}

/** Plain text preview from HTML (for cards) */
export function stripHtmlToText(html) {
  if (!html || typeof html !== "string") return "";
  try {
    const div = document.createElement("div");
    div.innerHTML = html;
    return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
  } catch {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
}

/**
 * For Cloudinary URLs, swap the stored max width for a smaller one so cards
 * download a thumbnail instead of the full image. Other URLs are returned unchanged.
 */
export function cloudinaryThumb(url, width = 800) {
  if (typeof url !== "string" || !url.includes("res.cloudinary.com")) return url;
  return url.replace(/([,/])w_\d+(?=[,/])/, `$1w_${width}`);
}
