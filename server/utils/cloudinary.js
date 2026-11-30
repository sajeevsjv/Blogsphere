const cloudinary = require("cloudinary").v2;
const dotenv = require("dotenv");
dotenv.config();

// Either CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud_name>
// or the three separate variables below.
if (!process.env.CLOUDINARY_URL) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
    });
}
cloudinary.config({ secure: true });

const ROOT_FOLDER = process.env.CLOUDINARY_FOLDER || "blogsphere";
const SUBFOLDERS = ["covers", "inline"];
const ALLOWED_FORMATS = "jpg,jpeg,png,webp,gif,avif";
// Checked in the browser before uploading; Cloudinary's own plan limit
// (10 MB per image on the free plan) is the hard cap.
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Signature for a direct browser -> Cloudinary upload.
 * Only the params listed here are signed, so the browser can't change the
 * folder or allowed formats without the upload being rejected.
 */
function signUpload(subfolder) {
    if (!SUBFOLDERS.includes(subfolder)) {
        throw new Error(`Invalid upload folder. Use one of: ${SUBFOLDERS.join(", ")}`);
    }
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    const params = {
        timestamp: Math.round(Date.now() / 1000),
        folder: `${ROOT_FOLDER}/${subfolder}`,
        allowed_formats: ALLOWED_FORMATS,
    };
    const signature = cloudinary.utils.api_sign_request(params, api_secret);
    return {
        ...params,
        signature,
        api_key,
        cloud_name,
        upload_url: `https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`,
        max_file_bytes: MAX_FILE_BYTES,
    };
}

const ownUploadPrefix = () =>
    `https://res.cloudinary.com/${cloudinary.config().cloud_name}/image/upload/`;

/** True if the URL points at an image in *our* Cloudinary account and folder. */
function isOwnImageUrl(url) {
    if (typeof url !== "string" || !url.startsWith(ownUploadPrefix())) return false;
    return url.includes(`/${ROOT_FOLDER}/`);
}

/**
 * Store an optimised delivery URL: auto format/quality, max 1600px wide.
 * (The feed swaps w_1600 for a smaller width to get thumbnails.)
 */
function optimizeUrl(url) {
    const prefix = ownUploadPrefix();
    const rest = url.slice(prefix.length);
    if (/^c_limit,f_auto,q_auto,w_\d+\//.test(rest)) return url;
    return `${prefix}c_limit,f_auto,q_auto,w_1600/${rest}`;
}

/** Every <img src> in HTML must be one of our Cloudinary images (no base64, no hotlinks). */
function htmlHasOnlyOwnImages(html) {
    if (typeof html !== "string") return true;
    const srcs = [...html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1/gi)].map((m) => m[2]);
    return srcs.every(isOwnImageUrl);
}

module.exports = { cloudinary, signUpload, isOwnImageUrl, optimizeUrl, htmlHasOnlyOwnImages, SUBFOLDERS };
