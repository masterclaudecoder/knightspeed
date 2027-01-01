# What makes a physical move convincing?

The most useful evidence in these tests came from **geometry and time**. When the camera moves, the grid, a tall piece and its shadow can each move by different amounts. First establish which eight rows belong to the board. Then test whether two squares exchanged the appearances of a piece and a bare tile. A third changed square might be where the top of the piece projects.

Knightspeed 3.0 uses these ideas on the phone. The simulated boards, training scripts and experimental classifier run separately. The following is an engineering review of published methods and experiments, with links to sources. The camera correction is an adaptation for this app. No claim of a new scientific discovery is intended.

## A queen covering two squares

In the ornate simulation a black queen moved from e7 to b4. The strongest change was **b3**, one square farther from the lens. Its change score was about 139. The real endpoints scored only 14 and 18. The top of the queen had replaced a bright patch on b3. A detector that trusts the two largest differences loses the move.

The bottom row of a perspective map gives the direction in which depth increases. In board coordinates, its denominator is 1 + gu + hv. The vector (g, h) points down that depth gradient. The top of an upright piece will usually be displaced toward the far side of the board when projected back onto the playing plane. Perspective away from the image centre, imperfect lens correction and an imprecise grid all affect this approximation.

The new Full auto check in `src/evidence.js` uses that direction as a constraint. It looks for a legal move whose start or finish is beside the strong change, with the extra change on the far side. It compares the source before with the destination after, then compares the two bare tiles in reverse. Both ends must show local changes. If two explanations fit, this check abstains. Existing motion, bump and persistence checks still apply. The test deliberately excludes captures, promotions and special moves. It is most useful where the tiles have similar colours. It cannot infer an invisible base with certainty.

## What transferred from other fields

| Method and source | What it suggests for Knightspeed | Decision |
| --- | --- | --- |
| [Direct Sparse Odometry](https://jakobengel.github.io/pdf/DSO.pdf) in visual odometry | Distribute features across the image and account for changes in exposure. A concentrated cluster of good features can give a poor global pose. | Added spatial coverage to cold search retries. Kept robust frame-wide exposure subtraction. The app does not perform 3D odometry or calibrate lens shading. |
| [Domain randomization](https://arxiv.org/abs/1703.06907) in robot learning | Change surfaces, views, lighting and distractors independently of the object identity. | Built four measured sets and varied the rendering conditions. The extra classifier learned from a separate group of three older styles. Synthetic success alone says little about a new phone. |
| [Census and rank transforms](https://woodfill.com/Papers/Census94.pdf) in stereo correspondence | A monotone brightness change preserves the ordering of nearby intensities. Count reversals in eight neighbouring patches, skipping near ties. | Tested as an additional input. It did not improve this experiment. A moving highlight can reverse the order itself. |
| [Objects Can Move](https://arxiv.org/abs/2208.09870) in scene change detection | Group changes that one rigid relocation can explain. A single object can create multiple regions of change. | Used the board projection and two-way colour agreement. No depth camera, 3D segmentation or graph cut is required for the implemented check. |
| [ByteTrack](https://arxiv.org/abs/2110.06864) in multi-object tracking | Revisit weak detections when a strong track supports them. | A forced legal reply can use a weak source only with a convincing arrival. Stockfish's preferred play never establishes what someone physically played. |
| [TAPIR](https://arxiv.org/abs/2306.08637) and [EgoTracks](https://arxiv.org/abs/2301.03213) | Separate finding an object again from local refinement. Treat an out-of-view interval as a loss of observation. | Local grid refinement, global search and a stored board reference handle different stages. The detector holds the last game state through missing views. No neural point tracker runs on the phone. |
| [Recording Go using RANSAC](https://doi.org/10.9717/kmms.2014.17.7.829) | Use the common geometry of a family of pieces. | A circle or ellipse detector for exposed bases is worth testing on low-angle boards. It will need visibility masks for stacked silhouettes. A Go stone's visible outline is much simpler. |
| [ChessCog](https://pmc.ncbi.nlm.nih.gov/articles/PMC8321354/) and [ChessReD](https://arxiv.org/abs/2310.04086) | Estimating a board from a still and following a known game have different error costs. ChessReD provides 10,800 real photographs. | Keep setup and ongoing tracking separate. One bad automatic move changes all future legal choices. Measure whole sequences as well as crop accuracy. Neither paper validates this APK. |

## Comparing learned signals

I trained shallow boosted trees to score a candidate legal move. Each example uses two projected 9 by 9 patches per square from the older renders. Three times per settled event were sampled. An idle event has no correct candidate. Castling, en passant and promotion use separate logic. Piece names, square IDs and opening names were excluded. The renderer supplied the grid for this part, so it tests evidence under ideal alignment.

Each of the three older rendering styles was left out in turn. Training used the remaining two. The table pools 29,152 candidate examples, including 621 positives, at a raw margin of 1.5. Different frames from the same move are correlated. Shared sequences and synthetic materials also make this easier than a new recording.

| Candidate inputs | True positives | False positives | Missed positives |
| --- | ---: | ---: | ---: |
| 15 change and competition features | 558 | 3 | 63 |
| Plus colour, range and local contrast | 555 | 6 | 66 |
| Plus Census-style order changes | 555 | 9 | 66 |

The compact model assigned about 95% of its split importance to the smaller of the two endpoint changes. That is a warning that it learned the same shortcut as the original detector. As a secondary voter, neither the compact nor the full model fixed any of the four failing stress replays. Both had to pass the same repeated-frame and bump checks. The research code stays in the source archive. **No new classifier weights run in 3.0.** The existing on-device piece model and saved-set workflow remain available.

## Which hard-coded decisions still matter?

1. **The grid can be confidently wrong.** The opening prior expects opposing home ranks and a chequered centre. It can correct a one-cell offset when the printed border resembles a rank. The app limits that prior to starting layouts and set learning. It would be unsafe for an arbitrary position. The retry that spreads features across the image initially let a cropped board pass an existing test. It now runs before the first lock or after sustained loss in a recorded game with a position reference.
2. **The reference can go stale.** After a large camera shift the app tests translated windows and four rotations against the last accepted appearance, limiting the contribution of changed squares. It can renew the baseline when the same position is supported. Long occlusions, several intervening moves or similar dark pieces can still confuse it. Gyroscope and acceleration changes temporarily suppress decisions. They cannot tell the app which squares are occupied.
3. **Fixed thresholds depend on scale.** For example, five connected changes above 17 can resemble an obstruction. The perspective test still has a minimum depth gradient and a colour tolerance. A glossy tile, high camera gain and a matte tile have different noise. A better calibration would learn the median and median absolute deviation of each visible square while the confirmed position is still. Update that estimate only on accepted quiet frames. Freeze it during possible moves.
4. **Votes are correlated.** Four successive views of the same glare are weak independent evidence. A missed move can make an otherwise legal reply look illegal. Full auto remains a tradeoff. An unclear move keeps the prior position and exposes Compare. Users can inspect the discrepancy without an unsolicited modal.

## Next experiments in priority order

**A visibility-aware move history.** Borrow the log-odds approach from [occupancy mapping](https://existentialrobotics.org/RobotProvingGrounds/algorithms/mapping/content/probabilistic_ogm/). Track empty, light, dark and unobserved evidence. Hold a few competing legal histories including no move. Downweight redundant frames, explicitly mask clipped highlights and occluded cells, and retain tentative alternatives through a fast reply. A decision needs a margin over no move and the next history. Stamp the clock at the first stable evidence. Measure phantom moves per idle hour, exact games, recovery after one error and confirmation delay. Do not silently rewrite a confirmed user's game.

**Registration confidence.** Test [forward-backward tracking error](https://dspace.cvut.cz/entities/publication/4f34fd8a-dffe-4857-96c2-42ed3d5a8449) on grid intersections and [MAGSAC++](https://arxiv.org/abs/1912.05909) for fitting inconsistent matches. Compare against [localized Radon checkerboard corners](https://bmvc2018.org/contents/papers/0508.pdf) for blurred views. Reject transforms supported only by one corner. A repeated grid can still fit one square off in both directions. Keep a separate test for absolute orientation and border identity.

**Separate reflections from motion.** [Highlight detection and removal](https://openaccess.thecvf.com/content/CVPR2021/papers/Fu_A_Multi-Task_Network_for_Joint_Specular_Highlight_Detection_and_Removal_CVPR_2021_paper.pdf) motivates identifying unreliable pixels. For a live game, mask those pixels and preserve uncertainty. Repainting an obscured square could invent evidence. Record real glossy and matte games under a moving lamp before selecting a model.

**Depth as an optional calibration aid.** [ARCore Depth](https://developers.google.com/ar/develop/depth) can estimate geometry during a handheld sweep, with hardware depth support on some devices. Motion-based depth needs movement and device support varies. A stationary bipod and small shiny pieces make it a poor mandatory dependency. Compare the angle-based method with a multiview height estimate during setup on supported phones. Test energy, latency and failed scans alongside game accuracy.

## Design decisions

Turn text stays with the active player once the first move takes over the move strip. Repeated short-lived candidates use the board highlight before changing the status. A persistent unclear move offers Compare next to Add move. The verification screen counts reviewed views separately from the number kept. Review, rotate and camera tools have larger touch areas, following [Android accessibility guidance](https://developer.android.com/guide/topics/ui/accessibility/apps). These apply proximity, progressive disclosure, feedback and target sizing from the supplied UX principles. Layout tests cannot tell us whether a new player understands them. A useful usability test is to ask someone to identify the moving side, repair one missed pawn move and reject one blurred view without coaching.
