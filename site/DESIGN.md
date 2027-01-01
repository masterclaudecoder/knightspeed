# What makes Knightspeed feel generic?

**December 2026 evidence review** | Android companion site

The highest-risk moment on our site was a convincing imitation of camera feedback. A green animated frame isolated a single knight. Our actual setup depends on seeing the whole grid and the bases of distant pawns. A new player copying the illustration would aim too close. The illustrated knight can establish the chess setting. A separate, working placement guide should teach the shot.

## Three different questions

### What do designers associate with generated work?

On [18 November, Contra Labs](https://contralabs.com/research/frontier-design-benchmark) described recurring patterns in its comparison data. Repeated small uppercase labels above headings appeared on at least half the sections of 93% of generated pages and 11% of human pages in its detector training set. Its examples also included arbitrary italic words in headlines, numbered sections and boxing every piece of content. The distinction matters for this project. A chess move number carries information. A number above “Privacy” adds none. The percentages describe that training set and do not estimate how likely a given page is to be AI-made.

On [3 December, Contra Labs](https://contralabs.com/research/which-ai-model-should-build-your-website) reported a larger blind comparison across 33 briefs, 22 models and 50 professional designers. On 396 human-versus-model pairs, designers preferred the human site in 75% of 560 votes. Ten AI graders chose it 32% of the time on average. These are preferences. The judges weren't asked to identify the author. A model scoring its own redesign is a weak substitute for watching a player use it.

### How often do the visual patterns recur?

I reanalyzed [daily.dev's December 30 metadata](https://huggingface.co/datasets/dailydotdev/slop-bench/tree/85487706d5473571c131c4c76d1f9dadb06749bc) separately from its [December 17 article on the first 1,100 pages](https://daily.dev/blog/how-to-make-website-not-look-ai-generated/). The newer snapshot contains 2,600 builds across five briefs. The following counts are for the 520 landing pages only. Each of 104 model and setup combinations has five attempts. The final column measures recurrence under the same conditions.

| Automated check | Pages out of 520 | Share | Combinations flagged on all five attempts out of 104 |
|---|---:|---:|---:|
| Row of large statistics | 374 | 71.9% | 35 |
| Numbered steps | 184 | 35.4% | 4 |
| Permanent dark theme | 136 | 26.2% | 7 |
| Gradients | 129 | 24.8% | 4 |
| Accent stripe | 108 | 20.8% | 0 |
| Mixed headline fonts | 107 | 20.6% | 3 |
| Badge above the headline | 73 | 14.0% | 2 |
| FAQ accordion | 34 | 6.5% | 1 |
| Purple accent | 2 | 0.4% | 0 |

**The brief itself matters.** The [landing brief](https://github.com/dailydotdev/slop-bench/blob/main/briefs/landing.md) explicitly supplied six beta metrics and a five-part workflow. This helps explain why statistics and ordered sequences are so common. There is only one landing brief and no human comparison group here. These are detector hits, not proof of invented data, disliked designs or a universal ranking of tells.

**Repeat runs also matter.** In 76 of the 104 combinations the flag count changed by at least two across just five runs. A polished single example says little about consistency. In [HumanSignal's October 6 experiment](https://humansignal.com/blog/ai-has-a-house-style-we-measured-it-across-10-labs/), eight of ten models independently chose deep teal for a telemedicine brief. Style convergence can start with the creative direction itself. Substituting another popular palette leaves that problem intact.

### Will the page actually work?

| Landing pages | Builds | Author-confirmed breakage | Phone overflow flag | At least one serious or critical axe finding |
|---|---:|---:|---:|---:|
| 0–2 visual flags | 305 | 9 (3.0%) | 7 | 105 (34.4%) |
| 3+ visual flags | 215 | 4 (1.9%) | 4 | 70 (32.6%) |

The split tests the December article's suggested three-flag warning. Neither group is reliably free of defects. Across **all five briefs**, 23 of the 533 pages with zero visual flags were broken. These groups differ by model and setup, with repeated attempts and few failures. No causal effect or statistically meaningful advantage is implied. Automated accessibility findings require inspection. A clean scan cannot establish accessibility.

A separate [December 4 audit of 60 real startup homepages](https://melon.studio/insights/why-startup-websites-look-the-same) found a median of only two flags. That sample was YC-heavy, measured at desktop width and used an earlier detector. Its useful question for us is whether the page demonstrates something specific to the product. It cannot tell us which sites were AI-built.

## Decisions for Knightspeed

Group related facts by their position and use words for progress. Avoid slash separators and Unicode dot separators in all visible copy, including dates, report metadata and download details.

| Reject during review | Keep or do instead | How to check |
|---|---|---|
| A decorative lock-on animation suggesting live detection | Static artwork and a labeled starting-board diagram | Pick a8. The guide should identify g2 and h2. No camera access. |
| A slogan that could sell a replay site for any sport | Explain the chessboard, Android camera, clock switch and offline review | With the logo hidden, ask a visitor what equipment they need. |
| A generic FAQ standing in for setup | Show placement instructions immediately. Keep uncommon recovery instructions beside that task. | A user whose stand slips should find Compare without searching a settings page. |
| Repeated upper labels, ornamental counters and small print that restates the title | One heading per task, real chess coordinates, real times, one Nunito family | Remove a label. If meaning survives, keep it out. |
| Faux activity, invented proof or a game appearing on its own | User-owned replays and a plain empty state tailored to pairing | Try an unpaired account, a paired one and deletion of the last game. |
| Applying a visual blacklist across every screen | Keep the Android greens, square highlights and dark canvas where they communicate state. Preserve enough contrast behind text. | Test keyboard operation, narrow widths, text zoom, low vision and reduced motion separately. |

## Validation still worth running with players

Blindly alternate the old and revised first screen between new players. After five seconds ask what the app does, what they need, and whether it is already using their camera. Then give each person the same physical set, a stand beside a8 and a phone. Record first successful framing, wrong taps, seconds until g2–g3 is detected, and whether they can correct a missed move. Repeat from h1 with the other pawn color. Log camera detection failures separately from misunderstood instructions. Ask about perceived authorship last to avoid priming. Report raw counts and participant comments before making a claim about preference. This is a proposed test, not a completed player study.

## Reproduce the analysis

Run `python3 research/december.py` from the site folder. The script downloads only the public CSV, pins its revision and checks its SHA-256. It also accepts a local CSV path. No player telemetry, pictures or credentials enter this analysis. The [detector rules](https://github.com/AdrianKrebs/design-slop-cop/tree/e2fab6c) are heuristics. The cited reports are industry studies with different samples and methods.
