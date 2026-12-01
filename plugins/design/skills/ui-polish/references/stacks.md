# The stack's own way to fix it

The checklist says what must be true; this file says how each stack makes it true, so a fix uses
the platform's own tools instead of a hand-made workaround. API names were checked in November
2026; when the project pins an older version, check that version's docs before relying on one.

## Web, any framework

- Keep the browser's semantics: real `button`, `a href`, `label` and form elements under any
  component library. A component that renders a `div` with a click handler is the bug, not the
  missing `role`.
- Every framework's own animation layer still needs `prefers-reduced-motion`; none turns motion
  off for you.
- Every `img` gets `width` and `height` (or an `aspect-ratio`), so the page does not jump while it
  loads, and an `alt`: words for a meaningful image, `alt=""` for decoration.

## Tailwind CSS

- Focus: `focus-visible:ring-2 focus-visible:ring-offset-2` with a token color. Hide the outline
  with `outline-hidden` in Tailwind 4 (`outline-none` in Tailwind 3), which keeps a transparent
  outline for high contrast mode; Tailwind 4's `outline-none` removes it.
- Motion: `motion-safe:` for movement, `motion-reduce:transition-none` or
  `motion-reduce:animate-none` for what must stop.
- `dark:` variants from the same tokens, `tabular-nums`, `text-balance`, `sr-only` for text that
  only assistive technology needs.
- Raw colors such as `bg-[#7c3aed]` in components become theme tokens.

## React and Next.js

- Labels: `htmlFor` with an id from `useId()`, never a hard-coded id in a reusable component.
- Focus after something opens or a step changes: a `ref` and `.focus()`; return focus on close.
- Next.js: `next/image` with `width` and `height`, or `fill` with `sizes`, so nothing jumps;
  `next/font` for self-hosted fonts without layout shift; `next/link` for navigation;
  `<html lang>` set in the root layout.

## shadcn/ui and Radix

- The primitives already handle focus traps, Escape and ARIA; keep them instead of rebuilding.
- Every dialog has a title; when it should not be seen, wrap it in a visually hidden element
  rather than leaving it out.
- `asChild` hands behavior to the child, so the child must be a real interactive element.
- Colors come from the CSS variables in the global stylesheet, in both themes.

## Vue and Nuxt

- Label ids from `useId()` (Vue 3.5 and newer); `v-bind` for `aria-*` that changes.
- `<Transition>` does not skip motion by itself: check `prefers-reduced-motion` in its classes.
- Nuxt: `<NuxtImg>` (the `@nuxt/image` module) with dimensions, `useHead` for `lang` and the
  title.

## Svelte

- Keep the compiler's accessibility warnings on and fix them; do not silence them.
- `transition:` and `animate:` respect reduced motion only when you ask: `prefersReducedMotion`
  from `svelte/motion` (Svelte 5) or a `matchMedia` check.

## Angular

- The CDK's `a11y` package: `cdkTrapFocus` in dialogs, `LiveAnnouncer` for status messages,
  `FocusMonitor` for focus styles.
- `NgOptimizedImage` (`ngSrc` with `width` and `height`) for images.
- Bind changing ARIA with `[attr.aria-label]`.

## Ionic

- Icon-only `ion-button` gets an `aria-label`; every `ion-input` and `ion-select` gets its
  `label`.
- Dark mode through Ionic's dark palette and its CSS variables, not overrides per component; check
  the theming docs of the version in use for how the palette is loaded.

## Server-rendered pages (Laravel Blade, Symfony Twig)

- After a failed submit, the form comes back with every value (`old()` in Blade; Symfony forms
  keep the submitted data) and each error next to its field (`@error` in Blade,
  `form_errors(form.field)` in Twig).
- `<html lang>` from the app's locale, the CSRF token kept, assets through the project's Vite or
  AssetMapper setup.

## SwiftUI (iOS and macOS)

- Text styles (`.font(.body)`, `.headline`) instead of fixed sizes, so Dynamic Type works; sizes
  that must grow with it use `@ScaledMetric`.
- `Button` instead of `.onTapGesture` on a view; icon-only buttons get `.accessibilityLabel`;
  hit areas of at least 44 points with `.frame` and `.contentShape`.
- `@Environment(\.accessibilityReduceMotion)` to drop movement; colors from the asset catalog or
  semantic colors (`.primary`, `.secondary`) so dark mode follows.
- `.monospacedDigit()` for numbers that update; on macOS, `.help()` for tooltips and keyboard
  focus that reaches every control.

## Jetpack Compose (Android)

- `contentDescription` on images and icons, `null` for decorative ones; `Modifier.semantics` for
  custom elements, and `role` on `clickable`.
- Touch targets of at least 48dp: Material 3 components do it, custom ones use
  `Modifier.minimumInteractiveComponentSize()`.
- Colors from `MaterialTheme.colorScheme` with a dark scheme; text in `sp` so font scaling works.

## Flutter

- `Semantics` for custom widgets; `IconButton` with a `tooltip`, which is also its label.
- `MediaQuery.disableAnimationsOf(context)` to skip motion; text scaling through
  `MediaQuery.textScalerOf(context)`, never clamped to 1.
- A light and a dark `ThemeData` from one `ColorScheme`; tap targets padded to 48 pixels;
  `FontFeature.tabularFigures()` for numbers.

## React Native

- `accessibilityLabel` and `accessibilityRole` (or the newer `aria-label` and `role` props);
  `hitSlop` to enlarge small targets.
- `Pressable` with a visible pressed state; `AccessibilityInfo.isReduceMotionEnabled()` before
  animating.
- `useColorScheme()` for dark mode; keep `allowFontScaling` on; `fontVariant: ['tabular-nums']`.

## Other stacks

Apply the checklist with the platform's own accessibility names: `AutomationProperties.Name` in
WPF, WinUI and Avalonia, `accessibleText` in JavaFX, `setAccessibleName` in Qt. A Three.js or
canvas scene needs a text alternative next to it and pauses under reduced motion.
