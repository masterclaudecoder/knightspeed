# Knightspeed 3.6.1

[Download for Android](https://github.com/masterclaudecoder/knightspeed/releases/latest) or [visit the player site](https://knightspeed.carefulwasp1.chatgpt.site).

Follow a game with your camera, play a Stockfish opponent or practice on a digital board. Learn includes 36 linked lessons, opening drills and practice from your own games. Enable the offline Northern English instructor in Settings for lessons, games or both.

<p>
  <img src="screenshots/Knightspeed-Learn.png" width="31%" alt="Learn with six chapters">
  <img src="screenshots/Knightspeed-First-moves.png" width="31%" alt="The first chapter with six illustrated lessons">
  <img src="screenshots/Knightspeed-Italian.png" width="31%" alt="Learning the Italian Game one move at a time">
</p>

## Practice from a game

Compare a move from your game with the solution while the board stays in place. Mating puzzles trace the checking line. Short history notes appear for selected positions. This example uses a sample game to demonstrate Fool’s mate.

<p>
  <img src="screenshots/Knightspeed-Puzzle.png" width="38%" alt="A Black mate in one after White plays g4">
  <img src="screenshots/Knightspeed-Solution.png" width="38%" alt="The checking diagonal and a note on Francis Beale’s 1656 example">
</p>

## Project

The Android app is in android/ (fe5feca), and the Sites Worker is in site/ (ee82649). Each folder has its own setup instructions. Application signing keys, passwords, production data and site secrets are excluded.

The live site is https://knightspeed.carefulwasp1.chatgpt.site. The install buttons prefer the matching GitHub release when it is public. Sites also hosts a copy of the current Android release and corresponding source.

See [the December research and interface checks](site/DESIGN.md) and [the reproducible data analysis](site/research/december.py).

## Publishing

Use the original Android signing key to produce an update. Check the package and signer with aapt and apksigner. Prepare Knightspeed-3.6.1.apk and Knightspeed-3.6.1-source.zip in the same folder. From that folder run python /path/to/publish.py with requests installed. The script prompts for RELEASE_KEY and checks both files against fresh public downloads. For a new release update the version in the app, site validation and changelog, and the publishing script before deploying. Rotate the upload secret in Sites if needed. Keep AUTH_PEPPER stable.

## Player data

Players can create an independent username and password or sign in with ChatGPT. They are separate accounts. Direct Android sign-in and optional pairing both start with sharing off. Anonymous corrections are opt-in, exclude photos and expire at daily cleanup after seven days. Players must separately enable corrections and photo sharing. Access the developer inbox at /#inbox with the verified site owner's ChatGPT identity. Mark each reviewed report complete to remove its crop. The server blocks image reads after seven days. Daily cleanup is scheduled for 03:00 UTC.
