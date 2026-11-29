import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import dateFormatter from "../../helpers/dateFormatter";
import deleteComment from "../../services/deleteComment";
import getComments from "../../services/getComments";
import LoadingSpinner from "../LoadingSpinner";
import CommentAuthor from "./CommentAuthor";

const LIMIT = 15;

function CommentList({ triggerUpdate, updateComments }) {
  const [comments, setComments] = useState([]);
  const [commentsCount, setCommentsCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { headers, isAuth, loggedUser } = useAuth();
  const { slug } = useParams();
  const sentinelRef = useRef(null);
  const hasMore = comments.length < commentsCount;

  const pendingRef = useRef({ token: null, timeoutId: null, controller: null });
  const prevLoadSlugRef = useRef(slug);

  const cancelPending = () => {
    const pending = pendingRef.current;
    if (pending.timeoutId) clearTimeout(pending.timeoutId);
    if (pending.controller) pending.controller.abort();
    pendingRef.current = { token: null, timeoutId: null, controller: null };
  };

  const scheduleFetch = (targetSlug, targetPage) => {
    cancelPending(); // a new request always supersedes whatever was pending/in-flight

    setLoading(true);
    setError(null);

    const token = Symbol("scheduleFetch");

    const timeoutId = setTimeout(() => {
      const controller = new AbortController();
      pendingRef.current = { token, timeoutId: null, controller };

      getComments({
        slug: targetSlug,
        limit: LIMIT,
        offset: targetPage,
        signal: controller.signal,
      })
        .then((result) => {
          // An aborted request's getComments() resolves with `undefined`
          // (errorHandler swallows the no-`.response` cancellation error
          // instead of throwing), so this must be checked before touching
          // `result` at all, not just in the .catch below.
          if (controller.signal.aborted) return;

          if (!result) {
            setError("Something went wrong");
            return;
          }

          const { comments: newComments, commentsCount: newCommentsCount } =
            result;
          setComments((prev) =>
            targetPage === 0 ? newComments : [...prev, ...newComments],
          );
          setCommentsCount(newCommentsCount);
        })
        .catch((caught) => {
          if (controller.signal.aborted) return;

          setError(
            typeof caught === "string"
              ? caught
              : (caught?.message ?? "Something went wrong"),
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 1000);

    pendingRef.current = { token, timeoutId, controller: null };

    // This cleanup only cancels the fetch THIS call scheduled. Setting
    // `page` to 0 in the reset effect below doesn't flush until the next
    // render, so the page-loading effect can see its OWN `[slug, page]`
    // deps "change" one commit later purely from that flush and fire its
    // last-registered cleanup — which used to call the shared
    // `cancelPending()` unconditionally, silently killing a fetch some
    // other, newer `scheduleFetch` call had since armed. Comparing against
    // the current `pendingRef` token before cancelling means a stale
    // cleanup like that is a no-op once a newer call has taken over.
    return () => {
      if (pendingRef.current.token === token) cancelPending();
    };
  };

  // The only effect reacting to slug/triggerUpdate: resets the list and
  // schedules the page-0 fetch directly, rather than relying on the
  // page-loading effect below to pick up the reset `page` value — doing so
  // used to race, firing one fetch at a stale, pre-reset offset.
  useEffect(() => {
    setComments([]);
    setCommentsCount(0);
    setPage(0);
    setError(null);

    return scheduleFetch(slug, 0);
  }, [slug, triggerUpdate]);

  // Loads subsequent pages as the sentinel advances `page`. Deliberately
  // excludes `triggerUpdate` - that's the effect above's job. `page` itself
  // can't be trusted to tell this effect "a slug change already reset me"
  // (it reads the same stale pre-flush value in that commit), so a ref
  // tracks whether `slug` just changed and skips this effect's own fetch
  // when it did.
  useEffect(() => {
    const slugChanged = prevLoadSlugRef.current !== slug;
    prevLoadSlugRef.current = slug;

    if (slugChanged) return;
    if (page === 0) return;

    return scheduleFetch(slug, page);
  }, [slug, page]);

  useEffect(() => {
    if (!hasMore || loading) return;

    const node = sentinelRef.current;
    if (!node) return;

    let triggered = false;
    const observer = new IntersectionObserver((entries) => {
      if (triggered || !entries[0]?.isIntersecting) return;

      // A single scroll can fire the observer more than once before this
      // effect reruns and tears it down (loading hasn't flipped to true
      // yet), so guard against double-incrementing the page from rapid
      // duplicate intersections.
      triggered = true;
      observer.disconnect();
      setPage((prev) => prev + 1);
    });

    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, loading]);

  const handleClick = (commentId) => {
    if (!isAuth) alert("You need to login first");

    const confirmation = window.confirm("Want to delete the comment?");
    if (!confirmation) return;

    deleteComment({ commentId, headers, slug })
      .then(updateComments)
      .catch(console.error);
  };

  return (
    <>
      {error && <div className="comment-error">{error}</div>}
      {comments.length > 0
        ? comments.map(({ author, author: { username }, body, createdAt, id }) => {
            return (
              <div className="card" key={id}>
                <div className="card-block">
                  <p className="card-text">{body}</p>
                </div>
                <div className="card-footer">
                  <CommentAuthor {...author} />
                  <span className="date-posted">{dateFormatter(createdAt)}</span>
                  {isAuth && loggedUser.username === username && (
                    <button
                      className="btn btn-sm btn-outline-secondary pull-xs-right"
                      onClick={() => handleClick(id)}
                    >
                      <i className="ion-trash-a"></i>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        : !loading && <div>There are no comments yet...</div>}
      {loading && <LoadingSpinner />}
      {hasMore && <div ref={sentinelRef} data-testid="comments-sentinel" />}
    </>
  );
}

export default CommentList;
