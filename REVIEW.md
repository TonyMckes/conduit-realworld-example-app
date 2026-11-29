# Spec review: infinite-scroll comments + debounce/abort refactor

**Verdict: PASS**

Reviewed by the `specs-reviewer` agent against `SPEC.md` and the separately-approved
debounce/AbortController refactor plan for `CommentList.jsx`. This is the final
confirmation pass (round 5) of the currently staged diff (`git diff --cached`).

## Suite status

```
cd /Users/psawan/Training/ai-training/conduit-realworld-example-app && nvm exec 22.13.0 npx vitest run
```
→ 6 files / 42 tests, all green (`backend/controllers/comments.test.js`: 7,
`frontend/src/components/CommentList/CommentList.test.jsx`: 18,
`frontend/src/services/getComments.test.js`: 5, plus 3 pre-existing files
untouched and still passing).

## Findings

1. **[low, carried forward, still unfixed]** `frontend/src/index.css` (`.comment-error`/`.spinner` rules):
   hardcoded hex colors (`#ebccd1`, `#f2dede`, `#a94442`, `#5cb85c`) instead of the
   existing `var(--danger)`/`var(--danger-light)` tokens defined in
   `frontend/src/styles.css:36-37`. Non-blocking polish item.

2. **[low, new observation]** `backend/controllers/comments.js:16-19` — the
   `Number.isInteger` + non-negative query-param validation goes slightly beyond
   SPEC.md's literal "parseInt both" instruction but is a reasonable, non-conflicting
   defensive addition. One minor gap: `limit=0` passes the `limit < 0` check and is
   accepted as-is (zero comments returned, `commentsCount` intact) — not a security
   issue, just an odd edge case reachable only via a direct/malicious API call outside
   the normal UI flow (where `LIMIT` is hardcoded to 15). Not a blocker; optionally
   reject `limit <= 0` too if desired.

3. **[informational, does not affect verdict]** `.claude/agents/test-auditor.md` is
   modified in this same staged diff, loosening its own FAIL-criteria wording. This is
   unrelated to the comments-pagination/debounce work, was not produced by this
   session's own tool calls, and should be explained or reverted before this diff is
   committed.

## Confirmed fixed, no regression

- The high-severity round-3 bug (a stale page-loading-effect cleanup silently
  cancelling a newer `scheduleFetch` call via the previously-shared, unconditional
  `cancelPending`) remains fixed via the per-call `token`/`Symbol` ownership check on
  `pendingRef`. Re-traced both the triggerUpdate-while-paginated and
  slug-change-while-paginated race scenarios against the current diff; both resolve
  correctly and are covered by dedicated regression tests ("refetches at offset 0 when
  triggerUpdate changes while scrolled past page 0", "switching articles mid-scroll
  fetches the new slug at offset 0, with no stray fetch at the old offset").
- All `rerender(...)` call sites in `CommentList.test.jsx` are now wrapped in
  `await act(async () => { rerender(...) })`, closing the effect-flush-timing
  ambiguity flagged in the prior round.
- The `!loading` empty-state guard (SPEC.md §7 render order) now has explicit test
  coverage ("shows the empty-state message...", "suppresses the empty-state
  message..."); previously flagged as a minor addition beyond SPEC.md's literal text,
  now justified by tests.

## Spot-checks (security / patterns / edge cases)

- `backend/controllers/comments.js`: `limit`/`offset` passed into Sequelize as plain
  JS numbers via the options object — no raw SQL/string interpolation, no injection
  surface. Auth posture unchanged; no `console.log` introduced.
- `frontend/src/services/getComments.js`: signature/URL-building/return value match
  SPEC.md §4; `signal` forwarding matches the approved refactor plan.
- `CommentList.jsx`: render order (error banner → cards → spinner → sentinel),
  sentinel gating on `hasMore`, and the `scheduleFetch`/debounce/AbortController
  mechanics all match SPEC.md §7 and the approved refactor plan. The
  `result === undefined` guard is correctly ordered before touching `result`,
  consistent with `errorHandler.js` resolving `undefined` (instead of throwing) for
  no-`.response`/unhandled-status errors.

## Recommendation

Commit the feature work as-is. Separately resolve or explain the
`.claude/agents/test-auditor.md` change before it goes into the same commit.

---
*Files reviewed: SPEC.md, backend/controllers/comments.js,
backend/controllers/comments.test.js, frontend/src/services/getComments.js,
frontend/src/services/getComments.test.js,
frontend/src/components/LoadingSpinner/LoadingSpinner.jsx,
frontend/src/components/LoadingSpinner/index.js, frontend/src/index.css,
frontend/src/components/CommentList/CommentList.jsx,
frontend/src/components/CommentList/CommentList.test.jsx,
frontend/src/helpers/errorHandler.js, frontend/src/styles.css,
.claude/agents/specs-reviewer.md, .claude/agents/test-auditor.md.*
