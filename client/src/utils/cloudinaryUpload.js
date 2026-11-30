import axios from "axios";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

/** Ask our API for a short-lived signature, then upload the file straight to Cloudinary. */
export async function uploadImageToCloudinary(file, folder = "covers", { onProgress } = {}) {
  if (!file) throw new Error("No file selected");
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Only JPG, PNG, WebP, GIF or AVIF images are allowed");
  }

  const authToken = localStorage.getItem("authToken");
  if (!authToken) throw new Error("Please log in to upload images");

  const sigRes = await axios.get(`${import.meta.env.VITE_API_URL}/uploads/signature`, {
    params: { folder },
    headers: { Authorization: `Bearer ${authToken}` },
  });
  const sig = sigRes.data.data;

  if (file.size > sig.max_file_bytes) {
    throw new Error(`Image is too large (max ${Math.round(sig.max_file_bytes / 1024 / 1024)} MB)`);
  }

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.api_key);
  form.append("timestamp", sig.timestamp);
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowed_formats);

  try {
    const res = await axios.post(sig.upload_url, form, {
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
    return res.data.secure_url;
  } catch (error) {
    throw new Error(error?.response?.data?.error?.message || "Image upload failed");
  }
}

function dataUrlToFile(dataUrl, name) {
  const [meta, b64] = dataUrl.split(",");
  const type = meta.match(/data:(.*?);base64/)?.[1] || "image/png";
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new File([bytes], `${name}.${type.split("/")[1] || "png"}`, { type });
}

/**
 * Quill turns pasted / dropped images into base64 <img> tags. Before publishing,
 * upload any of those to Cloudinary and swap in the URLs.
 */
export async function replaceInlineDataImages(html) {
  if (!html || !html.includes("data:image/")) return html;
  const re = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(data:image\/[^"']+)\2/gi;
  const dataUrls = [...new Set([...html.matchAll(re)].map((m) => m[3]))];
  const urls = await Promise.all(
    dataUrls.map((d, i) => uploadImageToCloudinary(dataUrlToFile(d, `pasted-${i}`), "inline"))
  );
  const map = new Map(dataUrls.map((d, i) => [d, urls[i]]));
  return html.replace(re, (full, prefix, quote, d) => `${prefix}${quote}${map.get(d)}${quote}`);
}
