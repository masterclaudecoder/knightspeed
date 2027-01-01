"""Fit a small candidate scorer. Hold out entire rendering styles for testing."""

import json, sys
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from table import cases

names, rows, labels, samples = zip(*(json.loads(line) for line in open(sys.argv[1])))
x, y = np.array(samples), np.array(labels)
g = np.array([cases[n][0] for n in names])


def fit(mask, cols):
    return GradientBoostingClassifier(
        n_estimators=48,
        max_depth=3,
        learning_rate=0.13,
        min_samples_leaf=9,
        random_state=33,
    ).fit(x[mask, :][:, cols], y[mask], sample_weight=1 + 3 * y[mask])


for cols in (
    []
    if "--quick" in sys.argv
    else [range(15), [i for i in range(36) if i not in (21, 28, 35)], range(36)]
):
    scores = np.zeros(len(y))
    for group in np.unique(g):
        clf = fit(g != group, cols)
        scores[g == group] = clf.decision_function(x[g == group, :][:, cols])
    for cutoff in [0, 1.5, 3]:
        select = scores >= cutoff
        print(
            len(cols),
            cutoff,
            "TP FP FN",
            y[select].sum(),
            (1 - y[select]).sum(),
            y[~select].sum(),
            flush=True,
        )
clf = fit(g >= 0, range(15))


def dump(t, j=0):
    if t.children_left[j] < 0:
        return round(clf.learning_rate * t.value[j, 0, 0], 6)
    return [
        int(t.feature[j]),
        round(t.threshold[j], 6),
        dump(t, t.children_left[j]),
        dump(t, t.children_right[j]),
    ]


print(clf.feature_importances_.round(3))
json.dump(
    [
        clf._raw_predict_init(x[:1, :15])[0, 0],
        [dump(t.tree_) for t in clf.estimators_[:, 0]],
    ],
    open(sys.argv[2], "w"),
    separators=(",", ":"),
)
