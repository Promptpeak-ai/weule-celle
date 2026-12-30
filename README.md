# A Heartbeat of Celle

[Deutsch](README.de.md) · [Explore the clock](https://history.promptpeak.ai/celle/herzschlag/?lang=en&weg=astra) · [Watch the film](https://history.promptpeak.ai/celle/herzschlag/aufbau.html?lang=en) · [Blender release](https://github.com/Promptpeak-ai/weule-celle/releases/tag/v1.0.0)

[![Reconstructed blue Weule movement beside the tower window, with Celle beyond](clock/buehne/AmFenster.webp)](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=en&rad=1)

Turn the [count wheel](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=en&rad=1) and watch the lever at its rim. After the twelfth strike it drops into a recess. The striking train stops while the escapement keeps ticking.

In 2020 we photographed the clock at Neuenhäuser Church in Celle, Germany. The 800 photographs from our 3D scan show the parts from many angles. We wanted to find out how much of their motion we could reconstruct from these still images.

With Astra 6.3 we traced the shafts in the photographs, built possible connections in 3D and checked whether moving parts passed through each other. One fault was easy to miss in playback. [At 3.95 seconds a pin clipped a lever pad](https://history.promptpeak.ai/celle/herzschlag/takt-en.html?lang=en#kammerlauf). It happened exactly halfway between two animation frames.

## Count the strikes

Open a terminal in the project folder. These checks run on Node.js 20 or later. All the data they need is included.

```sh
node inspect.mjs 12
node inspect.mjs 09
node inspect.mjs all
```

The first command lists the twelve strikes at noon. Between strikes the count wheel advances by two tooth pitches. The second runs the sequence at nine in the morning, when the cable winds back onto the drum. The last checks all 24 sequences, covering 156 strikes and 9,192 positions, against the frame ranges in [timeline.csv](timeline.csv).

**Watch the two wheels.** Over 78 strikes the count wheel makes a full turn while the front pin wheel makes half a turn in the opposite direction. [The test](inspect.mjs) checks the angles between consecutive strikes. It also recomputes the clearance at 3.95 seconds, taking account of the 48 sides of the pin in the 3D mesh.

## Three pins for the prayer bell

[Pick a pin in the photograph](https://history.promptpeak.ai/celle/herzschlag/en.html?lang=en#betglocke) and follow it in 3D. On 30 December 2026 the tower clock museum in Bockenem explained the purpose of the right brass wheel. It turns once every 24 hours. Morning, noon and evening, it triggers a separate mechanism that strikes the prayer bell nine times.

```sh
node check-prayer.mjs
```

[The test](check-prayer.mjs) follows the lever through 18,336 positions across all 24 hourly sequences. The pins beside 7, 12 and 6 lift it by 9.40°, 9.93° and 11.58° in the model. In the morning and evening, contact starts an hour before peak lift. Our [demonstration](prayer-bell.mjs) uses the return of the lever as the trigger. The exact trigger point, the parish’s prayer times and the hidden linkage are unknown. Sound and strike spacing are illustrative.

The 27 daily prayer strikes are a separate listening example based on the museum’s reply. The simulation, weekly test and Blender timeline still count the hour strikes. The film predates the reply from Bockenem.

## Run a week of strikes

```sh
(cd clock/woche && node wochenprobe.mjs)
```

The striking train starts once an hour. The count wheel determines when it stops. Over 168 hourly sequences the clock strikes 1,092 times and winds the cable back onto its third drum 14 times. The solver takes 5,766,253 steps. It shortens the steps near contact and skips the long intervals between hours. This count cannot tell us how well the clock in the tower keeps time.


## Explore the reconstruction

1. Download [Weule-Celle.blend](https://github.com/Promptpeak-ai/weule-celle/releases/download/v1.0.0/Weule-Celle.blend) and [SHA256SUMS.txt](https://github.com/Promptpeak-ai/weule-celle/releases/download/v1.0.0/SHA256SUMS.txt). The scene was saved and reopened in Blender 5.3.1. It is self-contained and has no script dependencies. Leave automatic script execution disabled.
2. Select the camera view and play the timeline at 30 fps. Frame 1 starts at noon and frame 2,881 begins the 21:00 sequence. Each marker gives the strike count in German and English for one of the 24 short sequences. The approach to each hour and parts of the winding sequence are accelerated.
3. For an interactive comparison of photograph and model, [slide the divider over the dial](https://history.promptpeak.ai/celle/herzschlag/raum.html?lang=en&foto=links). The full set of photographs is private.

## Compare the photographs and run all checks

The browser viewer needs three images. The first command fetches two public comparison photographs and the concept image from the exhibition site. It checks all three against the [workshop manifest](clock/dateien.json) before use. To work offline, substitute `node prepare.mjs --from /path/to/extracted-workshop` using the [exhibition ZIP](https://history.promptpeak.ai/celle/herzschlag/buehne/Herzschlag-K29.zip).

```sh
node prepare.mjs
cd clock
node pruefen.mjs
node ansehen.mjs
```

Open [the viewer](http://127.0.0.1:4198/raum.html?lang=en) with WebGL 2. Stop the local server with Ctrl+C. Optional C++17 mesh tests and the expected outputs are in the [workshop manual](clock/README.md#a-heartbeat-of-celle). The browser bundle is included alongside its TypeScript sources.

## Where the evidence ends

| Question | Evidence and limits |
| --- | --- |
| Do the positions line up? | We estimated 776 camera positions. In two of the photographs you can compare 16 points we marked by hand with their projections from the model. Both images also helped us build the model. These comparisons cannot establish physical dimensions. |
| Does the clock count correctly? | [The solver](clock/woche/rueckweg_motor.mjs) and [the tally](clock/woche/wochenprobe.mjs) test the striking and winding cycle. We compare the [replay](clock/atelier/lauf/bewegung.mjs) with 82,120 calculated states. |
| Do moving parts intersect? | The [triangle test](clock/atelier/lauf/raumtest.cpp) looks for transverse intersections at sampled positions, including between video frames. It skips faces in the same rigid group and coplanar faces. A clean run cannot establish continuous clearance or correct forces. |
| What is uncertain? | The loads, the drive inside drum III, the precise trigger for the prayer bell and the final linkages to the bells remain uncertain. The room, skyline, light and audio are interpretations. |

[Source and reconstruction notes](https://history.promptpeak.ai/celle/herzschlag/takt-en.html?lang=en) · [Third-party notices](clock/werk/Hinweise.txt)

The project is published for inspection. The included third-party components keep their own licences. No additional licence is granted here for the original material.
