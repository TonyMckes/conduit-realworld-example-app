import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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
});

function renderCommentList(props = {}) {
  return render(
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

    expect(getComments).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 0 }),
    );
    expect(screen.getByRole("status", { name: /loading/i })).toBeInTheDocument();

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

    await screen.findByText("Comment 1");

    expect(IntersectionObserver.instances.length).toBeGreaterThan(0);
    const observer = IntersectionObserver.instances.at(-1);

    getComments.mockResolvedValueOnce({
      comments: [makeComment(2)],
      commentsCount: 2,
    });

    await act(async () => {
      observer.callback([{ isIntersecting: true }]);
    });

    expect(getComments).toHaveBeenLastCalledWith(
      expect.objectContaining({ slug: "test-slug", limit: 15, offset: 1 }),
    );
    expect(screen.getByText("Comment 1")).toBeInTheDocument();
    expect(await screen.findByText("Comment 2")).toBeInTheDocument();
  });

  test("stops rendering the sentinel once every comment has been loaded", async () => {
    getComments.mockResolvedValueOnce({
      comments: [makeComment(1)],
      commentsCount: 1,
    });

    renderCommentList();

    await screen.findByText("Comment 1");

    expect(screen.queryByTestId("comments-sentinel")).not.toBeInTheDocument();
  });

  test("shows a bordered error banner above the list when a page fails to load", async () => {
    getComments.mockRejectedValue("Something went wrong");

    renderCommentList();

    const errorBanner = await screen.findByText("Something went wrong");
    expect(errorBanner).toHaveClass("comment-error");
  });
});
