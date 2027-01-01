# Knightspeed 3.5

[Download for Android](https://github.com/masterclaudecoder/knightspeed/releases/latest) or [visit the player site](https://knightspeed.carefulwasp1.chatgpt.site).

Follow a game with your camera, play a Stockfish opponent or practice on a digital board. Learn includes 36 offline exercises on piece movement, special moves, openings, tactics, checkmate and endgames.

<p>
  <img src="screenshots/Knightspeed-Learn.png" width="31%" alt="Learn with six chapters">
  <img src="screenshots/Knightspeed-Endgame.png" width="31%" alt="Avoiding stalemate by underpromoting">
  <img src="screenshots/Knightspeed-Analysis.png" width="31%" alt="Reviewing the Ruy Lopez in natural notation">
</p>

The Android app is in android/ (47af0bc), and the Sites Worker is in site/ (e397324). Each folder has its own setup instructions. Application signing keys, passwords, production data and site secrets are excluded.

The live site is https://knightspeed.carefulwasp1.chatgpt.site. The install buttons prefer the matching GitHub release when it is public. Sites also hosts a copy of the current Android release and corresponding source.

See [the December research and interface checks](site/DESIGN.md) and [the reproducible data analysis](site/research/december.py).

## Publishing

Use the original Android signing key to produce an update. Check the package and signer with aapt and apksigner. Prepare Knightspeed-3.5.apk and Knightspeed-3.5-source.zip in the same folder. From that folder run python /path/to/publish.py with requests installed. The script prompts for RELEASE_KEY and checks both files against fresh public downloads. For a new release update the version in the app, site validation and changelog, and the publishing script before deploying. Rotate the upload secret in Sites if needed. Keep AUTH_PEPPER stable.

## Player data

Players can create an independent username and password or sign in with ChatGPT. They are separate accounts. Direct Android sign-in and optional pairing both start with sharing off. Anonymous corrections are opt-in, exclude photos and expire at daily cleanup after seven days. Players must separately enable corrections and photo sharing. Access the developer inbox at /#inbox with the verified site owner's ChatGPT identity. Mark each reviewed report complete to remove its crop. The server blocks image reads after seven days. Daily cleanup is scheduled for 03:00 UTC.
