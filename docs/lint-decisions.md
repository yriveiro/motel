# Lint decisions

`biome.json` holds the formatter, linter and import organizer that `bun run check`
and CI use. Two groups of rules are configured per path, with the reasoning here
so a future change does not rediscover it.

## `src/ui/**`: terminal primitives, not DOM

`src/ui` renders with OpenTUI (`box`, `TextLine`, `span`). Those components have
no DOM role, focus model or keyboard activation. The React DOM a11y rules and the
array-index key rule therefore do not describe this tree:

- `a11y/*` is off. A terminal row is not a button, and `tabIndex` has no meaning.
- `suspicious/noArrayIndexKey` is off. Text lines, blank filler rows and ANSI
  segments are rebuilt wholesale per frame. Their position is their identity, so
  a content key would be less stable, not more.
- `correctness/useExhaustiveDependencies` is off. The TUI effects intentionally
  use store atoms and refs as re-run triggers; the hook bodies read them through
  refs.
- `suspicious/noControlCharactersInRegex` is off. `useKeyboardNav` parses the
  control characters that terminal key events actually contain.

## `web/src/components/Waterfall.tsx`: a keyboard-driven canvas

The waterfall is one focusable application region. Arrow keys and `j`/`k` move
the selection, the wheel zooms and pans, and the axis drags to pan. The rendered
rows are absolutely positioned mouse targets in a virtualized grid, not table
rows. The five `a11y` rules that model DOM controls are off for this file. The
focus target, aria label and key handling live on the container, and adding a tab
stop per virtual row would be worse for keyboard users.

Everything else runs these rules at `error`.
