# Process

## Prompts

Plan:
```
Write a plan to change the article comments into an infinitely-scrollable list. Allow the article comments endpoint to accept limit and offset for pagination. Update the CommentList component to support infinite-scrolling with a circular indeterminate loading indicator. Set the limit to 15 comments per request. When an error occurs, show the message on an alert. The plan must list every file to change with the specific chagne in each, the verification steps (which tests and manual calls)the order of operations (write tests first based on the specs, implement backend changes next, then frontend last), and the success criteria. Do not implement anything yet. 
```

Implementation:
```
Spin up two subagents to implement the plans in SPEC.md -- one for the backend and one for the frontend; so both can be implemented simultaneously. Then, run the tests in each subagent and report back.
```

Re-Pass 1:
```
Do the ff changes for the tests:
* In frontend/src/services/getComments.test.js, update the "custom limit" test to use a limit value different from the default, check the error message returned by the model besides checking for rejection;
* For frontend/src/components/CommentList/CommentList.jsx, cover the error object fallback when handling the caught errors from getComments(); ignore the banner position as it's irrelevant (as long as it is visible to the user so use `.toBeVisible()` assertions for user-visible content); check for failures on later page loads; check for rapid duplicate sentinel triggers -- make sure the previous calls are cancelled and only the last call is honored;
* For backend/controllers/comments.js, cover non-numeric/negative limit/offset params; check that the errors caught are still sent back to the caller.
```

Re-Pass 2:
```
In frontend/src/components/CommentList/CommentList.jsx, write a plan that prevents duplicate calls by using debouncing API calls and aborting in-flight ones when a new request is incoming. There should only be one effect that listens to the slug and triggerUpdate changes to reset and refresh the comments list. Ensure that:
* the effect that loads the comments doesn't have the triggerUpdate dependency
* when a new request to fetch comments come in, abort the previous ones
* the API calls to fetch the comments are debounced by 1 second
Write tests to check the debouncing and the abort controller. 
The plan must list every file to change with the specific chagne in each, the verification steps (which tests and manual calls)the order of operations (write tests first based on the specs, implement backend changes next, then frontend last), and the success criteria. Do not implement anything yet.
```

## Caught Issue

The agent's implementation of the data fetching and with slug-based and trigger-update resetting had loose ends in terms of React Effect trigger and race conditions. Without looking at the code, I noticed the issue when the test-auditor flagged missing edge cases (branches in the API-fetch effect) that failed when written. Upon manually checking the code, I prompted for a new plan to address the race condition with the effects using the technique I knew best to address it. 

## Why orchestrated two subagents to implement both backend and frontend?

Employing two subagents to implement both backend and frontend simultaneously is efficient and possible because the specs (SPEC.md) has already laid out the changes necessary for each. Normally, we implement the backend first to layout the shape of the request and response of the API. Then, implement the frontend following the shape of the request and responses. But because the plan (SPEC.md) includes the details the frontend requires to integrate the backend and its test suite mocks the backend, we can safely use orchestrator fan-out to implement both frontend and backend in parallel.