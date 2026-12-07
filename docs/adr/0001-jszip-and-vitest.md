# 0001. ZIP Download And Vitest

- **Status**: Accepted
- **Date**: 2026-12-07

## Context

Issue #1 asked for a parser that turns the three Munis reports into three Budget Tracker import files, in the browser. Two choices needed Tural's word, because each adds a library: a ZIP download of the three files (Decided #3), and a test framework to port the conversion's test cases (Decided #4).

## Decision

We add `jszip` so the three files can download as one ZIP, as in the WSPS parser. Tural: "lets have zip too".

We add `vitest` as the test framework, to port the cases in `test_transform.py` and run them in CI with `npm test`. Tural: "sure".

## Consequences

- The results screen offers each file on its own and all three as one ZIP.
- The test command becomes `npm run lint && npm test && npm run build`, and CI runs `npm test`. A run that collects zero tests fails.
- Vitest 4 is used, not 5. Vitest 5 asks for `@types/node` 22 or newer, and this project keeps `@types/node` 20 as in the WSPS parser.
- No other library comes with these two. CSV is written by hand, and money uses a small in-house decimal type.

## Alternatives considered

No comparison table was made. In refinement each choice was shown to Tural as a one-line recommendation:

- `jszip`, as in the WSPS parser, or no ZIP and three separate downloads. He chose the ZIP.
- Vitest to port `test_transform.py`, or no tests. He chose Vitest.

He said yes to both, so no larger table exists.
