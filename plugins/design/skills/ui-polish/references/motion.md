# Motion

Motion explains a change: where something came from, what the press did, what replaced what. It
never decorates something the user sees all day.

## Whether to animate

| How often the user sees it | Decision |
|---|---|
| Many times an hour, or from a keyboard shortcut | No animation |
| Several times an hour (hover, list navigation) | A color or opacity change at most |
| Now and then (dialog, drawer, toast, dropdown) | A short transition |
| Rarely (first run, a success worth celebrating) | Room for a moment of delight |

If the only reason is "it looks nice" and the user sees it often, remove it.

## Easing

- Entering, appearing, answering a press: ease-out, so the movement starts at once.
  `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- Moving across the screen: ease-in-out. `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
- Constant motion (progress, a spinner): linear.
- Never ease-in for interface motion: it starts slowly exactly where the user is looking.

## Duration

| Element | Duration |
|---|---|
| Press feedback | 100 to 160ms |
| Tooltip, small popover | 125 to 200ms |
| Dropdown, select | 150 to 250ms |
| Dialog, drawer, sheet | 200 to 400ms |

Leaving is faster than arriving, about two thirds of the time. Interface motion stays under
300ms except dialogs and drawers. Stagger a list by 30 to 50ms per item, at most a few items.

## Details that make it feel right

- Pressable elements scale to 0.97 on `:active`, with a 160ms ease-out transition.
- Nothing grows from `scale(0)`: start at 0.95 with opacity 0.
- Popovers and menus grow from their trigger (`transform-origin` at the trigger); dialogs grow
  from the center.
- Interface states use CSS transitions, which can be interrupted; keyframes restart from the
  beginning. A new state always sets its final value; never rely on an animation's end event.
- The first tooltip waits about 400ms before it appears; after it, the next ones appear without
  delay or animation.
- Hover motion moves a child, never the hovered element itself, or its edge slides out from
  under the pointer and flickers.
- An SVG part rotates or scales around its own center when the transform sits on a `<g>` with
  `transform-box: fill-box; transform-origin: center`.
- Layout properties (`width`, `height`, `top`, `margin`) never animate. `transform` and `opacity`
  are the default; a short, bounded `filter` or `clip-path` is fine. Nothing fades to below 0.2
  and stays there. Input is never blocked while something animates.

## Reduced motion

Under `prefers-reduced-motion: reduce`, remove movement (translate, scale, parallax, scrolling
smoothly) and keep short opacity and color changes that explain a state. Never switch every
transition off with one global rule: feedback that a press worked is still needed.
