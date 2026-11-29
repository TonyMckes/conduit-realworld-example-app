import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import CommentList from "./CommentList";
import getComments from "../../services/getComments";

vi.mock("../../services/getComments", () => ({ default: vi.fn() }));
vi.mock("../../services/deleteComment", () => ({ default: vi.fn() }));
vi.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ headers: null, isAuth: false, loggedUser: {} }),
}));

// jsdom has no IntersectionObserver implementation, and this is the only
// suite that needs one, so it's mocked here rather than globally. This lets
// CommentList wire one up and lets tests simulate a sentinel intersecting by
// invoking `IntersectionObserver.instances.at(-1).callback([...])`.
class MockIntersectionObserver {
  constructor(callback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}
MockIntersectionObserver.instances = [];

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  global.IntersectionObserver = MockIntersectionObserver;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function commentListTree(props = {}) {
  return (
    <MemoryRouter initialEntries={["/article/test-slug"]}>
      <Routes>
        <Route
          path="/article/:slug"
          element={
            <CommentList
              triggerUpdate={{}}
              updateComments={() => {}}
              {...props}
            />
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderCommentList(props = {}) {
  return render(commentListTree(props));
}

// A tiny nav harness: MemoryRouter's `initialEntries` is only read on first
// mount, so to exercise a *real* slug change (not just a prop change) while
// CommentList stays mounted, this renders a Link to a different article on
// the same route pattern and lets a test click through it. `triggerUpdate`
// is a single stable reference shared across renders, so a test using this
// harness is guaranteed to be isolating "slug changed" alone, not a
// simultaneous (and much easier to accidentally pass against) triggerUpdate
// identity change too.
const STABLE_TRIGGER = {};

function CommentListWithNav({ otherSlug = "other-slug" }) {
  return (
    <>
      <Link to={`/article/${otherSlug}`}>go to other article</Link>
      <CommentList triggerUpdate={STABLE_TRIGGER} updateComments={() => {}} />
    </>
  );
}

function renderCommentListWithNav() {
  return render(
    <MemoryRouter initialEntries={["/article/test-slug"]}>
      <Routes>
        <Route path="/article/:slug" element={<CommentListWithNav />} />
      </Routes>
    </MemoryRouter>,
  );
}

function makeComment(id) {
  return {
    id,
    body: `Comment ${id}`,
    createdAt: "2026-01-01T00:00:00.000Z",
    author: { username: `user-${id}`, bio: "", following: false, image: "" },
  };
}

async function advanceDebounce(ms = 1000) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CommentList infinite scroll", () => {
  test("loads the first page with limit 15/offset 0 and shows a loading indicator while in flight", async () => {
    let resolveFirstPage;
    getComments.mockReturnValue(
      new Promise((resolve) => {
        resolveFirstPage = resolve;
      }),
    );

    renderCommentList();

    // The fetch is debounced, so it hasn't fired yet, but the spinner shows
    // immediately so the user sees something happened right away.
    expect(getComments).not.toHaveBeenCalled();
    expect(screen.getByRole("status", { name: /loading/i })).toBeInTheDocument();

    await advanceDebounce();

    expect(getComments).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 0 }),
    );

    await act(async () => {
      resolveFirstPage({ comments: [makeComment(1)], commentsCount: 1 });
    });

    expect(
      screen.queryByRole("status", { name: /loading/i }),
    ).not.toBeInTheDocument();
  });

  test("fetches and appends the next page when the sentinel intersects", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 2,
    });

    renderCommentList();
    await advanceDebounce();

    expect(screen.getByText("Comment 1")).toBeInTheDocument();
    expect(IntersectionObserver.instances.length).toBeGreaterThan(0);
    const observer = IntersectionObserver.instances.at(-1);

    getComments.mockResolvedValueOnce({
      comments: [makeComment(2)],
      commentsCount: 2,
    });

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
    });
    await advanceDebounce();

    expect(getComments).toHaveBeenLastCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 1 }),
    );
    expect(screen.getByText("Comment 1")).toBeInTheDocument();
    expect(screen.getByText("Comment 2")).toBeInTheDocument();
  });

  test("stops rendering the sentinel once every comment has been loaded", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 1,
    });

    renderCommentList();
    await advanceDebounce();

    expect(screen.getByText("Comment 1")).toBeInTheDocument();
    expect(screen.queryByTestId("comments-sentinel")).not.toBeInTheDocument();
    expect(getComments).toHaveBeenCalledTimes(1);
  });

  test("shows the empty-state message once a page resolves with no comments", async () => {
    getComments.mockResolvedValueOnce({ comments: [], commentsCount: 0 });

    renderCommentList();
    await advanceDebounce();

    expect(screen.getByText("There are no comments yet...")).toBeInTheDocument();
  });

  test("suppresses the empty-state message while the first page is still loading", async () => {
    getComments.mockReturnValue(new Promise(() => {}));

    renderCommentList();

    expect(
      screen.queryByText("There are no comments yet..."),
    ).not.toBeInTheDocument();

    await advanceDebounce();

    expect(
      screen.queryByText("There are no comments yet..."),
    ).not.toBeInTheDocument();
  });

  test("shows a bordered error banner above the list when a page fails to load", async () => {
    getComments.mockRejectedValue("Something went wrong");

    renderCommentList();
    await advanceDebounce();

    const errorBanner = screen.getByText("Something went wrong");
    expect(errorBanner).toHaveClass("comment-error");
    expect(errorBanner).toBeVisible();
  });

  test("falls back to the error's message when the rejection is not a string", async () => {
    getComments.mockRejectedValue(new Error("Network exploded"));

    renderCommentList();
    await advanceDebounce();

    const errorBanner = screen.getByText("Network exploded");
    expect(errorBanner).toBeVisible();
  });

  test("falls back to a default message when the rejection has no message", async () => {
    getComments.mockRejectedValue({});

    renderCommentList();
    await advanceDebounce();

    const errorBanner = screen.getByText("Something went wrong");
    expect(errorBanner).toBeVisible();
  });

  test("keeps already-loaded comments visible when a later page fails to load", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 2,
    });

    renderCommentList();
    await advanceDebounce();
    expect(screen.getByText("Comment 1")).toBeInTheDocument();

    const observer = IntersectionObserver.instances.at(-1);
    getComments.mockRejectedValueOnce("Page 2 failed");

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
    });
    await advanceDebounce();

    const errorBanner = screen.getByText("Page 2 failed");
    expect(errorBanner).toHaveClass("comment-error");
    expect(errorBanner).toBeVisible();
    expect(screen.getByText("Comment 1")).toBeInTheDocument();
  });

  test("ignores a rapid duplicate sentinel intersection before the next page resolves", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 3,
    });

    renderCommentList();
    await advanceDebounce();
    expect(screen.getByText("Comment 1")).toBeInTheDocument();

    const observer = IntersectionObserver.instances.at(-1);

    getComments.mockResolvedValueOnce({
      comments: [makeComment(2)],
      commentsCount: 3,
    });

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
      observer.callback([{ isIntersecting: true }]);
    });
    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(2);
    expect(getComments).toHaveBeenLastCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 1 }),
    );
    expect(screen.getByText("Comment 1")).toBeInTheDocument();
    expect(screen.getByText("Comment 2")).toBeInTheDocument();
  });

  test("debounces the initial fetch by 1 second", async () => {
    getComments.mockResolvedValue({ comments: [], commentsCount: 0 });

    renderCommentList();

    expect(getComments).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(999);
    });
    expect(getComments).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getComments).toHaveBeenCalledTimes(1);
  });

  test("collapses rapid triggerUpdate changes into a single debounced call", async () => {
    getComments.mockResolvedValue({ comments: [], commentsCount: 0 });

    const { rerender } = renderCommentList({ triggerUpdate: { v: 1 } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    await act(async () => {
      rerender(commentListTree({ triggerUpdate: { v: 2 } }));
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    await act(async () => {
      rerender(commentListTree({ triggerUpdate: { v: 3 } }));
    });

    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(1);
  });

  test("aborts the in-flight request when a new one supersedes it", async () => {
    getComments.mockReturnValueOnce(new Promise(() => {})); // never resolves

    const { rerender } = renderCommentList({ triggerUpdate: { v: 1 } });
    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(1);
    const firstSignal = getComments.mock.calls[0][0].signal;
    expect(firstSignal.aborted).toBe(false);

    // supersede it before it ever resolves
    getComments.mockResolvedValueOnce({ comments: [], commentsCount: 0 });
    await act(async () => {
      rerender(commentListTree({ triggerUpdate: { v: 2 } }));
    });
    await advanceDebounce();

    expect(firstSignal.aborted).toBe(true);
    expect(getComments).toHaveBeenCalledTimes(2);
  });

  test("switching articles mid-scroll fetches the new slug at offset 0, with no stray fetch at the old offset", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 2,
    });

    renderCommentListWithNav();
    await advanceDebounce();
    expect(screen.getByText("Comment 1")).toBeInTheDocument();

    const observer = IntersectionObserver.instances.at(-1);
    getComments.mockResolvedValueOnce({
      comments: [makeComment(2)],
      commentsCount: 2,
    });

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
    });
    await advanceDebounce();
    expect(screen.getByText("Comment 2")).toBeInTheDocument();

    getComments.mockClear();
    getComments.mockResolvedValue({
      comments: [makeComment(3)],
      commentsCount: 1,
    });

    fireEvent.click(screen.getByText("go to other article"));
    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(1);
    expect(getComments).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "other-slug", limit: 15, offset: 0 }),
    );
    expect(screen.getByText("Comment 3")).toBeInTheDocument();
    expect(screen.queryByText("Comment 1")).not.toBeInTheDocument();
    expect(screen.queryByText("Comment 2")).not.toBeInTheDocument();
  });

  test("refetches at offset 0 when triggerUpdate changes while scrolled past page 0", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 2,
    });

    const { rerender } = renderCommentList({ triggerUpdate: { v: 1 } });
    await advanceDebounce();
    expect(screen.getByText("Comment 1")).toBeInTheDocument();

    const observer = IntersectionObserver.instances.at(-1);
    getComments.mockResolvedValueOnce({
      comments: [makeComment(2)],
      commentsCount: 2,
    });

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
    });
    await advanceDebounce();
    expect(screen.getByText("Comment 2")).toBeInTheDocument();

    // Same slug, only triggerUpdate changes (e.g. a comment was just
    // posted/deleted) while scrolled past page 0 — this is the scenario a
    // stale page-loading-effect cleanup used to silently cancel the reset
    // effect's freshly-scheduled page-0 refetch, leaving `loading` stuck
    // true forever.
    getComments.mockClear();
    getComments.mockResolvedValue({
      comments: [makeComment(3)],
      commentsCount: 1,
    });

    await act(async () => {
      rerender(commentListTree({ triggerUpdate: { v: 2 } }));
    });
    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(1);
    expect(getComments).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 0 }),
    );
    expect(
      screen.queryByRole("status", { name: /loading/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Comment 3")).toBeInTheDocument();
    expect(screen.queryByText("Comment 1")).not.toBeInTheDocument();
    expect(screen.queryByText("Comment 2")).not.toBeInTheDocument();
  });

  test("shows a generic error when a non-aborted fetch resolves without a payload", async () => {
    getComments.mockResolvedValue(undefined);

    renderCommentList();
    await advanceDebounce();

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  test("cancels a pending fetch when the component unmounts before the debounce elapses", async () => {
    getComments.mockResolvedValue({ comments: [], commentsCount: 0 });

    const { unmount } = renderCommentList();
    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(getComments).not.toHaveBeenCalled();
  });

  test("cancels an in-flight fetch when the component unmounts before it resolves", async () => {
    getComments.mockReturnValue(new Promise(() => {}));

    const { unmount } = renderCommentList();
    await advanceDebounce();

    expect(getComments).toHaveBeenCalledTimes(1);
    const signal = getComments.mock.calls[0][0].signal;
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });
});
