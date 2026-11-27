import axios from "axios";
import getComments from "./getComments";

vi.mock("axios", () => ({ default: vi.fn() }));

describe("getComments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("requests the first page with the default limit and offset", async () => {
    axios.mockResolvedValue({ data: { comments: [], commentsCount: 0 } });

    await getComments({ slug: "test-slug" });

    expect(axios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "api/articles/test-slug/comments?limit=15&&offset=0",
      }),
    );
  });

  test("requests a custom page using the given limit and offset", async () => {
    axios.mockResolvedValue({ data: { comments: [], commentsCount: 0 } });

    await getComments({ slug: "test-slug", limit: 15, offset: 2 });

    expect(axios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "api/articles/test-slug/comments?limit=15&&offset=2",
      }),
    );
  });

  test("resolves with the full response payload, not just the comments array", async () => {
    const payload = { comments: [{ id: 1 }], commentsCount: 1 };
    axios.mockResolvedValue({ data: payload });

    await expect(getComments({ slug: "test-slug" })).resolves.toEqual(payload);
  });

  test("propagates the handled error on a failed request", async () => {
    axios.mockRejectedValue({ response: new Response(null, { status: 404 }) });

    await expect(getComments({ slug: "test-slug" })).rejects.toBeTruthy();
  });
});
