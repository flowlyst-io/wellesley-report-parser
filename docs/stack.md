<!-- seeded by Codery from template product-owner @ 0.5.0; this file is the project's own from here on -->

# Stack

What is in use in this repo, and why each piece is here. This is the record the `SessionStart` dependency check diffs the manifest and lockfile against: a dependency named in neither this file nor an [ADR](./adr/README.md) is reported as undocumented.

**Nothing about this stack is pre-decided, on purpose.** Deciding a stack at setup, before any code exists, is mostly wrong. Entries arrive from decisions taken **in-project as the work reaches it**, through the technology gate in [`CLAUDE.md`](../CLAUDE.md#the-technology-gate): a new library, a new third-party service, or a major version bump is Tural's call, reaches him as a one-screen comparison (in refinement's round, or in a build's one batched stop), and lands as an ADR.

**Do not pre-populate this file with libraries nobody has chosen.** An entry here is a record of a decision that was made, not a plan.

---

## Decided in-project

| What | Version | Why it's here |
|---|---|---|
| `next` | 16.5.1 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `react` | 19.2.0 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `react-dom` | 19.2.0 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `xlsx` | 0.20.3 (SheetJS CDN tarball) | Reads the Excel reports in the browser. As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `jszip` | 3.10.2 | Zips the three files for one download. [ADR 0001](./adr/0001-jszip-and-vitest.md). |
| `vitest` | 4.1.12 | Tests for the conversion. [ADR 0001](./adr/0001-jszip-and-vitest.md). |
| `tailwindcss` | 4.3.5 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `@tailwindcss/postcss` | 4.3.5 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `eslint` | 9.39.5 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `eslint-config-next` | 16.5.1 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `typescript` | 5.9.3 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `@types/node` | 20.19.43 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `@types/react` | 19.3.3 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
| `@types/react-dom` | 19.3.0 | As in the WSPS parser (Tural agreed the plan, 2026-12-07). |
