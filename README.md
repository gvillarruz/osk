# Tansy & the Night Ferry

A 3D story-adventure in three.js. A field last summer, seven chapters over one night, a valley with the life drunk out of it, a sunrise that brings it back,
a wet Tuesday, an autumn field, then free roam.
No build step and nothing to install except a browser. It needs an internet connection
the first time, because three.js and the fonts load from public CDNs.

## Play it

ES modules need a web server, so opening `index.html` straight from disk will not work.
With Python 3 installed, run this in this folder:

    python3 serve.py

Then open http://localhost:8000

## Review cutscenes

Choose **Cutscenes** on the title screen or in the pause menu, or open
[the scene list](http://localhost:8000/?scene=all). All seven chapters are
available immediately. Selecting a scene leaves the current game session.
Review uses a temporary copy of your story progress and returns to the title
screen when you exit. Your saved chapter and collected items stay unchanged.

Search by title or filter by chapter. **Play all** starts at the beginning.
To start partway through, choose a scene and turn on **Autoplay**. Lines
advance on their own. Tap a line to reveal or advance it sooner. On small
screens, open the **…** menu for playback speed, autoplay and the scene link.

Open **Collision report** in the playback controls or the **…** menu.
Play through a shot, then use **Copy report** to share the scene, time range,
actors, and peak overlap in millimetres. **Clear** starts a fresh review.
The log keeps the latest 250 incidents across scenes in this tab. Reloading
clears it. Nothing is uploaded automatically.

The monitor observes the finished poses without changing the animation, riders,
or camera. It checks Osk against Morrow each step and samples hands, forearms,
nearby characters and the cape at up to 20 Hz. Overlaps greater than 2 mm on
these simplified shapes are leads for visual review. Consecutive samples are
grouped, and times are seconds of scene playback at 1×, including dialogue.
Seeking, skipping and black frames are excluded. The same log is available
during story playback at `window.__game.collisions.records`.

| Shortcut | Action |
|---|---|
| ← / → | Previous / next scene |
| Space | Pause or resume |
| . | Pause and advance 1/30 second |
| R | Replay the scene |
| Esc | Open or close the scene list |

Use the link icon when reporting an issue, for example
[the rescue hug](http://localhost:8000/?scene=rescue). A direct jump
rebuilds the scene from the chapter script. Travel, puzzles and interactive
prompts are bypassed. Details that depend on the path you took through
the game can differ from a live playthrough.

## Character motion checks

With the game server running, open http://localhost:8000/tests/ in a browser.
The page runs the character rigs independently of story progress. Expand each
result for the frame count and contact measurements. The new rig tests use
metres for world distances unless a field ends in `Mm` (millimetres).
The collision report in the player always uses millimetres. The checks compare
animated vertices with the rigs' collision surfaces, so also watch the
silhouettes, hair and fabric in the game.
The tests cover the hairline, arm motion, a deliberately obstructed reach,
embraces, bowls, rainwater and props. The lighthouse checks also compare
the shared edges and grain on each landing, inspect the glow texture and
render the new effects in an offline stereo mix.

For a close look at the hands, watch [the twirl](http://localhost:8000/?scene=twirl)
until Tansy stands. Her wrists should leave her knees before her legs extend.
In [the hollow](http://localhost:8000/?scene=secret), follow the left hand
from her knee to Osk’s nose. In [the rain dance](http://localhost:8000/?scene=rain-dance),
check the joined hands before the splash and again after the dance. The
contact tests run these movements at 20, 30 and 60 fps. The hair response
test also covers 120 fps and sudden scene changes.

For a quick visual check, pause on a dialogue line and watch the mouth
settle when the text finishes. The timing follows the text reveal. Then try
[the first thorn](http://localhost:8000/?scene=thorn-tail),
[the daisy](http://localhost:8000/?scene=last-daisy),
[the sunrise](http://localhost:8000/?scene=daybreak),
[the quilt shuffle](http://localhost:8000/?scene=stay) and
[the wingtip visit](http://localhost:8000/?scene=rays).
The tests exercise the braced tail, wrist clearance, the rising knees,
both riders’ releases and the wingtip during a bank.

In [the last valley flight](http://localhost:8000/?scene=breakfast), follow
the opening flowers from the arch to the far bank. Try this in portrait
and landscape. Look for a clear gap between Morrow’s fins and Osk’s wings
as they fly side by side. In [the sky ray scene](http://localhost:8000/?scene=rays),
listen for Osk’s answer just before Juniper draws attention to it.

To check every scene entry, open a fresh [scene list](http://localhost:8000/?scene=all)
and run the following in the browser console. It checks the opening of each
scene and verifies that the original save is restored on exit. It also
checks the mill house approach, the shared daisy grip, the claps, both
palms on Osk’s nose and the lotus takeoff. Later checks include hull
clearance, the five bell strikes, the seated lean and the ferry lights.

    await (await import('./tests/review.js')).testReview()

For the longer scenery test, run the following on a fresh review page.
It advances each scene through the last camera move without rendering
the intermediate frames. It also checks shot transitions, shadow positions,
and the handover from fixed views to long flights.

    await (await import('./tests/review.js')).testReview({ full: true })

For a WebGL check, open the scene list and run the following. It holds
the cloud field still while shifting the camera grid across 20 frames.
It checks for gaps between grid levels and unwanted brightness changes.

    (await import('./tests/clouds.js')).testClouds(window.__game.gfx.r)

## Controls

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Move | WASD or arrows | Left stick | Left thumb |
| Look | Mouse (click the game first) | Right stick | Drag the right side |
| Jump, glide | Space (hold to glide) | A | Jump |
| Use, talk, ride | E | X | Act |
| Throw light, on Osk's back | Click, or E | X | Tap, or Light |
| Crouch | C | B | Duck |
| Run, swim faster | Shift | RT | Push the stick further |
| Whistle, ring the bell, call Osk | Q | Y | Call |
| Skip a scene | Hold X | Hold View | Tap Skip scene |

Tansy finds her red umbrella by the door at home. From then on, press jump again in the air to float.
On the pond, jump into the bright ribbons of wind and they carry you; lean with the movement controls
to catch the rain-lights. Missing one never drops you out of the wind.

In the storm you ride Morrow down the flood. Steer between the river lamps to light them, leap the driftwood and
glide over the reefs. A knock costs a little speed and nothing else: miss a leap and Morrow hops over by herself,
and nothing sends you back. Out at sea, swim away from any wave that is about to break. Then it's
through the inside of a wave, round the giant whirlpool, and home with the greatest wave of all behind you.
Her eyes are headlights, and they turn where she turns. In the air she steers gently and straightens up by herself.
In free roam you steer her yourself, with Juniper in the seat behind if she's near. Holding run makes her skip across the water, and she can glide there too.
From chapter four on, Osk can curl up in the air (Crouch) and roll through thorns and rings of wind, and Tansy can throw
seeds of light (Use) at whatever is marked. Everything in the sky is done from his back.
Flying with Osk, he leans gently toward the next ring; the menu can switch that help off.

The menu has chapter select, picture quality, volume, look speed, inverted flight, flying help,
and "Play my own music file", which plays a file from your device in place of the score.

Stand still near a clover hare and it may come over; press use to say hello.

On a phone, upright or sideways, the picture is drawn sharper and richer, and the camera in scenes turns and widens
so that whoever is speaking stays in view.

If the game runs slowly it softens the picture a little at a time. It also drops to a lighter
quality setting, unless you have picked one yourself in the menu.

## The story

Tansy and Juniper share a three-note whistle: whoever is lost whistles, and the other always
answers. Gran's rule is the other half of it: when somebody's lost, put a light on. That is why Tansy
lights every lantern she meets. The sky lanterns are for the lost moths, the river lamps show Morrow the way
and tell Juniper that help is coming, and the lighthouse is for everyone still out at sea.

Last summer Juniper ran everywhere, laughing, with her arms out. This summer she doesn't. Nothing bad has happened, she has just
lost the feeling, and she is hiding it. Tansy notices, and tries all day and all night to fix her. That is what the
quarrel, the storm and the rescue are about, and by the end of it Tansy has none left herself.

Nobody in the game ever says so. It shows in how the two of them move and in their faces, in the colour of the world near
Tansy, and in the music, which loses one instrument at a time until there is only wind.

The First Moth is what happens to somebody who goes on feeling like that all alone. It is the oldest moth there is, and it keeps
swallowing lights and never feels any of them. Its cold shadow passes just after one of the girls has felt by herself. It isn't
beaten, and it isn't fixed either. Tansy sits down beside it.

By then it has grown so strong that it drinks the life out of the whole valley: the colour, the leaves, the grass, the
flowers, the lake. What is left is cracked, grey and silent, and the sisters have to walk across it to the only flower still
standing. It stays like that through everything that follows. The lights go home first, in the dark. Then the sun comes up, and
the valley comes back from that one daisy outwards: grass, then trees, then the lake and its lotus flowers, the mill, and Gran.

Scene 70, “The day in lights”, brings back three moments in moving points of light — giving Juniper the daisy,
touching Osk’s nose and sitting together by the sea. The game stores depth, colour and
motion only in your browser. Direct review and missing recordings use 3D captures of
those same scenes included with the game.

It doesn't end with everything mended. Some mornings are still wet Tuesdays, and somebody sits down on the bed.

## Chapters

1. A New Home: a chase through last summer's field, then the mill house now: spiders to stamp on, Gran's note, a red umbrella, and Juniper to cheer up
2. The Forest Guardian: golden woods, the sprouts, holding out a hand to Osk, and a long ride on his back through the oldest trees
3. Dancing in the Rain: lily pads that burst into lotus flowers when you bounce on them, four winds to ride, the great lotus and a dance
4. Above the Clouds: breaking thorns off the sky lanterns, the quarrel, and what comes up out of the clouds
5. The Midnight Rescue: alone in the storm, a wild ride down the flood on Morrow, finding Juniper, and sitting down next to her
6. The Light Returns: soup by Gran's stove and the winter she never talks about, relighting the lighthouse, bringing the moths in, and the one that is still out there
7. The First Moth: it drinks the valley grey, the last daisy, the knots in its wings, the dark inside it, the last flight, the sunrise that brings everything back, one wet Tuesday, the big field in autumn, flying nowhere in particular over all of it, and over the clouds with the sky rays
8. Free roam: 24 wish-moths, Osk and Morrow to ride, any sky you like, and a visitor on moonlit nights

## Where things are

| File | What it does |
|---|---|
| `src/chapters.js` | The story, scene by scene |
| `src/stage.js` | Which colours, flowers and landmarks each chapter shows |
| `src/sky.js` | Light, fog, painted clouds and sky palettes |
| `src/terrain.js`, `src/flora.js` | Valley, grass, flower fields, trees |
| `src/buildings.js`, `src/scenery.js` | House, bridge, lighthouse, arches, lanterns |
| `src/room.js` | Furniture, fabrics and pictures inside the mill house |
| `src/lamp.js` | The lighthouse lamp room and its great lens |
| `src/people.js` | Tansy, Juniper and Gran, modelled and painted after the concept paintings (flat colour, one crisp shadow, brown ink lines): faces, clothes, poses, gestures |
| `src/hair.js` | Their hair, built from curved tapering clumps with ink strokes that follow the flow |
| `src/cloth.js` | Painted fabrics: folds drawn in ink, seams, trims, lace, and the woven cloth indoors |
| `src/osk.js` | Osk, with his moods |
| `src/creatures.js` | Morrow the Night Ferry, sprouts, moths |
| `src/newt.js` | Steering Morrow: swimming, leaping, skipping, wake and splashes |
| `src/river.js` | The storm ride: its route, lamps, rocks, breaking waves, whirlpool and chase |
| `src/swell.js` | The storm sea: rolling hills of water and the giant whirlpool |
| `src/ripple.js` | Ripples and lacy foam, shared by the lake, the sea, the waves and the wake |
| `src/wild.js` | The clover hares you can greet, and the duck family on the lake |
| `src/fish.js` | The pond carp: how they are built, swim, gather and leap |
| `src/claw.js` | The great waves that rear, curl and break with claws of foam |
| `src/wind.js` | The winds you can see and ride with the umbrella |
| `src/pond.js` | Lily pads, flowers, and the bounce score |
| `src/skyray.js` | The sky rays and how each one lives |
| `src/course.js` | The rings: path, lights, arrows and flying help |
| `src/relief.js` | Real depth in stone, bark, tiles, planks and ground |
| `src/cabin.js` | Morrow's little glass cockpit: two seats, a windscreen of fins, and the horn the lantern hangs on |
| `src/firstmoth.js` | The First Moth, dark and lit: wings, fur, eyes, smoke and shadow |
| `src/aloft.js` | Chapter four in the air: thorns, sky lanterns, snuffs, gusts and the chase |
| `src/lost.js` | Chapter seven: the knots, the inside of the dark, and the change |
| `src/field.js` | The big field: last summer, this summer, and the race in autumn |
| `src/home.js` | Cheering Juniper up, Gran's stove, and the wet Tuesday |
| `src/spiders.js` | The spiders in the mill house |
| `src/spark.js` | How much of the light is left: colour and music follow it |
| `src/memory.js` | The small moments the game keeps, and how they come back |
| `src/ending.js` | The last flight, the morning after |
| `src/soar.js` | The very end: free over the whole valley, and the choice of where to go next |
| `src/player.js`, `src/physics.js`, `src/input.js` | Movement, camera, collisions, controls |
| `src/gfx.js`, `src/textures.js` | Painted look, lens blur, reflections in the water and generated textures |
| `src/music.js` | The score: twenty-seven original pieces and the instruments that play them |
| `src/audio.js` | Sound effects, ambience, echo and volume |
| `src/mix.js` | How loud every piece of music and every sound should be, and which sounds make the music step back |
| `src/voice.js` | Osk's voice: yawns, grunts, purrs and hums |
| `src/wildwood.js` | The long ride through the forest: logs, toadstools, heaps of leaves |
| `src/bloom.js`, `src/flutter.js` | Lily pads turning into lotus flowers; loose petals and leaves |
| `src/drench.js`, `src/soak.js` | The leaf full of cold water, and what rain does to hair and clothes |
| `src/nose.js` | Osk leading the way by smell |
| `src/lesson.js`, `src/drag.js` | Learning to throw light; being pulled down onto the First Moth |
| `src/elements.js` | Wind, rain and sky coming back when a lighthouse puzzle is solved |
| `src/staying.js`, `src/embrace.js`, `src/supper.js` | Sitting down beside somebody, hugs, and soup |
| `src/skyroad.js`, `src/drift.js`, `src/whales.js`, `src/bellring.js` | The road of sky lanterns, driftwood, whales, and Osk's bell |
| `src/limbs.js`, `src/settle.js` | Keeping hands out of clothes and faces; sitting down and getting settled |
| `src/ready.js` | Getting each chapter ready before it is seen, so nothing stutters |
| `src/hide.js` | The bank of moss Osk is asleep under |
| `src/blight.js` | How the valley withers and comes back: one wave through ground, grass, leaves, water and sky |
| `src/barren.js`, `src/daisy.js` | The First Moth drinking the valley, the walk across it, and the last daisy |
| `src/daybreak.js` | Sunrise, and everything growing back |
| `src/mantas.js`, `src/cloudsea.js` | The flight with the sky rays, and the sea of cloud they swim in |
| `src/collisionReport.js`, `src/morrowPass.js` | The log of overlaps, and Morrow's two leaps beside Osk |
