import React, { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { ChatBubbleLeftRightIcon, HeartIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { HeartIcon as HeartSolid } from "@heroicons/react/24/solid";
import { socket } from "../utils/socket";
import { stripHtmlToText, isLikelyHtml, cloudinaryThumb } from "../utils/blogContent";

const Blogs = () => {
  const [blogs, setBlogs] = useState([]);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const authToken = localStorage.getItem("authToken");
  const navigate = useNavigate();

  const fetchBlogs = async () => {
    setIsLoading(true);
    try {
      const response = await axios({
        url: `${import.meta.env.VITE_API_URL}/blogs?page=${page}&limit=6&search=${encodeURIComponent(search)}`,
        method: "GET",
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      setBlogs(response.data.data || []);
      if (response.data.pagination) {
        setTotalPages(response.data.pagination.totalPages);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to load blogs", { toastId: "blogs-load-error" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page, search]);

  useEffect(() => {
    const onLike = (data) => {
      setBlogs((prev) =>
        prev.map((b) => (b._id === data.blogId ? { ...b, likes: data.likes } : b))
      );
    };

    const onComment = (data) => {
      setBlogs((prev) =>
        prev.map((b) =>
          b._id === data.blogId ? { ...b, comments_count: (b.comments_count || 0) + 1 } : b
        )
      );
    };

    socket.on("like-updated", onLike);
    socket.on("new-comment", onComment);

    return () => {
      socket.off("like-updated", onLike);
      socket.off("new-comment", onComment);
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
    setIsSearching(!!searchInput);
  };

  const handleToggleLike = async (blogId) => {
    if (!authToken) {
      toast.info("Please sign in to like articles");
      return;
    }
    
    // Optimistic UI update
    setBlogs((prev) =>
      prev.map((b) =>
        b._id === blogId
          ? {
              ...b,
              liked_by_me: !b.liked_by_me,
              likes: b.liked_by_me ? Math.max(0, b.likes - 1) : (b.likes || 0) + 1,
            }
          : b
      )
    );

    try {
      const response = await axios({
        url: `${import.meta.env.VITE_API_URL}/blogs/${blogId}/like`,
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      
      const { likes, liked } = response.data.data;
      setBlogs((prev) =>
        prev.map((b) =>
          b._id === blogId ? { ...b, likes, liked_by_me: liked } : b
        )
      );
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not update like");
      fetchBlogs(); // Revert on error
    }
  };

  const previewFromBlog = (blog) => {
    if (typeof blog.excerpt === "string") {
      return blog.excerpt.length > 200 ? `${blog.excerpt.slice(0, 200)}…` : blog.excerpt;
    }
    const blocks = blog.content_blocks?.length ? blog.content_blocks : [{ type: "text", value: blog.content }];
    const firstText = blocks.find((b) => b.type === "text" && b.value)?.value || "";
    if (isLikelyHtml(firstText)) {
      const t = stripHtmlToText(firstText);
      return t.length > 200 ? `${t.slice(0, 200)}…` : t;
    }
    const raw = firstText || "";
    return raw.length > 200 ? `${raw.slice(0, 200)}…` : raw;
  };

  return (
    <div className="min-h-screen bg-mesh-light pt-20 pb-14 dark:bg-mesh-dark">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <header className="mb-10 flex flex-col gap-4 border-b border-violet-200/50 pb-8 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              The <span className="bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent">feed</span>
            </h1>
            <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">Fresh posts from the community — newest first.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/addblog")}
            className="shrink-0 rounded-full bg-btn-primary px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:bg-btn-primary-hover"
          >
            New drop
          </button>
        </header>

        <form onSubmit={handleSearchSubmit} className="mb-8 flex gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title or tags..."
              className="w-full rounded-2xl border border-violet-200/80 bg-white/90 py-3 pl-12 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-fuchsia-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-violet-100 px-6 py-3 text-sm font-bold text-violet-800 transition hover:bg-violet-200 dark:bg-slate-800 dark:text-fuchsia-300 dark:hover:bg-slate-700"
          >
            Search
          </button>
        </form>

        {!isLoading && blogs.length === 0 && (
          <div className="mb-8 rounded-3xl border-2 border-dashed border-violet-200/80 bg-white/80 py-16 text-center backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/80">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {isSearching ? "No blogs found for your search." : "Nothing here yet — be the first to post."}
            </p>
          </div>
        )}

        {isLoading && blogs.length === 0 && (
          <div className="space-y-6 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-[28rem] rounded-3xl bg-violet-100/50 dark:bg-slate-800/50" />
            ))}
          </div>
        )}

        <ul className={`space-y-6 transition-opacity duration-300 ${isLoading && blogs.length > 0 ? "opacity-50 pointer-events-none" : ""}`}>
          {blogs.map((blog) => {
            const previewText = previewFromBlog(blog) || "Continue reading…";

            return (
              <li key={blog._id}>
                <article className="overflow-hidden rounded-3xl border border-violet-100/90 bg-white/95 shadow-card ring-1 ring-violet-500/5 transition hover:-translate-y-0.5 hover:border-fuchsia-200/80 hover:shadow-glow dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-card-dark dark:ring-fuchsia-500/10 dark:hover:border-fuchsia-500/30 dark:hover:shadow-glow-dark">
                  {blog.image && (
                    <button type="button" onClick={() => navigate(`/blogs/${blog._id}`)} className="block w-full text-left">
                      <img src={cloudinaryThumb(blog.image, 800)} alt="" loading="lazy" className="h-48 w-full object-cover" />
                    </button>
                  )}
                  <div className="p-6 sm:p-8">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="rounded-full bg-violet-100 px-3 py-0.5 font-bold text-violet-800 ring-1 ring-inset ring-violet-300/50 dark:bg-fuchsia-950/50 dark:text-fuchsia-200 dark:ring-fuchsia-500/20">
                        {blog.category}
                      </span>
                      {blog.createdAt && <span>{new Date(blog.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>}
                    </div>

                    <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                      <button
                        type="button"
                        onClick={() => navigate(`/blogs/${blog._id}`)}
                        className="text-left transition hover:text-violet-700 dark:hover:text-fuchsia-300"
                      >
                        {blog.title}
                      </button>
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{blog?.author?.name || "Unknown author"}</p>

                    <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{previewText}</p>

                    {(blog.tags && blog.tags.length > 0) && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {blog.tags.map((tag) => (
                          <button
                            key={tag}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchInput(tag);
                              setSearch(tag);
                              setPage(1);
                              setIsSearching(true);
                            }}
                            className="rounded-full border border-violet-200/80 bg-violet-50/80 px-2.5 py-0.5 text-xs font-semibold text-violet-800 transition hover:bg-violet-100 hover:text-violet-900 dark:border-fuchsia-800/50 dark:bg-fuchsia-950/30 dark:text-fuchsia-200 dark:hover:bg-fuchsia-900/50"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-violet-100 pt-5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(blog._id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                          blog.liked_by_me
                            ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900 dark:border-fuchsia-700 dark:bg-fuchsia-950/50 dark:text-fuchsia-200"
                            : "border-slate-200 text-slate-700 hover:bg-violet-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {blog.liked_by_me ? (
                          <HeartSolid className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" />
                        ) : (
                          <HeartIcon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                        )}
                        {blog.likes || 0}
                      </button>
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
                        <ChatBubbleLeftRightIcon className="h-4 w-4" />
                        {blog.comments_count ?? (blog.comments || []).length}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/blogs/${blog._id}`)}
                        className="ml-auto text-sm font-bold text-violet-700 transition hover:text-fuchsia-600 dark:text-fuchsia-400 dark:hover:text-fuchsia-300"
                      >
                        Read it
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>

        {totalPages > 1 && (
          <div className="mt-12 flex flex-wrap items-center justify-center gap-2 sm:gap-4">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-full border border-violet-200 bg-white px-5 py-2 text-sm font-bold text-violet-800 transition disabled:opacity-50 disabled:hover:bg-white hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <div className="flex flex-wrap items-center justify-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(page - p) <= 1)
                .map((p, index, array) => (
                  <React.Fragment key={p}>
                    {index > 0 && p - array[index - 1] > 1 && (
                      <span className="px-2 text-slate-400">...</span>
                    )}
                    <button
                      onClick={() => setPage(p)}
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition ${
                        page === p
                          ? "bg-violet-600 text-white shadow-md dark:bg-fuchsia-600"
                          : "bg-white text-slate-700 hover:bg-violet-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  </React.Fragment>
              ))}
            </div>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-full border border-violet-200 bg-white px-5 py-2 text-sm font-bold text-violet-800 transition disabled:opacity-50 disabled:hover:bg-white hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Blogs;
