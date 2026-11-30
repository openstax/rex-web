# CSS Conventions

Components are styled with plain `.css` files that sit next to the component and are imported
for their side effects (`import './Button.css';`). Theme values live in JavaScript
(`src/app/themeData.ts`) and reach CSS in two ways: as global custom properties generated into
`src/app/theme.css`, and as component-level custom properties bound from JavaScript through the
`style` prop. A Jest spec (`src/app/theme.spec.ts`) fails the unit tests, and so CI, if stylesheets
drift from the theme.

## Where things live

- `src/app/themeData.ts`: the source of truth for colors, z-indexes, page padding and breakpoints.
- `src/app/theme.ts`: re-exports that data (`theme.color`, `theme.zIndex`, `theme.breakpoints`).
  JavaScript reads the theme from here.
- `src/app/theme.css` holds the custom properties. `src/app/themeCss.ts` builds its contents and
  `script/generate-theme-css.ts` writes the file. Never edit it by hand.
- `src/index.css`: global base styles. It imports `theme.css`, so the tokens are available
  everywhere.

## Global theme tokens

Use a global token for any static color, z-index or page padding. Reference it from CSS; do not
copy the value and do not bind it from JavaScript.

```css
.modal-card {
  color: var(--color-text-default);
  z-index: calc(var(--z-index-navbar) - 1);
}
```

- A token name is the kebab-case path of the value in `themeData.ts`: `color.text.default` is
  `--color-text-default`, `zIndex.navbar` is `--z-index-navbar`, and
  `padding.page.desktop` is `--padding-page-desktop` (written in `rem`). The one exception is
  `--color-link`, which has no `-base`. Open `src/app/theme.css` to see the full list.
- The global families are `--color-*`, `--z-index-*` and `--padding-*`. Do not use those
  prefixes for component variables.
- To add or change a theme value, edit `themeData.ts` and run `yarn generate:theme-css`.
  `yarn build` regenerates it too.
- Global tokens are always defined, so they need no fallback.
- Link colors: use `var(--color-link)` in CSS, or import from
  `src/app/components/Typography/Links.constants.ts` in JavaScript.

### What the theme spec enforces

`src/app/theme.spec.ts` checks that the following hold. Checks 2 to 5 read every stylesheet
under `src/` except `src/content.css` and the generated `theme.css`.


1. `theme.css` equals what the generator produces (fix with `yarn generate:theme-css`).
2. No stylesheet writes a color literal that equals a theme color.
3. No stylesheet uses an off-palette color. A color passes if it is a translucent version of a
   theme color (the same red, green and blue with a different alpha, like `rgba(0, 0, 0, 0.2)`
   for a black theme color), or if it is listed, with a reason, in `KNOWN_OFF_PALETTE` in
   `src/test/themeColors.ts`.
4. No stylesheet reads a `--color-*`, `--z-index-*` or `--padding-*` variable that does not exist.
5. No `@media` width is within 1em of a theme breakpoint without being one (catches `74em`
   typed for `75em`). `src/test/cssMediaQueries.ts` reads both `max-width: 74em` and range syntax.

Checks 2 and 3 are locked to `src/app/theme.baseline.json`, which lists older violations by file,
selector and property. New violations fail immediately. When you remove some, run
`yarn generate:theme-baseline` so the baseline shrinks. Moving a declaration or renaming a
selector changes its baseline entry; the counts must not go up. `src/test/themeColors.ts` holds
the audit logic and `script/generate-theme-baseline.ts` writes the baseline.

## Component CSS variables from JavaScript

Bind a custom property in JavaScript only when the value depends on props, state or runtime
data: book theme colors (`theme.color.primary[bookTheme]`), highlight colors, or computed
values. CSS cannot look up a theme key dynamically, so compute it in JavaScript.

```tsx
<div
  className="book-banner"
  style={{
    '--banner-bg': colors.base,
    ...style,
  } as React.CSSProperties}
/>
```

```css
.book-banner { background: var(--banner-bg, var(--color-primary-gray-base)); }
```

- Cast the style object `as React.CSSProperties`; TypeScript rejects custom properties otherwise.
- Put your variables before `...style`, so a `style` prop passed in can override them. Take
  `className`, `style` and `...props` and pass them through.
- Give a component-local variable a fallback in `var()`, so the element still renders when a
  caller does not set it. A fallback that is a theme color must be a global token, as above;
  a literal that equals a theme color counts as a duplicate in the theme spec.
- For the cast and the `...style` merge, see `src/app/components/Typography/Headings.tsx`. Do not
  copy its binding: it passes a static theme color and uses a literal fallback, which this
  guide says to avoid.

## Conditional classes

Use the `classnames` package to build `className`. It avoids stray spaces and handles
conditions and a passed-in `className`.

```tsx
import classNames from 'classnames';

className={classNames('button', { 'button--active': isActive }, className)}
```

Use a modifier class (`button--active`) for state, not template literals or ternaries.

## Media queries

- Write `@media` at the top level of the stylesheet, around the rules it changes. Do not put
  `@media` inside a rule.

  ```css
  @media print {
    .disable-print { display: none; }
  }
  ```
- Breakpoints are fixed numbers in CSS because custom properties cannot be used inside a media
  query. The values are in `themeData.ts`: `mobileSmallBreak` 30em, `mobileMediumBreak` 50em,
  `mobileBreak` 75em, and `desktopBreak` (`mobileBreak + 0.0625`) for the min-width side.
- Write breakpoints in `em` (or `rem`; both resolve against the browser's 16px initial size in
  a media query). The page's `html { font-size: 62.5% }` does not apply there. A width in layout
  rems must be converted with `remsToEms` (`rems * 10 / 16`, in `src/app/utils.ts`).
  `128rem` of layout is `80em` in a media query, not `128em`.
- When a breakpoint is derived from a TypeScript constant, say so in a comment above the query,
  with the formula, so the next person can update both. See
  `src/app/content/components/ContentPane.css` and `src/app/content/highlights/components/cardStyles.ts`.
- For JavaScript that needs a breakpoint, use `theme.breakpoints.*` or the hooks in
  `src/app/reactUtils/mediaQueryUtils.ts` (`useMatchMobileQuery`, `useMatchMobileMediumQuery`),
  not a copy of the number.

## Importing CSS

- A component imports its own stylesheet.
- Global styles are imported once, from an app entry point: `src/index.tsx` (`content.css`,
  `index.css`) and `src/app/index.tsx` (shared components and utilities such as
  `utilities.css`).
- Do not import the same stylesheet from a second module. Do not import CSS from `theme.ts`,
  `themeData.ts` or from a module that only exports constants (for example
  `src/app/content/components/utils/disablePrint.ts`). Those modules must stay free of side
  effects so tests and the generator can load them.
- `src/content.css` is built from `generic-styles/` (LESS) by `yarn build:css`. It is excluded
  from these rules, the theme spec and stylelint.

## Pitfalls

- Hand-copying a theme value into CSS fails the theme spec. Use the token.
- Declaring your own `--color-*` token in a stylesheet creates a second source of truth. Add the
  value to `themeData.ts` instead. Editing `theme.css` directly fails the spec.
- Removing a JavaScript binding in favour of a global token changes the cascade: a rule that set
  the variable on an ancestor used to lose to the inline style and now applies. Search for the
  variable name first.

The `styled-components` package is no longer a dependency; do not add it. The one trace is
`src/app/components/DynamicContentStyles.tsx`, which scopes book CSS with `stylis` using the
options styled-components v4 used, so the output stays the same.
