# Knightspeed piece recognition

The packaged 271,348-byte model has 67,837 float parameters. It reads an upright 48 by 64 grayscale crop centred above each projected square and predicts empty or one of twelve pieces. The camera estimates the local square size using the projected area. Inference uses four convolutional layers with folded batch normalization, two max pooling stages and two dense layers. A learned set adds local nearest-neighbour comparisons using hidden activations and sampled brightness. No photos or user profiles ship with the APK.

## Measurements

The original 32 by 24 model got 52.2% exact on 1,447 occupied crops. The released model got 62.6% exact and 87.9% correct side on those same crops. These are development results on pooled test and validation splits used in model comparison. Crop scale uses labelled box widths and class-specific size estimates. This benchmark isolates classification and is optimistic for real tracking.

On six photos accepted by the grid and label matching procedure, the shipped JavaScript classified 117 of 192 occupied squares exactly and 370 of 384 squares correctly as white, black or empty. Ground truth here is approximate, based on matching annotated boxes to detected squares. The images overlap the previous evaluation.

For an additional test, the chesscog wooden transfer set supplied two training views and 27 photos of successive game positions. Only the local reference matcher saw the two training views. The neural weights never trained on this set. The test used the known orientation and approximate corners refined offline against internal grid gradients. These results measure piece recognition with good alignment. The photos share a setup and many unchanged pieces. They are not independent games. The matching rule was developed with this collection.

| Reference views | Exact on occupied squares | Exact including empty | Correct side or empty |
| --- | --- | --- | --- |
| None | 353/810 | 1120/1728 | 1475/1728 |
| White | 485/810 | 1381/1728 | 1625/1728 |
| Both | 698/810 | 1594/1728 | 1706/1728 |

These results cannot establish accuracy for live moves, arbitrary wooden sets, decorative designs or moving cameras. Always verify the scan.

## Reproduce

From the repository root run npm ci. Use Python 3.12 with CPU PyTorch 2.6, Pillow, numpy, scipy and pyarrow. Training writes src/pieces.bin. Use a clean working directory for data. See NOTICE for CC BY 4.0 attribution to dopaul and gustoguardian. Images were decoded, converted to grayscale, cropped, shifted, scaled, reflected and augmented with lighting variation and noise. The 7,897 training examples include 1,500 synthetic blanks.

```sh
mkdir -p ../scratch/squares
for split in train test valid; do
  curl -fL "https://huggingface.co/datasets/dopaul/chess-pieces-dominique/resolve/main/data/${split}-00000-of-00001.parquet" -o "../scratch/dominique-${split}.pq"
done
node_modules/.bin/esbuild src/grid.js --bundle --platform=node --outfile=training/detector.cjs
python training/prepare.py ../scratch
node training/maps.cjs ../scratch
python training/train.py ../scratch
node training/evaluate.cjs ../scratch
```

The last step compares exported inference against PyTorch and checks projected squares. The release showed a maximum absolute logit difference below 0.000002 on the parity sample.

For the additional evaluation, obtain the [chesscog transfer learning data](https://github.com/georg-wolflein/chesscog/blob/master/chesscog/transfer_learning/download_dataset.py) by Georg Wölflein and Ognjen Arandjelović as ../scratch/wood.zip. This separate archive is used for testing only.

```sh
OPENBLAS_NUM_THREADS=1 python training/wood.py ../scratch
node training/wood.cjs ../scratch
```

## Tracking and speed tests for 2.7

Run `node lattice.cjs` for 12 generated angles on an engraved board with perspective, a printed border, full home ranks except for an advanced pawn and grain noise. The checks cover four possible orientations, cold detection, one-square errors, fractional shifts and six camera offsets per angle. The offset test requires all four corners within six pixels. Pass the previous grid.js path as an argument to measure the earlier implementation.

After preparing the chesscog photos and rebuilding detector.cjs as described above, run `node training/tracking.cjs ../scratch`. This measures recovery from a known five-pixel horizontal and three-pixel vertical offset per photo against the offline grid estimates. All four corners must be within eight pixels. It does not measure detection from scratch or move accuracy.

With the web build served locally on port 3123, run `node training/speed.cjs` to compare live depth 10 search strategies on 16 positions using Lite. The benchmark excludes worker startup. The independent searches can recommend different moves.

## 3.0 tracking experiments

[Research review](research.md) and [validation](validation.md) cover the measurements and limitations. The APK uses neither a depth camera nor a server. It retains the existing piece recognizer.

Run `python training/measure.py` to print the projected widths and heights estimated from annotated frames. The intrinsics are approximate. The procedural shapes in sets.py use rounded dimensions and manual adjustments. The front edges, colour swatches, material patterns and ornamentation are approximations. The scripts need no original footage. The normal coordinate of the board is Z and one unit is a square width.

After rendering the cases with table.py as in validation.md, this reproduces the classifier comparison. Install scikit-learn and use the same Python environment as the renderer. The experiment is isolated from the production bundle. The table geometry pass recomputes the projected points using the same seeds. The fit command exports the 15-feature version. Pass --quick to skip holdout comparisons.

```sh
python training/pairs.py "$out" "$out/patches"
node training/features.cjs "$out/patches" > "$out/examples.jsonl"
python training/fit.py "$out/examples.jsonl" "$out/votes.json"
```

The feature order and the compact scorer are in training/experiment. votes.json is the trained margin model, unrelated to the convolutional piece weights. Each tree node stores the feature number, threshold, left and right branches. Leaves include the learning rate. The features use the exposure difference function as it stood during the experiment. No set identity or target move is available to the scorer. Three-way holdout by renderer style limits direct leakage between images from one style. It does not separate game sequences.

To build the optional browser viewer, place the generated Knightspeed-*.glb files beside sets.html and serve that folder over HTTP. Include the Three.js MIT notice in the bundle.

```sh
npm install --no-save --package-lock=false three@0.180.0
node_modules/.bin/esbuild training/gallery/main.js --bundle --minify --banner:js="/*! $(cat node_modules/three/LICENSE) */" --outfile="$out/sets.js"
cp training/gallery/sets.html "$out/"
```
