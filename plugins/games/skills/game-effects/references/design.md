# How an effect reads

Contents: outline, layers, color and value, time, texture, questions to the picture, what to take
away. Values marked "starting value" come from practice; tune them in the game.

## Outline first

| It says | Outline | Trap |
|---|---|---|
| landed here | star with uneven points | even points look like an icon |
| cut through here | sickle, thin to both ends | a full ring has no direction |
| this much area | ring or disc with a clear edge | an edge that is not the real reach |
| it blew up | lumpy ball, ring, pieces flying out | only glow: no body, no outline |
| you gained this | closed ring, small things rising | pieces flying outward look like damage |
| this body has weight | low puffs against the motion | puffs as tall as the figure |

Direction needs its own layer, such as streaks along the blow. A flat effect on the ground is
squeezed by the camera: from 25 degrees above, a circle is drawn at less than half its height. Give
it a standing part too. Two results, such as hit and block, differ in outline or motion, never in
color alone.

## Layers and their jobs

Starting values. "Gone" means the last particle has died.

| Effect | Layers, back to front | Gone after |
|---|---|---|
| Hit | dark star, bright star, 4 to 8 streaks along the blow | 0.3 to 0.5 s |
| Slash | dark wide wake, bright narrow edge | 0.2 to 0.4 s |
| Explosion | smoke, ring, body, pieces, one flash | 1.5 to 3 s |
| Pickup | rim, ring, 5 to 10 sparkles upward | 0.4 to 0.6 s |
| Dust | dark low cloud, light matte puffs, small ones running ahead | 0.3 to 0.6 s |

- Auras and other lasting effects: entry, loop, exit, and only a few particles. Give each character
  an own outline, or all auras look the same.
- What starts together and ends together reads as one blot. Let the flash end first, then the body,
  then pieces and smoke.

## Color and value

- At most five colors, from the game's palette: a nearly white core, the main color, a neighbor, a
  dark one. Energy is saturated, dust and debris are matte and take the light of the scene.
- Plan in gray: body in middle values, the brightest only at the impact.
- The color runs from light to dark over the life. That alone gives a flat puff depth.
- Dust in the color of the ground is not seen. Light puffs on a dark cloud read on every ground.

## Time

- Out fast, then braking. Never linear: size grows most in the first quarter, drag takes the speed.
- After the top, light only falls. The area may still grow while the flash is long gone.
- Let shapes shrink or be eaten up. A large shape that only turns transparent looks like a fault.
- A wind-up, when the attack has one, is calmer and darker than the impact.

## Texture

- Drawn matter (smoke, star, splinters) is uneven with a clear edge. Light is round and soft.
- White on transparent, and white under the transparent pixels too. Dark ones there give a dark
  line.
- Dissolve instead of fading: noise times a limit that rises with time eats holes into the shape.
  The `smoke` sheet does it from its fifth picture on.
- A flipbook is largest after about a third and then falls apart. Its first picture reads alone.
- Each cell keeps an empty rim. Engines draw smaller versions of the sheet, which mix neighbors.

## Questions to the picture

Answer each with yes or no and the column you saw it in:

1. Outline row at 0.1 s: would a stranger say what happened, and in which direction?
2. Player's rows: is it visible on dark, light and busy ground? Is the figure still visible?
3. At 0.1 s: does the middle have a shape, or is it a white spot?
4. In the third column: is there still a body, or only crumbs?
5. Does the edge lie on the area the rules use? Draw that area once as a line.
6. Is the last column empty?
7. Ten at once, several seeds: still shapes, or a white surface?

Your eye is weak on small pictures. When the player's rows are hard to judge, open the page, choose
the ground and enlarge.

## When it is too much

It is, when it hides an enemy, the aim or the result; stays longer than its news is worth; looks
more dangerous than it is; or something common looks as large as something rare. Then, in this
order: shorter, smaller, paler, fewer layers.
