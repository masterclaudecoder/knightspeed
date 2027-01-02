# Knightspeed 3.0 tracking trials

**26 of 29** scripted cases passed with the 3.0 tracker, compared with **14 of 29** using the 2.18 tracking code on the same images. Both runs used Full auto, 10 frames per simulated second and no saved set. These are development and regression tests. Real camera accuracy remains unknown.

The comparison uses 5,936 rendered frames per version. A pass requires the entire expected sequence, in order, and zero recorded moves during scheduled disturbances or idle periods. A wrong move ends the correct prefix even if later moves look plausible. A failure to acquire counts as zero. A ply is one move by one side.

## What was measured

The first 16 cases cover games, bumps, drops and dim light. Version 2.18 passed 8 and 3.0 passed 16. Roam and Challenge add eight tougher runs. These cases informed changes to the tracker. After selecting the tracking logic, I added five edge-pawn games to check the same code against a fresh sequence. The new tracker passed 5 of those five, compared with 3 previously. These games share a renderer, so this is a limited check.

| Case | Tilt from overhead | Camera azimuth | 2.18 | 3.0 |
| --- | ---: | ---: | ---: | ---: |
| ClubGame | 20° | 4° | **0/13** | 13/13 |
| MarbleGame | 20° | 4° | 13/13 | 13/13 |
| OrnateGame | 26° | 137° | **1/14** | 14/14 |
| TravelGame | 26° | 137° | **0/14** | 14/14 |
| ClubBump | 24° | 105° | **0/7** | 7/7 |
| MarbleBump | 24° | 105° | **6/7** | 7/7 |
| OrnateBump | 18° | -30° | 7/7 | 7/7 |
| TravelBump | 18° | -30° | **6/7** | 7/7 |
| ClubDrop | 16° | 207° | **0/1** | 1/1 |
| MarbleDrop | 16° | 207° | 1/1 | 1/1 |
| OrnateDrop | 34° | 46° | 1/1 | 1/1 |
| TravelDrop | 34° | 46° | 1/1 | 1/1 |
| ClubDim | 32° | -35° | **0/16** | 16/16 |
| MarbleDim | 32° | -35° | 16/16 | 16/16 |
| OrnateDim | 23° | 178° | 7/7 | 7/7 |
| TravelDim | 23° | 178° | 7/7 | 7/7 |
| ClubRoam | 15° | 8° | **0/7** | 7/7 |
| MarbleRoam | 15° | 8° | **2/7** | **2/7** |
| OrnateRoam | 19° | 151° | 7/7 | 7/7 |
| TravelRoam | 19° | 151° | 7/7 | 7/7 |
| ClubChallenge | 28° | 58° | **0/16** | **6/16** |
| MarbleChallenge | 21° | 108° | **7/16** | 16/16 |
| OrnateChallenge | 35° | -158° | **7/16** | **9/16** |
| TravelChallenge | 29° | -127° | 16/16 | 16/16 |
| ClubEdge | 23° | 138° | **0/8** | 8/8 |
| MarbleEdge | 16° | 160° | 8/8 | 8/8 |
| OrnateEdge | 20° | 133° | 8/8 | 8/8 |
| TravelEdge | 26° | 142° | **0/8** | 8/8 |
| TravelA8 | 28° | -135° | 8/8 | 8/8 |

Numbers show consecutive correct plies versus expected plies. Bold entries failed. Tilt and azimuth are starting settings, with movement during play. Azimuth zero places the lens on White's side. Three cases failed in 3.0.

## Where the tracker struggled

* **Club Challenge** missed the bishop to f4 and subsequently logged a pawn move to b4. The recorded turn fell behind. A later move to b4 looked like a legal pawn move for the wrong side. A legal candidate can still be wrong.
* **Ornate Challenge** recovered the queen moving to b4 under a large overhang. It later read a queen capture on b2 as a move to b3. The next piece hid much of the target.
* **Marble Roam** stopped after the opening pawns. A large camera change and moving highlights interfered with the bishop to c4. No automatic move was recorded for that bishop.

## The physical recordings

A separate fixed-camera [physical board replay](https://github.com/nandovm/chess-game-tracker/tree/HEAD/Chess-game-tracker/videos) reproduced 27 ordered plies to mate in real2.mov. This was an existing regression clip with a known sequence. There was no independent scoresheet. The phone's sensors, native camera pipeline, heat, real-time latency and battery use were outside this test.

The four handheld surveys show starting setups. They are useful for false moves and finding the grid. They contain no scored game. Entire frames often exclude one or more corners. A grid candidate does not certify correct alignment. The recordings stay out of the downloads.

| Survey | Frames sampled | Frames with grid | Moves recorded |
| --- | ---: | ---: | ---: |
| Club | 495 | 88 | 0 |
| Marble | 507 | 104 | 0 |
| Ornate | 537 | 16 | 0 |
| Travel | 546 | 44 | 0 |

## How to read the trials

Club, Marble, Ornate and Travel follow the order of the four supplied videos. Travel is the everyday set. The reconstructions use projected corners, foot and crown landmarks, approximate lens parameters, manual adjustments and procedural surfaces. The meshes are approximations in square units. No private video or photo textures are included.

* Game and Dim run through checkmate. The camera vibrates, pieces settle off centre and a moving occluder passes over the board. Dim applies weaker light, blur and noise.
* Bump shifts pairs of pieces that could resemble legal captures, removes and restores pieces, then castles. Drop tips both corner rooks off the board in turn and tests a real pawn move after restoration.
* Roam shifts the mount, briefly loses the board, changes angle and sweeps a shadow across the new view. Challenge varies the table, lighting direction, camera distance and angle in a different mating sequence.
* Edge and TravelA8 start with the h-pawn on White's side and both outside files in play. TravelA8 places the lens near a8, with h1 across the board. Each game runs through Qh4 mate.

Replay uses the app's camera logic in Chromium with the live feed replaced by JPEG frames. Time advances deterministically and Stockfish analysis is disabled. The baseline uses 2.18 grid, evidence and vision modules. The scorer alone reads the expected moves. Videos play at 15 fps. The simulator and the research classifier do not run inside the APK.

To reproduce the new suite, use the commands in the 2.18 reproduction section in training/validation.md in the source archive. The current table.py also builds all 29 newer trials. Add `python training/preview.py "$out" --sets` for the four-set video. See training/README.md for the model viewer and the training experiment.

---

# Knightspeed 2.18 validation

## 3D tracking trials

The wood model approximates the photographed set. The board texture uses the measured square colours, printed border, dark seams and estimated proportions. Six modelled piece shapes, a separate board face and a frame make up the GLB. The green and tall variants change the palette, proportions and surface. Only the green variant omits the seams. The model has no measured physical scale.

The simulator uses a perspective camera, depth testing, shadows, image blur, grain, noise and changes to camera translation and rotation. Piece offsets vary independently, including small nudges to a neighbour after a move. Tests include overlapping hand shapes, two simultaneous bumps that resemble a legal capture, pushes of 0.43 square widths, missing pieces, and rooks tipping over the edge. Hand occlusion and falls use scripted geometry. Real hands, lens blur, flicker, posture and exposure changes can behave differently.

The tracker ran in Chromium in Full auto at 10 input frames per simulated second, with no learned set. The camera, elapsed time and Stockfish are replaced for replay. JPEG frames reach the normal vision code. Only the scoring tool reads the expected moves. One ply is a single move by one side. Each score is the number of consecutive correct plies from the start. A failure to acquire counts as zero. Moves during a no-move interval fail the case even if a later move matches. Warnings are separate from accepted moves.

| Trial | Set and view | 2.17 | 2.18 |
| --- | --- | --- | --- |
| wood | Wood at 14° | 13/13 | 13/13 |
| corner | Wood at 28°, across corner | 0/33 | 33/33 |
| green | Green at 18° | 22/33 | 33/33 |
| night | Wood at 23°, dimmed | 16/16 | 16/16 |
| wide | Green at 32° | 13/13 | 13/13 |
| tall | Tall at 38° | 0/16 | 16/16 |

These six development runs repeat three games under different conditions. The old build failed to lock on two clips and read queenside castling as a rook move on the green board. In the first three collision runs it failed to lock once and recorded two phantom captures, Nxe5 and Bxf7+. The updated tracker uses an extra diagonal grid search, same-square patch comparisons, empty-square colour estimates and evidence from all four castling squares. No neural network weights changed.

## Additional cases

The extra cases were added after the initial changes. The dim extra3 case exposed a phantom capture and then a king nearly matching the wood. Both informed further work. Four trial cases used new viewpoints and seeds. They include two unresolved failures.

| Cases | 2.18 outcome |
| --- | --- |
| extra1, extra2 | 14/14 and 13/13 to mate |
| contact, contact2, contact3, extra3 | 7/7 each, including castling after the bumps |
| idle, quiet | No moves during nudges, large pushes and removals |
| trial1 | 6/7. In low light, kingside castling registered as Rf1 |
| trial2, trial3 | 7/7 each with no false captures |
| trial4 | 0/14. A 34° corner view acquired the wrong grid window and displayed View blocked |
| fall, fall2 | Both rooks tipped off at different times in each clip. No moves recorded until e4 after restoration |

These tests share a renderer, positions and behaviour patterns. They are regression tests. Success on these clips cannot establish accuracy on another physical set or phone. The 27-ply real2.mov replay below also reached mate during 2.18 development. Other recorded-game and rating measurements below are from 2.17.

## Reproduce

Use the local web server in the README. The renderer needs Python 3.10 or later, a working EGL driver and DejaVu Sans. FFmpeg is needed for the silent comparison video. Use an empty output directory.

```sh
python -m pip install numpy pillow chess trimesh moderngl opencv-python-headless
out=/tmp/knightspeed-trials
python training/table.py "$out"
for dir in "$out"/*/ ; do
  name=$(basename "$dir")
  node training/replay.cjs "$dir" 10 full 1 > "$out/release-$name"
  node training/score.cjs "$dir" "$out/release-$name"
done
python training/preview.py "$out"
python training/preview.py "$out" --limits
```

The scorer exits with a failure for mismatches. The comparison video plays the 10 fps input at 15 fps. The upper labels come from the simulated events. The bottom lines come from the tracker's move logs. Only the most recent five moves are shown. The second video includes the two failed replays on the left. The GLB and videos are separate from the Android package.

## Recorded games in 2.17

Two attempted YouTube downloads through yt-dlp returned HTTP 403. Four tournament recordings from Wikimedia Commons were available. With a sample rate of 3 frames per second, the first test is whether the tracker can lock onto a board at all. Cuts, distant views and occlusion left no stable lock across 311 frames. Move accuracy could not be measured in these clips.

| Tournament clip | Sampled frames | Frames with a candidate grid | Stable lock |
| --- | ---: | ---: | --- |
| [Chess Tournament](https://commons.wikimedia.org/wiki/File:20250115_Chess_Tournament_(950270).webm) | 158 | 0 | No |
| [Kids chess holiday tournament](https://commons.wikimedia.org/wiki/File:2026_Kids_chess_holiday_tournament.webm) | 57 | 9 | No |
| [Buganda clans](https://commons.wikimedia.org/wiki/File:Buganda_clans_chess_tournament.webm) | 19 | 0 | No |
| [Youth chess tournament](https://commons.wikimedia.org/wiki/File:Youth_chess_tournament.webm) | 77 | 3 | No |

Two fixed overhead recordings of a physical board in [chess-game-tracker](https://github.com/nandovm/chess-game-tracker/tree/HEAD/Chess-game-tracker/videos) were used during development. The sequence was compared with the visible board positions. These recordings have no independent tournament scoresheet. The phone's sensor, torch and WebView were not involved.

| Recording | Mode | Frames | Ordered moves recorded |
| --- | --- | ---: | --- |
| real1.mov | Automatic | 441 | 5 of 5 |
| real1.mov at 18% brightness | Automatic | 441 | 5 of 5 |
| real2.mov | Full auto | 1,798 | 27 of 27 |

The first recording shows `e4 e5 Nf3 Nc6 Bc4`. At 18% brightness, only e4 registered before adding the light correction, with the grid fix already present. Dimming the same clip does not reproduce sensor noise, a slower shutter or glare. The second recording shows the following game.

```
1. e4 c5 2. Nf3 e6 3. e5 Nc6 4. c3 f6 5. d4 fxe5 6. dxe5 a6
7. Bd3 h5 8. Nbd2 b5 9. c4 b4 10. Nb3 Nd4 11. Nxc5 Nxf3+
12. Qxf3 Bxc5 13. Bg6+ Ke7 14. Qf7#
```

A dark rim initially delayed grid lock. Later failures involved knight shadows, a move between two dark squares and an immediate forced reply. These clips informed the fixes. Results measure regression coverage on these exact replays. In a separate stress test using repeated stills and dropping intervening frames the tracker missed a capture and recapture. Skipped frames, camera angle and lighting can still change the result. There is no general accuracy claim.

For a replay, serve the web build on localhost port 3123 as described in the main README. Supply consecutively numbered JPEGs starting at 1.jpg. The harness injects frames into the live vision code in Chromium and bypasses Stockfish. It assumes the starting position. Rates below 8 only test acquisition. The last two optional arguments are the brightness multiplier and maximum frame count. For example, with 383 by 680 frames sampled at 10 fps, run the following from the project root.

```sh
node training/replay.cjs path/to/frames 10 auto 0.18
DEBUG=1 node training/replay.cjs path/to/frames 10 full 1
```

## Rating estimate

The training script reads the first 32 MiB of decompressed PGNs from each monthly [Lichess standard rated database](https://database.lichess.org/) for January through May 2024. The local input prefixes were 16,000,001 compressed bytes per month. It takes annotated games with matching clock and evaluation counts, drops custom starting positions, and requires at least ten scored turns on the side being evaluated. Each player in a game contributes at most one observation. Players may appear in multiple months.

January through April supplied 6,632 player performances for least-squares fitting. Features include changes in a bounded advantage score, the proportion of early errors, how long the game stayed close, move count and time control. The time feature uses the base time plus 40 increments, bounded between 3 and 10 minutes to limit extrapolation. For games without a running clock the app substitutes the training mean of that feature. The fitted coefficients ship with the app. No PGNs or player names ship with it.

The following results use 1,756 held-out May player performances and ratings rounded to the nearest 50 points. All rows use the same annotated positions.

| Model | Mean absolute error | Median absolute error | 90th percentile error |
| --- | ---: | ---: | ---: |
| Previous centipawn model | 295.0 | 246.5 | 607 |
| Current with time control | 280.1 | 230.5 | 587 |
| Current with time control withheld | 288.6 | 244.0 | 585 |

These are single-game estimates on the Lichess scale. Time controls correlate with the player pool as well as time pressure. The prefix samples may be unrepresentative. Fresh mobile Stockfish searches and over-the-board play can yield different errors. The model pulls extreme estimates toward the middle.

The app uses the before and after evaluations from the same move search whenever available. Legacy games fall back to adjacent scores only if depth, edition and engine match. It skips White’s opening move, which lacks an annotated starting evaluation in the training data. It withholds estimates for incomplete analysis, nonstandard starting positions, Suggest games and computer players.

To reproduce, install NumPy and zstandard, then run `python training/rating.py 2024-0{1,2,3,4,5}.zst` in Bash with the monthly files in order.
