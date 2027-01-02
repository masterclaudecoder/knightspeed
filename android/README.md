# Knightspeed 4.1

Android 8 or later with an up-to-date Android System WebView. The APK is signed with a local development key. No account or network is required. Games stay on the device unless you explicitly save a replay. Clearing app storage removes local copies.

This release uses the original Astra Android identity and signing key. Install Knightspeed.apk as an update. Android may override the portrait request on a large display or in multi-window mode. The layout also adapts to these window sizes.

## Standard, Suggest and Versus

Choose White or Black before the first move. Knightspeed saves your color with the game. In Versus, choose the side you will play against the computer.

Tap Modes beside the clock to change the current game without resetting the pieces or clocks. New game starts from the opening position. Standard is two-player chess without live suggestions. Suggest shows a best move for both colors. Use this for training with everyone’s consent. Versus guides you through the computer’s move with an arrow. Place its piece on the real board or tap its instruction on the digital Board with tracking stopped. The computer clock holds during placement. The guide checks the instructed move first. Switch back to Standard at any time.

The opponent uses a separate offline Stockfish 19 Lite worker. Stockfish accepts native Elo targets from 1320 through 3190. The selector extends down to 0 using a heuristic that samples moves scored by Stockfish. The four quick choices below 400 are playful handicaps. Santa at 0 gives pieces away, Tourist at 100 likes king walks and edge squares, Magpie at 200 grabs captures and Showboat at 300 likes checks and queen moves. Lower levels put more weight on bad lines. Mix these tendencies with the optional styles. All moves remain legal. Custom styles and lower levels are approximate and have not been calibrated against rated players. No Elo limit removes the strength handicap and searches for up to 2.2 seconds. With custom styles the engine searches multiple candidate lines. Checks, forks and pins get priority under Tricks first. Worst move picks the lowest available score at limited depth. Random makes a weighted random choice. Worst and Random have no rating target.

## Learn

To play on a physical board, open an exercise and tap the camera. Set up the pieces to match the diagram, check the corner labels, then tap Start. Use the grid button to compare the position with the camera. Play the moves and mirror any replies on the board. The starting position is confirmed by the player. A covered piece or a large change in angle may require Setup again. Lesson moves stay separate from the live game and clocks.

Learn offers 36 offline exercises in six chapters. Try piece movement, special moves, openings with both colors, tactical ideas, checkmates and endgames. Tap or drag a piece on the practice board. Ask for a hint to find the starting square, then ask again for the move. Practice revisits difficult exercises. Progress stays on this device. Lessons have their own positions and leave your current game and clocks intact.

The chapter trail previews each concept with a miniature diagram. The small boards illustrate the idea on a separate position. Play on the large board. On a compact display, tap the book icon to see the tip. Use the link beside your turn to revisit the earlier example and go back to resume your position.

### Openings

Learn → Openings contains six openings and three traps with 24 lines. Play a suggested move to read the reason, switch variations by name or enter another legal move directly on the board. Stockfish can offer a continuation outside the prepared lines. Save favorites, set your practice color and start a drill. The authored lines teach plans and illustrative replies. They do not cover every response or claim an advantage against perfect defense.

### My games

Learn → My games builds drills locally from current and saved positions. Archived games stay out of practice until restored. Use Select games to identify your side in an older game. An analyzed move can qualify if the engine preferred another move and recorded a miss, mistake, blunder or loss of at least 75 centipawns. This excludes the computer’s moves. Reanalyze a game if scores are missing. Compare your move, the reply when available and the stronger move. Related lesson takes you to the matching course concept. Unassisted successes space the next practice dates farther apart. These examples depend on the depth and accuracy of the saved analysis.

In a personal puzzle, the board highlights the previous move. Use Hint for the source square, then Next hint for the destination. After solving, switch between Played, Reply (when available) and Best above the board. Red lines show the checking pieces in a mate. A linked lesson returns to the same comparison and keeps your course bookmark.

### Chess history

Short historical notes appear with selected lessons. In personal practice, the Fool’s mate note checks the two-move position, including both f-pawn advances. The smothered mate note requires a knight delivering mate with every adjacent square occupied by the defending side. These examples illustrate a shared pattern. They do not identify a player’s game as a historical score.

- [Francis Beale’s 1656 example of Fool’s mate](https://en.wikipedia.org/wiki/Fool%27s_mate)
- [Lucena’s 1497 smothered mate pattern](https://www.chess.com/blog/batgirl/the-smothered-mate-or-philidors-legacy)
- [Ruy López and the 1561 opening analysis](https://www.newinchess.com/media/wysiwyg/product_pdf/7774.pdf#page=13)
- [Réti’s diagonal king maneuver in a 1921 study](https://www.arves.org/arves/index.php/en/endgamestudies/instructive-studies)

### Instructor voice

Settings → Instructor voice has a Listen button and independent Lessons and Games switches. Both start off. The included Northern English male voice runs locally using Piper and ONNX Runtime. It needs a recent Android System WebView with WebAssembly SIMD and sufficient memory. The first phrase takes time to load. Speech does not require the microphone, a system voice pack or an account. See NOTICE for the voice license and attribution.

## Analysis

Open Settings and select Analysis & indicators to turn on Natural notation. Moves such as Nf3 then read as Knight to f3. Saved moves, engine input and exports keep standard notation. On Board the move list sits below the board on phones and beside it on wider displays. Tap a move for details or use Analysis to step through the game.

Step through the game on the Analysis board. Select a move to see the suggested alternative, opponent threats and the continuation. Tap each move in the engine line to play it out. The coaching text explains detected tactical patterns and possible replies. A threat is a possibility and may be avoidable. The position and analysis change as Stockfish searches deeper.

## Account and privacy

Open Settings and select Account. Sign in or create a Knightspeed account directly. For ChatGPT, use the browser button, request a five-minute pairing code at https://knightspeed.carefulwasp1.chatgpt.site/#account and enter it on your phone. Replacing the phone invalidates the previous pairing. Pairing never enables sharing. To save a replay, select the current game or open an archived game, then use Save replay online in Settings. It sends moves, starting position, time control and any clock flag. No video or photos are attached to a replay. Save again to update the same move sequence.

Guests can opt in to anonymous corrections without signing in. These include the two layouts, mode, optional reason, event type, app version and submission time. No photo or device ID is included. Daily cleanup removes guest records older than seven days. Signing in turns guest sharing off.

Share corrections is optional. When enabled it submits board states when a camera move is added, a camera undo is confirmed, a live board edit changes the game, or a corrected scan is applied. These examples can include ordinary takebacks. The site stores both arrangements, event type, optional reason, tracking mode, version and submission time. Comparing identical boards sends a report only with a reason. A second opt-in permits a single 320 by 320 JPEG of the board from before the change, only when a suitable frame is available. Signed-in players can separately enable board replay and interface replay. At most twelve frames of the last four seconds are held in memory while tracking. A confirmed correction can attach the frames as one JPEG contact sheet in place of a photo. Board replay uses cropped squares. Interface replay reconstructs the clocks, moves, grades and tracker messages. No microphone or system screenshots are used. If the grid is misplaced it could show a hand or background. No offline photo queue is used. See Corrections to inspect and remove your data. Turning off sharing applies to new reports. The site blocks photo reads at seven days and deletes them on review or cleanup. Reports and games can be removed separately or by deleting your account.

## Tracking in 3.0

Start in Camera, keep all four corners visible and tap Track when the labels line up. In Settings, Full auto uses extra checks for tall pieces and forced replies. Automatic stays the default. A saved set is optional. In Scan board, learn only with the pieces in their starting positions. Each kept view contributes samples. The fresh scan checks them before saving.

If the stand shifts, give the grid time to settle. The tracker keeps the last accepted position through a lost view. The optional gyroscope helps detect rotation. Avoid playing additional moves while the board is out of frame. If Move unclear persists, tap Compare, then add a missed move or confirm the matching board. Reposition a lamp when glare covers the pieces.

See the [vision research](training/research.md), [trial results](training/validation.md) and [3D and training tools](training/README.md). The four models are procedural approximations. The APK retains the previous neural piece model.

## Camera zoom and tracking

Tap Auto over the live preview to change zoom. Phones that expose an ultrawide camera show an extra shortcut below 1× in the camera and lesson setup. Knightspeed queries track capabilities first and can switch to Android Camera2 for wider fields of view. If the lens is unavailable it returns to the default camera. The native fallback uses an in-memory frame buffer and may have lower frame rates. Zoom above 1× is digital. The preview and vision pipeline use the same crop. Keep all four corners visible and allow the grid to settle. Return to Auto for automatic framing. Zoom cannot recover detail lost at the sensor.

If several pieces can reach a destination, the tracker compares each origin against empty squares of matching color before and after the move. Weak transfers can be recovered when a source clears and the destination changes consistently. Synthetic regression cases cover angled H1 and A8 views, a low-contrast white piece and competing queen and pawn origins. This does not guarantee accuracy with other pieces, actual shadows or heavy occlusion.

## Camera lighting

Low-light boost starts on. It measures board brightness before tracking, reduces small pixel fluctuations and increases contrast when needed. It also brightens the preview. The tracker keeps the same gain during play so a passing hand cannot change the whole board's brightness. Open the rear camera and go to Settings to turn on the lamp. The lamp requires torch support from both the camera and Android WebView. It turns off when the camera closes. When changing lighting during play, keep the position unchanged until Tracking returns. The new lighting needs a fresh camera reference.

## Sound and move feedback

In Settings, open Sound & touch with five independent levels. Check and checkmate share a volume slider and have separate preview buttons. Buttons, processing, move registration, move grades and haptics default on. Previously saved levels and mutes are kept. A short processing click precedes registration. The Bounce check and three-part checkmate cues follow the end of the move grade by 90 ms. When grades are muted or unavailable the king cue can play on its own. Each of the 12 grades has a separate sound from an edited Sound foley session. Scrolls and navigation are silent. Android system haptic preferences apply.

Clocks count down only on the unobstructed Camera tab. Board, Analysis, History, Learn, menus and dialogs hold both clocks and suspend automatic move entry. A manually paused clock stays paused. A result freezes the clock and starts deeper analysis. Tap End game to save and review.

Under Analysis & indicators, open Move indicators and choose Ski trails, Classic or Off. One to three stripes mark Good, Excellent and Best. Blue peaks mark Great and Brilliant. Yellow, orange and red diamonds show Inaccuracy, Mistake and Blunder. A crossed diamond marks a Miss. Book, Forced and Tricky come last. The legend in Analysis shows all 12 grades. Off hides live feedback. Grades remain available for review.

The active player's background fades to green. A pause symbol beside the time shows a stopped clock. Tap the underlined last move to see the piece, origin, destination, capture and check. Played and Best compare positions on the same board. A blue arrow shows the move played, green shows a best move. Attacks overlays up to three distinct squares the opponent can capture on the next turn, prioritizing high-value targets. Red arrows show legal replies whether or not they are good moves. The list button jumps to the move record. Analysis also has a tappable evaluation chart and expandable tactics and grade counts.

When a move cannot be confirmed, amber squares show where the camera detected changes. Tap the warning to inspect the expected board or enter a missed move. A change can also come from a shadow or hand. Only a legal move can advance the game. With move indicators on, the turn bar shows Stockfish’s preferred alternative for a poor move after evaluation.

## Camera motion and displaced pieces

Acquisition retries the grid search at a diagonal when needed. Once locked, corner marks replace the interior grid. Local colour and texture checks look for pieces that shifted within a square. A sustained disappearance can show Check followed by the affected square. Put the piece back to clear the warning, or tap the warning to add a missed move. This never changes the position by itself. A shifted piece and a real move can look alike, especially in dim light.

See [replay results and 3D test instructions](training/validation.md). The simulator runs on a development computer. Live tracking still runs locally on Android.

## Tracking logs

Expand Tracking log in Settings and turn on Record tracking log before playing. Save log exports a JSON file using the Android file picker. Export after play because leaving the app pauses the clock and closes the camera. Clear log removes the local entries. Switch recording off to stop collecting new events. The default is off.

The log holds up to 1,600 recent events, including timestamps, board positions, moves, clock snapshots, raw tracking states, tentative moves and the strongest square changes. Square values are relative differences from the camera reference, not probabilities. No camera images or audio are recorded. The app does not upload logs.

## Play

1. Set the time control at the top. The second number is the increment in seconds.
2. For a regular game, start with all 32 pieces on their home squares. For a game in progress, tap Set position, clear the squares, place each piece and choose the side to move. The editor assumes no en passant or castling rights outside the starting layout. Tap Open camera and allow access. Keep the full playing area and printed border visible with space for wobble. Hold briefly until the labels settle. Use diffuse light and contrasting pieces. A raised angle works if the square boundaries and piece bases remain visible.
3. Wait for Board found. Check a8, h8, h1 and a1 against the board, use Tools and Rotate grid if needed, then tap Track. If the detector struggles, open Tools, tap Manual and mark those four corners on the frozen picture. Tap the edges of the playing squares, excluding the printed border. Manual mode follows the image around the chosen intersections.
4. The first accepted move starts the other clock. Press Play before White moves to time White from the start. Give each move a moment to settle. Complete castling and captures in one continuous action. Choose promotions on screen.
5. The camera automatically follows small movements. If the grid disappears, bring the whole board back into view. Move detection waits while the grid is lost. The clock keeps running, so pause if necessary. After large rotations check the corner labels. Stop and start tracking again to reset orientation.
6. Switch between Camera and Board while tracking. For a missing move, leave the pieces in place and tap Add move. Tap the original square and then the destination. If a move is suggested, Review move opens the proposed position. Undo removes a suggestion. The board faces the camera and can be rotated. Enter any replies in order and confirm when the two positions match. The app holds the clock during correction and uses one reference frame for the whole batch. It cannot reconstruct thinking time or intermediate frames, so undoing a batch entry requires a manual board check. During tracking, Undo holds the clocks and highlights the squares to restore. Return the pieces and tap Continue once the camera matches the position. If the check is inconclusive, use Verify manually only after checking every highlighted square. Closing the prompt cancels the undo. Confirming restores both clocks to the snapshot before the increment and resumes only if already running. Board-only undo stays paused.
7. Tap Analysis and select a move for the engine recommendation. Settings opens New game. Starting position resets the game. Scan current board keeps the old position until you apply the new one. Both options retain learned samples and save completed moves in History. History keeps the 50 most recent unarchived games. Swipe a saved game left or tap its options to archive or delete. Deletion requires confirmation. Archived games stay on this device until restored or deleted.

## Tracking options

Full auto selects the best supported legal move without asking for confirmation and defaults promotions to a queen. It considers alternative endpoints and the shadow a piece leaves behind. For quick replies to check it can record both moves together when only one response is legal and both pieces show evidence of moving. It keeps watching if the board is obscured or the evidence is too weak. An illegal pair lights up red and the game stays on the same turn until the pieces are corrected. Use Undo or Add move to correct the record during play. A wrong guess can throw off later moves.

Automatic is the default. Select Wait longer in Settings to let pieces settle longer, or Confirm moves to review each proposed move. In confirmation mode the clock continues until you open Review move. A subtle green gradient stays behind the active player during warnings. In Scan board, turn Use saved set off to try the generic model without deleting samples. Saving new samples enables the set again.

For difficult moves the app compares the appearance of each changed square against known empty, white and black examples on the same board colour in the last accepted frame. A separate classifier checks for a transition from occupied to empty and the reverse. When both agree, this path requires four observations. Automatic can also accept a unique legal suggestion after five settled observations and waits for six if saved samples contradict a crop. Four clearly changed squares can resolve as one move and a reply if exactly one legal sequence explains them. Both moves are recorded together, so separate thinking times and intermediate camera frames are unavailable. Outside Full auto, promotions and unresolved changes can require a choice. The usual legal move and capture checks still run independently. No depth sensor or network connection is required.

## Learn your pieces

For regular play, use Track from the known starting position. To tailor recognition to your pieces, arrange all 32 on their starting squares. Tap Open camera, Scan board, Learn my set and confirm the starting layout. Keep the whole board visible and move slowly around it for seven seconds. Change the viewing angle at roughly the height you plan to use. Tap Review to finish early.

Knightspeed selects up to six views using grid visibility, sharpness and differences in angle, perspective and scale. Tap a thumbnail to inspect it. Check the outline, corner labels and piece placement. Drag the corner labels to the edges of the playing squares, excluding any printed border. Rotate the labels if needed, then use the check to keep a view or X to skip it. The next unreviewed view opens automatically. Verify includes only checked views. You can also add an individual view with Scan pieces and Default layout. The known starting layout supplies all labels, so a misplaced piece or incorrect orientation can teach the wrong appearance.

The phone stores sampled grayscale patches and neural features for up to six views. Full camera frames are temporary. Use Settings and Forget learned set to remove the references. The calibration is optional and does not change the game or clock.

Hold the full board in view. Knightspeed reads a fresh frame using the proposed samples and compares all 64 predictions with the default layout. Camera and Detected show the same orientation. Select any retained training angle to inspect the predictions, then return to Fresh scan to confirm. Training views show the samples the model learned from. Only the fresh scan checks a new image. An independent contrast check flags predicted pieces without visible structure at the base. Amber squares differ. Inspect the crops and check orientation, then use Learn this view and rescan if the real board is correct. Rescan only tests another frame without changing the samples. Confirm set saves a matching result. Closing discards the proposed samples. A match on one frame cannot guarantee recognition at other angles or after moves.

If recognition is incomplete, Default layout offers two choices. Save samples only leaves the game intact. Use default layout saves the samples and restores the standard starting position, archiving existing moves. Neither choice counts as a successful recognition test.

For a game in progress, choose Scan board and Read position. Tap a square to see its crop. The green ring marks the base. Check confirms the suggestion and X opens the piece picker. Review amber squares first. The game stays unchanged until you apply the position.

For one difficult piece, choose Add one piece under Scan board. Move the camera closer, center the base and fit the guide to one square. Capture and confirm or correct the crop. The app retains up to 32 individual samples. A new full sweep replaces them. When the grid is lost, Last clear view under Scan board lets you inspect the most recent stable frame from this camera session. It can be out of date.

Select the side to move, apply and verify the camera alignment again before tapping Track. Applying a position begins a new game and moves an existing game to Recent.

During play the saved game determines which piece moved. When ordinary change matching is inconclusive, the classifier checks the side or vacancy of the source and destination before and after the move. This fallback requires visible changes on both squares, a unique legal match and repeat confirmation. Castling, en passant and promotion use the existing pattern checks. The model never replaces the live position automatically. See training/README.md for the model tests and their limits.

## Tracking

The camera uses the same icons as the move list. A flag marks a known opening in Ski trails. Classic uses an open book. A connected area of recent motion can trigger Hand in view for 115 to 210 ms after the last motion. If the view stays different, Check alignment or Check position offers Compare. Restore the position shown, remove your hands and confirm Pieces match to refresh the camera reference without changing moves or clocks. Both recovery dialogs hold the clock until dismissed. A likely legal move can appear first for confirmation. Captures with a nearby shifted piece require four consistent observations when using the additional colour check. Never sync over a missed move. Use Add move first. This is a visual heuristic and a shadow can also trigger it. Checking move indicates that the view is settling or the tracker is verifying a change. The clock continues during a hold. The phone accelerometer, when available, briefly suppresses detection after a jolt. Amber outlines identify the squares being checked. Green feedback confirms a recorded move. The small grade icon sits halfway along the line. Low-contrast moves require repeated evidence on both squares. The faintest matches need four observations with a clear advantage over other legal moves. Leave the board clear until the move appears.

The live camera and Learn set previews use the device video stream directly. Knightspeed requests 60 FPS. The device, lighting and Android WebView determine the delivered frame rate. A transparent overlay shows the latest detected grid. Manual calibration freezes a frame for accurate taps. The tracker samples perpendicular to the lines of the last known board. It fits the perspective from consistent edge matches and falls back to full detection after a jump. During setup, the relative brightness of the two home ranks on each side helps identify White and Black. The tracker checks nearby grid placements for one-square slips. It reads the A–H and 1–8 sequences using local font templates, then compares the printed shapes against those seen when Track was pressed. The shapes remain in memory until capture ends. The camera, OCR and engine run offline.

On unlabelled boards the app uses the checker colours and saved piece arrangement as orientation cues. Check the corner labels before tapping Track. If tracking is lost, move back until the entire board is visible, then give Knightspeed time to recover before moving a piece. The clock continues unless you pause it. For persistent orientation errors, stop and use Manual to mark the four playing corners.

## Limits

The detector looks for both checker intersections and long dark grid lines, fits a perspective transform and compares colour distributions inside each square. It tests changed squares against legal moves from the tracked position. An offline classifier can suggest a position and provide extra evidence for weak square changes. Piece identities can be wrong, especially on unfamiliar sets. Stylized fonts, clipped borders, very low angles, overlapping pieces, blur, glare, hands and low-contrast captures can cause missed or incorrect moves. Recognition latency counts against the mover. Use a dedicated clock for rated competition. The app pauses in the background. Detection targets one sample every 45 milliseconds, so the grid can briefly lag behind the picture during movement.

Both Stockfish 19 editions are packaged offline as single-threaded WebAssembly workers from stockfish@19.0.2. Settings lets you switch between Lite and Standard. Lite is the default and uses a smaller evaluation network. Standard includes the full network and requires more memory and startup time. Only one engine runs at a time. Changing editions clears cached evaluations and restarts any active deep review. Saved grades retain their original edition until reviewed again. Settings offers live depths 6, 8, 10 and 12 and review depths 14, 16 and 18. The defaults are 10 and 14. Higher depths can take longer and use more battery.

A finished game starts a deeper review automatically. Open Analysis to see progress or stop it. To review a saved game, open History, select the game and tap Reanalyze game. Opening Analysis holds both clocks and pauses automatic move entry. Results replace the earlier grades as each move completes. Automatic review reuses completed evaluations. Reanalyze game starts a fresh search. Tap a move for its engine and search depth. The depth is the requested search target. Forced mates can resolve sooner.

The 12 indicators use local rules. For live play, Stockfish first compares two lines three plies below the selected depth, then searches one line at the requested depth. The preliminary gap is used only if the two searches agree on the best move. This can change recommendations and grades. Review compares both lines at full depth. Sacrifices, tactical motifs and missed advantages are estimated. Book covers a small built-in opening repertoire. Tap a category in Analysis for its definition and moves. Grades can differ from other services. Tactics include geometric forks, checks, captures and special moves. Open Insights & tactics for each side’s patterns and tap a move for details. The explanations use the engine's preferred move and reply.

A single-game Lichess performance estimate appears after ten scored turns for that player, excluding White’s first move. It accounts for the time control when the clock runs, early mistakes and how much each move changes the advantage. The Stats info button explains missing estimates. Suggest games, computer players, custom positions and incomplete analysis are excluded. [Validation on annotated online games](training/validation.md#rating-estimate) found an average error of 280 points with time controls and 289 without. Over-the-board results may differ. This cannot establish a FIDE rating.

See [recording trials and rating evaluation](training/validation.md) for measurements and limitations.

## Build and test

Install curl, sha256sum, Node.js, Java 21, zip, Android platform 35, Android build tools 35.0.0 and Eclipse ECJ 3.38.0. Set BUILD_TOOLS to the build tools directory, ANDROID_JAR to the platform android.jar file and ECJ to the compiler jar. Run npm ci and npm run build. A local test key is created in out. Keep it to install later builds over this one.

The first web build fetches the pinned Northern English voice model from Hugging Face and verifies the SHA-256 digest in voice-assets.sh. Later builds reuse out/northern.onnx. The APK includes the voice and both chess engines.

For browser tests run npm run web and serve www on localhost port 3123 with python -m http.server 3123 -d www --bind 127.0.0.1. Run npm test in a second terminal with Chromium at /usr/bin/chromium. Tests use the same web assets as the APK and a synthetic video stream. They do not test Android permission handling or real hardware.

The launcher, camera illustration, favicon and header share the paths in src/brand.mjs. The web build generates the Android vector and HTML via branding.mjs.

See NOTICE and LICENSE for attribution, engine source and license terms.

## 2.15 tracking experiment

The detector comparison used ten selected before-and-after pairs and nine hand-in-frame examples from two screen recordings. Each pair used a fixed manually marked grid. The recordings include the old app's highlights, lines and icons on top of the camera pixels. This small development sample is useful for comparing failure modes. It cannot establish live camera accuracy.

| Standalone candidate rule | Correct moves out of 10 | Incorrect moves out of 10 | No candidate | Suggestions on 9 hand frames |
| --- | ---: | ---: | ---: | ---: |
| Occupancy transitions alone | 3 | 0 | 7 | 3 |
| Nearest examples on matching square colours | 5 | 0 | 5 | 1 |
| Occupancy with spatial and competing-change checks | 2 | 0 | 8 | 0 |

All counts precede the app's motion and multi-frame checks. None of these standalone rules covers all moves. In 2.15 the fallback required agreement and the d2 to d3 replay offered the move for review. With the same frame pair in 2.16, Automatic recorded d3 and switched to Black without a tap. This is a regression case, not an accuracy estimate.
