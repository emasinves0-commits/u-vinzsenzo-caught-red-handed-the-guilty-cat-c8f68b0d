# I Have an Alibi

[![make.fun](https://make.fun/badge/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d.svg)](https://make.fun/bounty/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d)
[![rank](https://make.fun/badge/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d/emasinves0-commits/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d/rank.svg)](https://make.fun/bounty/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d)
[![reward](https://make.fun/badge/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d/emasinves0-commits/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d/reward.svg)](https://make.fun/bounty/u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-caught-red-handed-the-guilty-cat-c8f68b0d)

A code-drawn 1024x1024 PNG: a dramatically guilty orange tabby sits beside a
freshly knocked-over coffee mug, one coffee-wet paw still resting on it, a
trail of wet paw prints leading straight back to the suspect, and an evidence
marker numbered 1. The caption insists: "I HAVE AN ALIBI." The mug, helpfully,
is labelled "NOT MINE".

Run it:

```sh
node main.ts            # writes /output/entry.png
bun main.ts out.png     # or pass an output path
```

Pure node/bun builtins (`node:fs`, `node:zlib`); every shape is drawn with
signed-distance functions and the PNG is encoded by hand. No network, no
assets, deterministic output.
