<!-- seeded by Codery from template product-owner @ 0.5.0; this file is the project's own from here on -->

# Conventions

The house style for writing code in this repo: how *this* codebase does things, so the next session does them the same way instead of inventing a second way.

## Entries

Each entry is: **Rule** → **Why** → **Minimal example** → **Gotcha**. Entries arrive from the auditor noticing that a change established a convention.

### Explicit `.ts` imports in conversion code

- **Rule:** code in `lib/conversion/` and `scripts/` imports with explicit `.ts` paths, uses only erasable TypeScript (no `enum`, `namespace`, parameter properties) and writes type-only imports as `import type`.
- **Why:** Node runs `scripts/convert.ts` unbuilt, for the comparison with `transform.py` and in CI.
- **Minimal example:** `import type { Cell } from "./cell.ts";`
- **Gotcha:** a type imported as a value fails at runtime under Node's type stripping though `tsc` passes.

### Money is a `Dec`, never a float

- **Rule:** money goes through `toDecimal` (`lib/conversion/helpers.ts`) and the `Dec` helpers in `lib/conversion/decimal.ts`, and is rounded once, in `formatMoney`.
- **Why:** to match Python's `Decimal` with ROUND_HALF_UP cell for cell.
- **Minimal example:** `formatMoney(add(toDecimal(a), toDecimal(b)))`
- **Gotcha:** `toFixed`, or rounding before summing, gives a different last cent (2.675; 1.004 + 0.001).
