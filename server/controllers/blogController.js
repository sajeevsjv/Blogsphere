const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { error_function, success_function } = require("../utils/response-handler");
const users = require("../database/models/users");
const categoriesModel = require("../database/models/categories");
const blogs = require("../database/models/blogs");
const { signUpload, isOwnImageUrl, optimizeUrl, htmlHasOnlyOwnImages } = require("../utils/cloudinary");

const getTokenUserId = (req) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) return null;
        const token = authHeader.split(" ")[1];
        if (!token || token === "null" || token === "undefined") return null;
        const decoded = jwt.verify(token, process.env.PRIVATE_KEY);
        return decoded.user_id;
    } catch (error) {
        return null;
    }
};

exports.loadCategories = async (req, res) => {
    try {
        const allCategories = await categoriesModel.find();
        const response = success_function({
            statusCode: 200,
            data: allCategories
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.getUploadSignature = async (req, res) => {
    try {
        const data = signUpload(req.query.folder || "covers");
        const response = success_function({ statusCode: 200, data });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.createBlog = async (req, res) => {
    try {
        const body = req.body;
        const userId = body.author || getTokenUserId(req);
        const contentBlocks = Array.isArray(body.content_blocks) ? body.content_blocks : [];
        const normalizedBlocks = contentBlocks.filter(
            (block) => block && ["text", "image"].includes(block.type) && typeof block.value === "string" && block.value.trim()
        );
        const derivedContent = normalizedBlocks
            .filter((block) => block.type === "text")
            .map((block) => block.value.trim())
            .join("\n\n");

        // Images are uploaded by the browser straight to Cloudinary; we only accept
        // URLs that point at our own Cloudinary folder (no base64, no hotlinks).
        const rawContent = body.content || derivedContent || "Untitled content";
        const badBlock = normalizedBlocks.some((block) =>
            block.type === "image" ? !isOwnImageUrl(block.value) : !htmlHasOnlyOwnImages(block.value)
        );
        if ((body.image && !isOwnImageUrl(body.image)) || !htmlHasOnlyOwnImages(rawContent) || badBlock) {
            const response = error_function({
                statusCode: 400,
                message: "Images must be uploaded through the editor before publishing"
            });
            return res.status(response.statusCode).send(response);
        }
        const coverUrl = body.image ? optimizeUrl(body.image) : null;
        const content = rawContent.replace(
            /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(.*?)\2/gi,
            (full, prefix, quote, src) => `${prefix}${quote}${optimizeUrl(src)}${quote}`
        );
        const blocksWithUrls = normalizedBlocks.map((block) =>
            block.type === "image" ? { ...block, value: optimizeUrl(block.value) } : block
        );

        const createdBlog = await blogs.create({
            title: body.title,
            content,
            content_blocks: blocksWithUrls,
            author: userId,
            category: body.category,
            tags: Array.isArray(body.tags) ? body.tags : [],
            image: coverUrl || undefined
        });

        const response = success_function({
            statusCode: 201,
            data: createdBlog,
            message: "Blog created successfully"
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.getAllBlogs = async (req, res) => {
    try {
        const currentUserId = getTokenUserId(req);
        const { page = 1, limit = 6, search = "" } = req.query;
        
        const query = {};
        if (search) {
            query.$or = [
                { title: { $regex: search, $options: "i" } },
                { tags: { $regex: search, $options: "i" } }
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Run count + page query in parallel, and only send what the feed card needs
        // (full content, comment threads and liked_by lists are only needed on the single-blog page).
        const [totalBlogs, allBlogs] = await Promise.all([
            blogs.countDocuments(query),
            blogs
                .find(query)
                .select("title content category tags image likes liked_by comments._id author createdAt")
                .populate("author", "name")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(parseInt(limit))
                .lean()
        ]);
        const totalPages = Math.ceil(totalBlogs / parseInt(limit));

        const blogsWithLikeState = allBlogs.map((doc) => {
            const likedBy = doc.liked_by || [];
            const excerpt = String(doc.content || "")
                .replace(/<img[^>]*>/gi, " ")
                .replace(/<[^>]+>/g, " ")
                .replace(/&nbsp;/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 220);
            return {
                _id: doc._id,
                title: doc.title,
                excerpt,
                category: doc.category,
                tags: doc.tags,
                image: doc.image,
                likes: doc.likes,
                author: doc.author,
                createdAt: doc.createdAt,
                comments_count: (doc.comments || []).length,
                liked_by_me: currentUserId
                    ? likedBy.some((id) => id.toString() === currentUserId.toString())
                    : false
            };
        });

        const response = success_function({
            statusCode: 200,
            data: blogsWithLikeState
        });
        
        response.pagination = {
            currentPage: parseInt(page),
            totalPages,
            totalBlogs
        };

        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.getSingleBlog = async (req, res) => {
    try {
        const currentUserId = getTokenUserId(req);
        const blog = await blogs.findById(req.params.blogId).populate("author", "name email");

        if (!blog) {
            const response = error_function({
                statusCode: 404,
                message: "Blog not found"
            });
            return res.status(response.statusCode).send(response);
        }

        const doc = blog.toObject();
        doc.liked_by_me = currentUserId
            ? (doc.liked_by || []).some((id) => id.toString() === currentUserId.toString())
            : false;

        const response = success_function({
            statusCode: 200,
            data: doc
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.addComment = async (req, res) => {
    try {
        const blogId = req.params.blogId;
        const { text, user_name } = req.body;
        const userId = getTokenUserId(req);
        const user = userId ? await users.findById(userId) : null;

        const updated = await blogs.findByIdAndUpdate(
            blogId,
            {
                $push: {
                    comments: {
                        _id: new mongoose.Types.ObjectId(),
                        text,
                        user_id: userId || null,
                        user_name: user_name || (user ? user.name : "Anonymous"),
                        created_at: new Date(),
                        replies: []
                    }
                }
            },
            { new: true }
        );

        if (!updated) {
            const response = error_function({
                statusCode: 404,
                message: "Blog not found"
            });
            return res.status(response.statusCode).send(response);
        }

        try {
            const io = req.app.get("io");
            if (io) {
                const newComment = updated.comments[updated.comments.length - 1];
                io.emit("new-comment", { blogId, comment: newComment });
            }
        } catch (e) {
            console.error("Socket emit error:", e);
        }

        const response = success_function({
            statusCode: 200,
            data: updated,
            message: "Comment added"
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.addReply = async (req, res) => {
    try {
        const { blogId, commentId } = req.params;
        const { text, user_name } = req.body;
        const userId = getTokenUserId(req);
        const user = userId ? await users.findById(userId) : null;

        const updated = await blogs.findOneAndUpdate(
            { _id: blogId, "comments._id": commentId },
            {
                $push: {
                    "comments.$.replies": {
                        _id: new mongoose.Types.ObjectId(),
                        text,
                        user_id: userId || null,
                        user_name: user_name || (user ? user.name : "Anonymous"),
                        created_at: new Date()
                    }
                }
            },
            { new: true }
        );

        if (!updated) {
            const response = error_function({
                statusCode: 404,
                message: "Blog or comment not found"
            });
            return res.status(response.statusCode).send(response);
        }

        try {
            const io = req.app.get("io");
            if (io) {
                const comment = updated.comments.find(c => c._id.toString() === commentId);
                if (comment) {
                    const newReply = comment.replies[comment.replies.length - 1];
                    io.emit("new-reply", { blogId, commentId, reply: newReply });
                }
            }
        } catch (e) {
            console.error("Socket emit error:", e);
        }

        const response = success_function({
            statusCode: 200,
            data: updated,
            message: "Reply added"
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};

exports.toggleLike = async (req, res) => {
    try {
        const blogId = req.params.blogId;
        const userId = getTokenUserId(req);

        if (!userId) {
            const response = error_function({
                statusCode: 401,
                message: "Please login to like a blog"
            });
            return res.status(response.statusCode).send(response);
        }

        const blog = await blogs.findById(blogId);
        if (!blog) {
            const response = error_function({
                statusCode: 404,
                message: "Blog not found"
            });
            return res.status(response.statusCode).send(response);
        }

        const hasLiked = blog.liked_by.some((id) => id.toString() === userId.toString());

        if (hasLiked) {
            blog.liked_by = blog.liked_by.filter((id) => id.toString() !== userId.toString());
        } else {
            blog.liked_by.push(userId);
        }

        blog.likes = blog.liked_by.length;
        await blog.save();

        try {
            const io = req.app.get("io");
            if (io) {
                io.emit("like-updated", { blogId, likes: blog.likes });
            }
        } catch (e) {
            console.error("Socket emit error:", e);
        }

        const response = success_function({
            statusCode: 200,
            data: {
                blog_id: blog._id,
                likes: blog.likes,
                liked: !hasLiked
            },
            message: !hasLiked ? "Blog liked" : "Like removed"
        });
        return res.status(response.statusCode).send(response);
    } catch (error) {
        const response = error_function({
            statusCode: 400,
            message: error.message ? error.message : error
        });
        return res.status(response.statusCode).send(response);
    }
};


