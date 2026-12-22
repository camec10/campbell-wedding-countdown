# Fix the tall photo crop and warn about small photos

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Photos looked blurry on phones. The width and height attributes added to each picture were setting its height, so on a phone a landscape photo was shown in a tall 350 × 520 frame and a 1,200 px wide photo was enlarged about 1.7 times. The style sheet's own shapes now decide the height, and the same photo is shown smaller than its real size. The admin Photos screen also warns when a picture is narrower than its place needs (WS-AD-6): Home 2400 px, Villa 1400, attire 1100, wedding party 500.
