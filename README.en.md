# 3DFloorPlan Astra

| [简体中文](README.md) | **English** |

Explore a 154.8 m² apartment built from a [three-bedroom, two-bathroom floor plan](floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg). Start with a cutaway view, walk into the kitchen and turn on the tap. Step back into the dining room and close the door to hear how the sound changes.

**[Get the offline page](dist/index.html)** · [Original prompt](#original-prompt) · [Prompt history](docs/prompt-logs.md) · [Build and test](#build-and-test) · [License](LICENSE)

## Floor plan

<a href="floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg"><img src="floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg" width="300" alt="Original plan of the 154.8 m² apartment with three bedrooms and two bathrooms"></a>

Click the plan to view it at full size. The scene is a design visualization. Verify dimensions against the actual property.

## Original prompt

Source credit goes to [光年外的Ping@xxuln1](https://x.com/xxuln1/status/2131704883510202865).

> 根据这张户型平面图，帮我生成一个3D的现代风的HTML文件，配音效，要可交互，发挥你最大的能力做的逼真一些，把控好每一处细节，各区域灯光独立控制，厨房水龙头可开关，燃气灶可开关，冰箱可开关，橱柜都可打开。

**English translation**

> Use this floor plan to create an interactive HTML file showing a modern 3D interior with sound effects. Make it as realistic as you can and pay attention to every detail. Give each area independent lighting controls. Let me turn the kitchen tap and gas burners on and off, open and close the refrigerator, and open every cabinet.

## Prompt history

How did one floor plan lead to two camera styles, Walkthrough and Panning? **[Read the prompts and conversations behind the project (in Chinese)](docs/prompt-logs.md)** to see how feedback shaped the visuals, sound effects and camera movement, down to the 0.9-second hold at the end of each pan.

## In the browser

![Daytime overview with room labels matching the 12 lighting zones on the right](screenshots/astra-overview.en.jpg)

## Open the apartment

Save [`dist/index.html`](dist/index.html) to your computer and open it in a modern browser with WebGL 2 support. If your repository viewer shows the source, download the raw file. Everything needed to explore the apartment is in that file. No server, installation or internet connection is required.

On first use, the interface opens in Simplified Chinese if your browser’s preferred language is Chinese (including Traditional Chinese). Otherwise it opens in English. Click **EN** or **中文** at the top right to switch languages. During a tour, open **Graphics → Language** to switch without interrupting playback. When local storage is available, your last manual choice takes priority over the browser language. The original floor plan retains its Chinese labels.

The loading screen tracks scene preparation while the music is synthesized locally. Select **Tour** in the bottom toolbar or click a room name under **Lights** to jump straight in.

## Explore on your own

| Action | Controls |
| --- | --- |
| Inspect the layout | In **Overview**, drag to orbit, right-drag to pan and scroll to zoom. Choose **Top view** for a top view or **Plan** to inspect the original drawing. Click the drawing to zoom in. |
| Show room names | **Overview** and **Top view** show all 12 room labels by default. Use the **Room labels** switch in the upper left to hide or show them in both views. Your browser remembers the setting when local storage is available. |
| Walk around | Click a room or select **Walk**. Move with WASD or the arrow keys and drag to look around. On touchscreens, drag to look, pinch to zoom and tap empty space to step forward. |
| Use first-person controls | The pointer starts unlocked. Click **Lock pointer** to lock it, move the mouse to look around and click or press E to interact with the object under the reticle. Esc releases the pointer. |
| Open doors and switch lights | Click a door or use **Doors** to cycle through its available positions. Clearance limits how far a door can open. Control the 12 lighting zones individually or together. |
| Adjust graphics | Open **Graphics** at the top right. Choose from four quality presets, anti-aliasing and texture filtering. High quality and display-paced rendering are the defaults. Fixed limits range from 30 to 240 FPS. Ctrl + F toggles the live counter. |

### Listen from the kitchen

Choose **Kitchen**, start the tap and turn your head. Try backing into the dining room. Direction, distance, walls, door positions and room reverberation all affect what you hear. Headphones make the differences easier to pick out.

![Running tap and two lit burners beside the appliance and cabinet controls](screenshots/astra-kitchen.en.jpg)

Select the sink, cooktop or refrigerator for a closer view. Both burners, the refrigerator door and 17 kitchen cabinet doors operate independently. The shoe and storage cabinets in the entryway are under **Doors**.

### Watch the day turn to night

Choose a style next to **Tour** in the bottom toolbar, then click **Tour** to play. Walkthrough is selected on first use. If your browser allows local storage, the page restores your last choice when you refresh or reopen it. Both versions have 25 stages. They open above the apartment in daylight, show the rooms lighting up at night, then return to a daylight overhead view and fade into the original floor plan.

| Style | Runtime | Camera and music |
| --- | --- | --- |
| Walkthrough v5.1 (default) | About 2 min 45 sec | The camera waits for the front door to open, walks through the entryway and turns toward the TV. It pauses for 0.8 seconds before entering the kitchen and the en suite. The wide kitchen view leads into a continuous push toward the faucet. |
| Panning v3.1 | About 2 min 18 sec | Each pan follows the original arc at about 1.2 times the original speed. The camera holds for 0.9 seconds while the TV, appliances and sound continue. The kitchen cuts straight to the faucet. The score keeps the v3 tempo and changes as night falls and the rooms light up. |

![Stage 19 of the tour with the living room illuminated at night, TV on and player controls visible](screenshots/astra-night.en.jpg)

- Click the picture or press Space to pause and resume. Drag the timeline to seek. The music follows the playhead.
- Mute or adjust music and effects separately. The living room TV crossfades to a new image every 2 seconds during both day and night tour shots, and every 2.5 seconds in walk mode.
- In fullscreen, Esc leaves fullscreen while the tour continues. Press Esc again or select **Exit** to restore the previous view and device settings.

## Build and test

Development requires Node.js 18 or later and npm. The browser tests use a local installation of Microsoft Edge. Run these commands from the repository root. On Windows PowerShell you can use `npm.cmd` in place of `npm`.

```sh
npm ci
npm run build
```

The [build script](build.cjs) uses esbuild to bundle Three.js, scene code, the interface, textures and the source plan into `dist/index.html`. Edit the files under [src/](src/) and rebuild to update the offline page.

| Command | Purpose |
| --- | --- |
| `npm test` | Check lighting, appliances, navigation, doors and the mobile layout |
| `npm run test:i18n` | Check language switching, saved preferences, device state and captions for all 25 stages |
| `npm run test:tour` | Check the timeline, playback, audio sync, frame pacing and export overlays |
| `npm run test:spatial` | Check collisions, room access, reflections, burner ignition and spatial audio |
| `npm run screenshots` | Use Edge and FFmpeg to regenerate three [856×480 screenshots](screenshots/) per language |
| `npm run video` | Export and validate the MP4 with Edge WebCodecs, FFmpeg and ffprobe |

Video export requires H.264 encoding in Edge and both FFmpeg and ffprobe on your PATH. The exporter renders the Simplified Chinese tour at Ultra quality, frame by frame, as a **1920×1080, 60 FPS** MP4 with stereo audio. Video sampling is independent of the browser player’s frame limit. The top-right badge shows the encoded frame rate. Tests can also display a frame number.

Run `npm run video` and enter `1` for Walkthrough or `2` for Panning. To skip the prompt, use `npm run video -- v5.1` or `npm run video -- v3.1`. Append `--dry-run` to check the version, runtime, frame count and path without rendering. Files in `output/` include the version, for example `尊崇大三居-自动演示-v3.1-1080p60.mp4`. Subsequent exports add a numeric suffix such as `-2` or `-3` to preserve existing files.

Technical notes in Chinese cover [frame pacing and camera motion](docs/frame-pacing.md) and [materials and window views](docs/materials.md).

## License and credits

Original project contributions are licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). See [LICENSE](LICENSE) for the full terms. When sharing, give credit, include the license link and indicate any changes. Share adaptations under the same terms.

Third-party materials retain their respective terms. Rights to the quoted prompt and the supplied floor plan remain with their respective owners. Textures and panoramas come from [Poly Haven](https://polyhaven.com/license) under CC0. [Three.js](https://github.com/mrdoob/three.js/blob/r180/LICENSE) is MIT-licensed and its notice is embedded in the offline page.

The [door sounds](src/sounds/) use two CC0 recordings from Freesound, [sethlind’s wooden door](https://freesound.org/people/sethlind/sounds/265006/) and [j1987’s kitchen cupboard](https://freesound.org/people/j1987/sounds/72619/). The clips were trimmed, filtered, levelled and converted to 24 kHz mono for the offline page.

## Project Repositories

- `GitHub`: [https://github.com/shines77/3d-floorplan-astra-6.3](https://github.com/shines77/3d-floorplan-astra-6.3)
- `Gitee` : [https://gitee.com/shines77/3d-floorplan-astra-6.3](https://gitee.com/shines77/3d-floorplan-astra-6.3)
