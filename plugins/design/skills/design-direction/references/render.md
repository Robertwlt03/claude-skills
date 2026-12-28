# Rendered pictures and light

First ask `page-types.md` whether this page wants 3D at all: shops, food, places and people want
photographs, comics want drawings. Where 3D is right, real light separates a made picture from a
default one. Use the best tool that is there, and say in one line which one it was.

## Which tool

1. **Blender**, when it is installed or the user agrees to it. Check first: `blender --version`, on
   a Mac also `/Applications/Blender.app/Contents/MacOS/Blender`. It is free, and pictures made
   with it belong to the user. When it is missing, ask once, with source and size ("Blender from
   blender.org, about 360 MB, free: shall I install it?"), and never install it unasked.
2. **three.js**, when the user says no, or when the visitor turns or plays with the object live.
   Give it the same care: a low warm key, a cool fill, lamps that glow, soft shadows, an
   environment map, ACES or AgX tone mapping.
3. **Photographs** (`photos.md`), for people, food and real places. A rendered person looks wrong.
4. **An image generator** the user already has, for a mood or a material. Never for a product as it
   really is.

One page, one kind of picture. Where a mix is needed, Blender makes the first screen and the stills,
three.js only the part that is played with, photographs the people. Take the same model and the same
colors for all of them; a three.js scene exports its geometry, and Blender lights it again.

## Light first

Light does more than detail. Decide the hour and the place before the materials.

- **Three lights with a job:** a key from one side, low and warm or hard and white; a rim from
  behind in the opposite color, so the subject stands off the ground; a weak fill. Never light
  from the camera.
- **Something in the picture shines itself:** a window, a lamp, a tube, a screen. A few small warm
  lights make a dark scene alive.
- **A sky that reflects:** a gradient from a warm horizon to a cool top gives water, metal and
  lacquer something to mirror. A plain gray world makes them dead.
- **Nothing is clean:** grain in the roughness, soft edges on every box (bevel), color that drifts
  slowly, dust or wear where hands touch.
- **A camera with a lens:** 35 to 50 mm, focus on the one thing that matters, the rest a little
  soft.
- Large helper lights show up as squares in water and metal: hide them from reflections
  (`visible_glossy = False`).

## From model to photograph

"More realistic" names nothing. Go down this list, stop at the first point that is wrong, name the
missing detail and where it goes, fix it, render again:

1. **Proportion and pose.** Build in real measurements (a jar is 7 cm wide, a plate 45 cm) and
   compare with a photograph. No material saves a wrong shape.
2. **Edges and dents.** Every edge has a bevel, every large face bends a little.
3. **Surface.** Two or three scales of noise in color, height and roughness, never one flat color.
4. **Many, all different.** Grains, leaves, crumbs, stones: size, turn and color vary.
5. **Contact.** Things press into what they lie on, throw soft shadows, and never cut through each
   other.
6. **Light inside.** Skin, wax, leaves, dough and fruit let some light in.
7. **Reflection.** A sky or a large soft lamp to mirror; wet ground under wet things.
8. **Air and lens.** Haze in the distance, a little blur, then the color grade. Last, never first.

- **Glass:** a wall with thickness and a rounded rim, normals outward, 24 or more bounces, a bright
  ground behind it.
- **Product colors** that must match the page: view transform "Khronos PBR Neutral". AgX for places.
- **A lens for objects:** 70 to 100 mm or orthographic. A wide lens makes products look like toys.

## Settings that worked

Cycles, 64 to 128 samples for stills and 24 to 32 for a loop, denoising on, AgX with the look
"AgX - Punchy", a fixed seed. Build the scene in one Python script with parameters for size,
samples, camera, light and frame, so every picture comes from the same world:

```bash
blender -b -P scene.py -- shot=hero light=dusk w=1920 h=1080 samples=96 out=hero.png
```

Try at 960 pixels and 32 samples until light and framing are right; only then render large. The
very first run on a Mac compiles for a minute or two.

- **Parts for a page that builds something** (plates on a bar, toppings on a dish): one orthographic
  camera, transparent film, one picture per part. A step along the object is then a fixed step on
  the page, and a script can stack them.
- **Before and after:** the same camera for every state, so only the change is seen.
- **Light that changes** (dusk falls, a lamp dims): put each source in its own light group, render
  once, and mix the groups afterwards. Ten brightness steps then cost one render.
- **A product on the page's own color:** transparent film, the shadow as its own picture with alpha.
  It must reach zero before the picture's border, or a pale rectangle shows; check on the real page.

## Go easy on the computer

Rendering heats a laptop until other programs suffer. One render at a time, never next to another
heavy job (two at once also run out of graphics memory), with a rest after each picture at least as
long as the picture took. Say beforehand how long it will take. `scripts/render-queue.sh` does this
and picks up where it stopped:

```bash
printf 'hero.png\tblender -b -P scene.py -- shot=hero out=hero.png\n' >> jobs.txt
bash <this skill's folder>/scripts/render-queue.sh jobs.txt
```

A laptop without a fan passes 100 °C within minutes while the system reports no heat. Give it
single pictures only and offer to run a series on a computer with a fan.

## On the page

- The still is the page's picture (WebP, up to about 250 KB); the loop fades in over it on wide
  screens. Three to six seconds, no sound, `muted loop playsinline`, H.264 with `-pix_fmt yuv420p
  -movflags +faststart`, up to about 2.5 MB. The still is a frame of the same shot.
- For a loop that closes, move everything on circles: `sin` and `cos` of the frame, whole turns
  only. Never animate noise by time alone.
- What moves is what would move there: water, a flag, steam, dust in the light. The subject and the
  words stand still.
- A pause button on the picture, no loop with reduced motion or data saving, and it stops when it
  is out of view.
- Another crop for phones, rendered closer, not cut from the wide one.
- Zoom into every render at full size: steps along an edge, objects that float or sink, a pattern
  that repeats, light that leaks under a wall.
