# Balance reports (tools/sim.ts)

Each section is appended by `npm run sim`. Bot policy: see tools/bot.ts. Overrides are sim-only (`--set`), constants.ts untouched.

## 2026-12-07T05:00:58.571Z — easy / meta none — baseline (current constants)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 22.4%** (112/500)
- wave reached: mean 18.58, median 19
- avg total gold earned: 275.1; avg final shop level: 5.92
- avg units by star at end: 1★ 3.12, 2★ 4.66, 3★ 1.65
- avg shards earned: 21.76; stuck battles: 0

```
wave  4 |    1 
wave 13 |    1 
wave 14 |   30 ####
wave 15 |    7 #
wave 16 |   12 #
wave 17 |   50 ######
wave 18 |   32 ####
wave 19 |  208 #########################
wave 20 |   47 ######
clear   |  112 #############
```

## 2026-12-07T05:01:04.293Z — easy / meta full — baseline (current constants)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 99.6%** (498/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 520.8; avg final shop level: 6.00
- avg units by star at end: 1★ 4.50, 2★ 6.99, 3★ 0.28
- avg shards earned: 40.10; stuck battles: 0

```
wave 20 |    2 
clear   |  498 ############################################################
```

## 2026-12-07T05:01:08.656Z — normal / meta none — baseline (current constants)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 6.8%** (34/500)
- wave reached: mean 17.02, median 17
- avg total gold earned: 249.7; avg final shop level: 5.85
- avg units by star at end: 1★ 3.26, 2★ 4.85, 3★ 1.43
- avg shards earned: 28.18; stuck battles: 0

```
wave  4 |    1 
wave 12 |    1 
wave 13 |    7 #
wave 14 |   95 ###########
wave 15 |   29 ###
wave 16 |   48 ######
wave 17 |   98 ############
wave 18 |   51 ######
wave 19 |  112 #############
wave 20 |   24 ###
clear   |   34 ####
```

## 2026-12-07T05:01:15.081Z — hard / meta full — baseline (current constants)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 46.0%** (230/500)
- wave reached: mean 19.40, median 20
- avg total gold earned: 497.5; avg final shop level: 6.00
- avg units by star at end: 1★ 4.74, 2★ 6.73, 3★ 0.30
- avg shards earned: 55.06; stuck battles: 0

```
wave 12 |    1 
wave 14 |    7 #
wave 16 |    3 
wave 17 |   37 ####
wave 18 |   15 ##
wave 19 |   96 ############
wave 20 |  111 #############
clear   |  230 ############################
```

## 2026-12-07T05:05:15.098Z — easy / meta none — PROPOSAL: DIFFICULTY_MULT.easy 0.8 -> 0.72

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.72}}`
- **clear rate: 36.2%** (181/500)
- wave reached: mean 19.11, median 19
- avg total gold earned: 284.7; avg final shop level: 5.94
- avg units by star at end: 1★ 3.04, 2★ 4.57, 3★ 1.75
- avg shards earned: 25.04; stuck battles: 0

```
wave  4 |    1 
wave 13 |    1 
wave 14 |   12 #
wave 15 |    3 
wave 16 |    9 #
wave 17 |   19 ##
wave 18 |   21 ###
wave 19 |  198 ########################
wave 20 |   55 #######
clear   |  181 ######################
```

## 2026-12-07T05:05:21.412Z — easy / meta full — PROPOSAL: DIFFICULTY_MULT.easy 0.8 -> 0.72

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.72}}`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 518.3; avg final shop level: 6.00
- avg units by star at end: 1★ 4.63, 2★ 6.88, 3★ 0.27
- avg shards earned: 40.23; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-07T05:09:21.032Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 36.2%** (181/500)
- wave reached: mean 19.11, median 19
- avg total gold earned: 284.7; avg final shop level: 5.94
- avg units by star at end: 1★ 3.04, 2★ 4.57, 3★ 1.75
- avg shards earned: 25.04; stuck battles: 0

```
wave  4 |    1 
wave 13 |    1 
wave 14 |   12 #
wave 15 |    3 
wave 16 |    9 #
wave 17 |   19 ##
wave 18 |   21 ###
wave 19 |  198 ########################
wave 20 |   55 #######
clear   |  181 ######################
```

## 2026-12-07T05:09:37.069Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 73.2%** (366/500)
- wave reached: mean 19.74, median 20
- avg total gold earned: 298.4; avg final shop level: 5.96
- avg units by star at end: 1★ 3.02, 2★ 4.45, 3★ 1.86
- avg shards earned: 33.65; stuck battles: 0

```
wave  4 |    1 
wave 13 |    1 
wave 14 |    1 
wave 15 |    1 
wave 16 |    1 
wave 17 |    8 #
wave 18 |   13 ##
wave 19 |   43 #####
wave 20 |   65 ########
clear   |  366 ############################################
```

## 2026-12-07T05:09:42.835Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 518.8; avg final shop level: 6.00
- avg units by star at end: 1★ 4.55, 2★ 6.98, 3★ 0.28
- avg shards earned: 40.33; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-07T05:09:46.028Z — normal / meta none

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 17.0%** (51/300)
- wave reached: mean 17.97, median 18
- avg total gold earned: 265.3; avg final shop level: 5.88
- avg units by star at end: 1★ 3.16, 2★ 4.73, 3★ 1.61
- avg shards earned: 33.09; stuck battles: 0

```
wave  4 |    1 
wave 12 |    1 
wave 13 |    3 #
wave 14 |   17 ###
wave 15 |   10 ##
wave 16 |   23 #####
wave 17 |   63 #############
wave 18 |   37 #######
wave 19 |   56 ###########
wave 20 |   38 ########
clear   |   51 ##########
```

## 2026-12-07T05:09:56.082Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.85}}`
- **clear rate: 40.6%** (203/500)
- wave reached: mean 19.08, median 20
- avg total gold earned: 284.9; avg final shop level: 5.94
- avg units by star at end: 1★ 3.04, 2★ 4.58, 3★ 1.77
- avg shards earned: 26.07; stuck battles: 0

```
wave  4 |    1 
wave 13 |    2 
wave 14 |    5 #
wave 15 |    4 
wave 16 |   15 ##
wave 17 |   46 ######
wave 18 |   36 ####
wave 19 |  108 #############
wave 20 |   80 ##########
clear   |  203 ########################
```

## 2026-12-07T05:10:02.300Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.9}}`
- **clear rate: 32.8%** (164/500)
- wave reached: mean 18.77, median 19
- avg total gold earned: 279.1; avg final shop level: 5.93
- avg units by star at end: 1★ 3.06, 2★ 4.65, 3★ 1.71
- avg shards earned: 24.27; stuck battles: 0

```
wave  4 |    1 
wave 12 |    1 
wave 13 |    2 
wave 14 |    8 #
wave 15 |    8 #
wave 16 |   19 ##
wave 17 |   67 ########
wave 18 |   53 ######
wave 19 |  107 #############
wave 20 |   70 ########
clear   |  164 ####################
```

## 2026-12-07T05:10:07.900Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.95}}`
- **clear rate: 23.6%** (118/500)
- wave reached: mean 18.34, median 19
- avg total gold earned: 271.4; avg final shop level: 5.91
- avg units by star at end: 1★ 3.12, 2★ 4.78, 3★ 1.60
- avg shards earned: 22.05; stuck battles: 0

```
wave  4 |    1 
wave 12 |    1 
wave 13 |    2 
wave 14 |   18 ##
wave 15 |   15 ##
wave 16 |   28 ###
wave 17 |   95 ###########
wave 18 |   54 ######
wave 19 |  105 #############
wave 20 |   63 ########
clear   |  118 ##############
```

## 2026-12-07T05:10:17.544Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 33.8%** (169/500)
- wave reached: mean 18.86, median 19
- avg total gold earned: 280.6; avg final shop level: 5.94
- avg units by star at end: 1★ 3.07, 2★ 4.63, 3★ 1.72
- avg shards earned: 24.42; stuck battles: 0

```
wave  4 |    1 
wave 12 |    1 
wave 13 |    1 
wave 14 |    9 #
wave 15 |    5 #
wave 16 |   19 ##
wave 17 |   59 #######
wave 18 |   48 ######
wave 19 |  113 ##############
wave 20 |   75 #########
clear   |  169 ####################
```

## 2026-12-07T05:10:23.716Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 99.8%** (499/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 521.8; avg final shop level: 6.00
- avg units by star at end: 1★ 4.58, 2★ 6.96, 3★ 0.26
- avg shards earned: 40.13; stuck battles: 0

```
wave 20 |    1 
clear   |  499 ############################################################
```

## 2026-12-07T05:10:31.101Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 68.0%** (340/500)
- wave reached: mean 19.67, median 20
- avg total gold earned: 508.7; avg final shop level: 6.00
- avg units by star at end: 1★ 4.69, 2★ 6.82, 3★ 0.27
- avg shards earned: 65.31; stuck battles: 0

```
wave 14 |    1 
wave 15 |    1 
wave 16 |    3 
wave 17 |   23 ###
wave 18 |   14 ##
wave 19 |   45 #####
wave 20 |   73 #########
clear   |  340 #########################################
```

## 2026-12-07T05:40:15.260Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 56.8%** (284/500)
- wave reached: mean 19.46, median 20
- avg total gold earned: 321.2; avg final shop level: 6.00
- avg units by star at end: 1★ 3.11, 2★ 4.41, 3★ 1.98
- avg shards earned: 30.21; stuck battles: 0

```
wave 13 |    1 
wave 14 |    1 
wave 15 |    1 
wave 16 |    7 #
wave 17 |   23 ###
wave 18 |   30 ####
wave 19 |   93 ###########
wave 20 |   60 #######
clear   |  284 ##################################
```

## 2026-12-07T05:40:21.375Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 659.7; avg final shop level: 6.00
- avg units by star at end: 1★ 4.49, 2★ 7.14, 3★ 0.19
- avg shards earned: 40.42; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-07T05:40:26.581Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 31.6%** (158/500)
- wave reached: mean 18.68, median 19
- avg total gold earned: 304.3; avg final shop level: 5.99
- avg units by star at end: 1★ 3.13, 2★ 4.58, 3★ 1.84
- avg shards earned: 38.38; stuck battles: 0

```
wave 12 |    1 
wave 13 |    2 
wave 14 |   14 ##
wave 15 |    8 #
wave 16 |   18 ##
wave 17 |   85 ##########
wave 18 |   51 ######
wave 19 |   84 ##########
wave 20 |   79 #########
clear   |  158 ###################
```

## 2026-12-07T05:40:37.563Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":0.98}}`
- **clear rate: 34.0%** (170/500)
- wave reached: mean 18.86, median 20
- avg total gold earned: 307.8; avg final shop level: 5.99
- avg units by star at end: 1★ 3.09, 2★ 4.55, 3★ 1.88
- avg shards earned: 24.58; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |   12 #
wave 15 |    6 #
wave 16 |   13 ##
wave 17 |   64 ########
wave 18 |   60 #######
wave 19 |   88 ###########
wave 20 |   85 ##########
clear   |  170 ####################
```

## 2026-12-07T05:40:42.752Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `{"DIFFICULTY_MULT":{"easy":1.05}}`
- **clear rate: 22.2%** (111/500)
- wave reached: mean 18.37, median 19
- avg total gold earned: 297.8; avg final shop level: 5.99
- avg units by star at end: 1★ 3.14, 2★ 4.66, 3★ 1.77
- avg shards earned: 21.74; stuck battles: 0

```
wave 12 |    1 
wave 13 |    4 
wave 14 |   19 ##
wave 15 |   12 #
wave 16 |   22 ###
wave 17 |  102 ############
wave 18 |   59 #######
wave 19 |   91 ###########
wave 20 |   79 #########
clear   |  111 #############
```

## 2026-12-07T05:40:46.650Z — normal / meta none

- runs: 400 (seeds 1..400), overrides: `{"DIFFICULTY_MULT":{"normal":1.15}}`
- **clear rate: 11.3%** (45/400)
- wave reached: mean 17.50, median 18
- avg total gold earned: 280.8; avg final shop level: 5.98
- avg units by star at end: 1★ 3.15, 2★ 4.80, 3★ 1.61
- avg shards earned: 30.73; stuck battles: 0

```
wave 12 |    4 #
wave 13 |    6 #
wave 14 |   41 ######
wave 15 |   17 ###
wave 16 |   38 ######
wave 17 |   93 ##############
wave 18 |   49 #######
wave 19 |   68 ##########
wave 20 |   39 ######
clear   |   45 #######
```

## 2026-12-07T05:40:50.554Z — normal / meta none

- runs: 400 (seeds 1..400), overrides: `{"DIFFICULTY_MULT":{"normal":1.2}}`
- **clear rate: 8.3%** (33/400)
- wave reached: mean 17.04, median 17
- avg total gold earned: 272.7; avg final shop level: 5.97
- avg units by star at end: 1★ 3.16, 2★ 4.84, 3★ 1.55
- avg shards earned: 29.04; stuck battles: 0

```
wave 12 |    5 #
wave 13 |   10 ##
wave 14 |   58 #########
wave 15 |   26 ####
wave 16 |   38 ######
wave 17 |  105 ################
wave 18 |   35 #####
wave 19 |   60 #########
wave 20 |   30 #####
clear   |   33 #####
```

## 2026-12-07T05:41:00.105Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 34.0%** (170/500)
- wave reached: mean 18.86, median 20
- avg total gold earned: 307.8; avg final shop level: 5.99
- avg units by star at end: 1★ 3.09, 2★ 4.55, 3★ 1.88
- avg shards earned: 24.58; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |   12 #
wave 15 |    6 #
wave 16 |   13 ##
wave 17 |   64 ########
wave 18 |   60 #######
wave 19 |   88 ###########
wave 20 |   85 ##########
clear   |  170 ####################
```

## 2026-12-07T05:41:06.353Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 661.2; avg final shop level: 6.00
- avg units by star at end: 1★ 4.37, 2★ 7.23, 3★ 0.19
- avg shards earned: 40.13; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-07T05:41:11.412Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 13.4%** (67/500)
- wave reached: mean 17.86, median 18
- avg total gold earned: 288.1; avg final shop level: 5.98
- avg units by star at end: 1★ 3.08, 2★ 4.82, 3★ 1.67
- avg shards earned: 31.67; stuck battles: 0

```
wave 12 |    1 
wave 13 |   11 #
wave 14 |   30 ####
wave 15 |   19 ##
wave 16 |   44 #####
wave 17 |  112 #############
wave 18 |   58 #######
wave 19 |   83 ##########
wave 20 |   75 #########
clear   |   67 ########
```

## 2026-12-07T05:41:18.348Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 69.2%** (346/500)
- wave reached: mean 19.77, median 20
- avg total gold earned: 650.4; avg final shop level: 6.00
- avg units by star at end: 1★ 4.57, 2★ 7.01, 3★ 0.22
- avg shards earned: 66.24; stuck battles: 0

```
wave 14 |    1 
wave 15 |    2 
wave 16 |    5 #
wave 17 |    9 #
wave 18 |    7 #
wave 19 |   38 #####
wave 20 |   92 ###########
clear   |  346 ##########################################
```

## 2026-12-07T06:16:50.352Z — easy / meta none

- runs: 400 (seeds 1..400), overrides: `none`
- **clear rate: 98.5%** (394/400)
- wave reached: mean 20.00, median 20
- avg total gold earned: 335.8; avg final shop level: 6.00
- avg units by star at end: 1★ 3.00, 2★ 4.24, 3★ 2.12
- avg shards earned: 39.94; stuck battles: 0

```
wave 19 |    2 
wave 20 |    4 #
clear   |  394 ###########################################################
```

## 2026-12-07T06:17:00.377Z — normal / meta none

- runs: 400 (seeds 1..400), overrides: `none`
- **clear rate: 97.3%** (389/400)
- wave reached: mean 19.98, median 20
- avg total gold earned: 335.2; avg final shop level: 6.00
- avg units by star at end: 1★ 3.00, 2★ 4.25, 3★ 2.11
- avg shards earned: 62.08; stuck battles: 0

```
wave 14 |    1 
wave 18 |    1 
wave 19 |    2 
wave 20 |    7 #
clear   |  389 ##########################################################
```

## 2026-12-07T06:20:08.485Z — easy / meta none

- runs: 400 (seeds 1..400), overrides: `none`
- **clear rate: 9.0%** (36/400)
- wave reached: mean 18.79, median 19
- avg total gold earned: 303.0; avg final shop level: 5.99
- avg units by star at end: 1★ 3.10, 2★ 4.62, 3★ 1.80
- avg shards earned: 19.02; stuck battles: 0

```
wave 13 |    1 
wave 14 |    3 
wave 15 |   13 ##
wave 16 |   22 ###
wave 17 |   11 ##
wave 18 |   88 #############
wave 19 |   97 ###############
wave 20 |  129 ###################
clear   |   36 #####
```

## 2026-12-07T06:20:14.830Z — normal / meta none

- runs: 400 (seeds 1..400), overrides: `none`
- **clear rate: 1.0%** (4/400)
- wave reached: mean 17.25, median 18
- avg total gold earned: 275.4; avg final shop level: 5.99
- avg units by star at end: 1★ 3.17, 2★ 4.87, 3★ 1.53
- avg shards earned: 27.00; stuck battles: 0

```
wave 12 |    2 
wave 14 |   24 ####
wave 15 |   44 #######
wave 16 |   81 ############
wave 17 |   42 ######
wave 18 |  107 ################
wave 19 |   56 ########
wave 20 |   40 ######
clear   |    4 #
```

## 2026-12-07T06:20:26.051Z — easy / meta none

- runs: 300 (seeds 1..300), overrides: `{"ATK_GROWTH":1.03}`
- **clear rate: 91.7%** (275/300)
- wave reached: mean 19.96, median 20
- avg total gold earned: 334.8; avg final shop level: 6.00
- avg units by star at end: 1★ 2.99, 2★ 4.26, 3★ 2.11
- avg shards earned: 38.33; stuck battles: 0

```
wave 17 |    1 
wave 18 |    1 
wave 19 |    8 ##
wave 20 |   15 ###
clear   |  275 #######################################################
```

## 2026-12-07T06:20:32.831Z — easy / meta none

- runs: 300 (seeds 1..300), overrides: `{"ATK_GROWTH":1.045}`
- **clear rate: 71.3%** (214/300)
- wave reached: mean 19.89, median 20
- avg total gold earned: 330.8; avg final shop level: 6.00
- avg units by star at end: 1★ 3.02, 2★ 4.23, 3★ 2.11
- avg shards earned: 33.51; stuck battles: 0

```
wave 14 |    1 
wave 16 |    3 #
wave 18 |    2 
wave 19 |   11 ##
wave 20 |   69 ##############
clear   |  214 ###########################################
```

## 2026-12-07T06:20:38.911Z — easy / meta none

- runs: 300 (seeds 1..300), overrides: `{"ATK_GROWTH":1.06}`
- **clear rate: 39.3%** (118/300)
- wave reached: mean 19.63, median 20
- avg total gold earned: 321.9; avg final shop level: 6.00
- avg units by star at end: 1★ 3.02, 2★ 4.35, 3★ 2.02
- avg shards earned: 26.12; stuck battles: 0

```
wave 14 |    1 
wave 15 |    5 #
wave 16 |    4 #
wave 17 |    1 
wave 18 |   12 ##
wave 19 |   38 ########
wave 20 |  121 ########################
clear   |  118 ########################
```

## 2026-12-07T06:20:51.468Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 41.6%** (208/500)
- wave reached: mean 19.65, median 20
- avg total gold earned: 322.7; avg final shop level: 6.00
- avg units by star at end: 1★ 3.03, 2★ 4.35, 3★ 2.03
- avg shards earned: 26.69; stuck battles: 0

```
wave 14 |    1 
wave 15 |    7 #
wave 16 |    6 #
wave 17 |    3 
wave 18 |   19 ##
wave 19 |   61 #######
wave 20 |  195 #######################
clear   |  208 #########################
```

## 2026-12-07T06:21:01.856Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 99.0%** (495/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 656.2; avg final shop level: 6.00
- avg units by star at end: 1★ 4.47, 2★ 7.11, 3★ 0.21
- avg shards earned: 39.81; stuck battles: 0

```
wave 20 |    5 #
clear   |  495 ###########################################################
```

## 2026-12-07T06:21:11.505Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 11.4%** (57/500)
- wave reached: mean 18.79, median 19
- avg total gold earned: 304.0; avg final shop level: 5.99
- avg units by star at end: 1★ 3.05, 2★ 4.64, 3★ 1.81
- avg shards earned: 31.60; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |    2 
wave 15 |   32 ####
wave 16 |   23 ###
wave 17 |   14 ##
wave 18 |   88 ###########
wave 19 |  108 #############
wave 20 |  174 #####################
clear   |   57 #######
```

## 2026-12-07T06:21:21.326Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 29.6%** (148/500)
- wave reached: mean 19.22, median 20
- avg total gold earned: 623.6; avg final shop level: 6.00
- avg units by star at end: 1★ 4.67, 2★ 6.98, 3★ 0.18
- avg shards earned: 47.33; stuck battles: 0

```
wave 14 |    4 
wave 15 |    4 
wave 16 |   14 ##
wave 17 |   26 ###
wave 18 |   57 #######
wave 19 |   99 ############
wave 20 |  148 ##################
clear   |  148 ##################
```

## 2026-12-07T06:21:34.986Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 35.8%** (179/500)
- wave reached: mean 19.57, median 20
- avg total gold earned: 320.4; avg final shop level: 6.00
- avg units by star at end: 1★ 3.03, 2★ 4.36, 3★ 2.01
- avg shards earned: 25.33; stuck battles: 0

```
wave 14 |    2 
wave 15 |    7 #
wave 16 |    8 #
wave 17 |    4 
wave 18 |   22 ###
wave 19 |   81 ##########
wave 20 |  197 ########################
clear   |  179 #####################
```

## 2026-12-07T06:21:44.790Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 97.8%** (489/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 659.7; avg final shop level: 6.00
- avg units by star at end: 1★ 4.46, 2★ 7.11, 3★ 0.22
- avg shards earned: 39.52; stuck battles: 0

```
wave 19 |    2 
wave 20 |    9 #
clear   |  489 ###########################################################
```

## 2026-12-07T06:21:53.764Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 11.4%** (57/500)
- wave reached: mean 18.79, median 19
- avg total gold earned: 304.0; avg final shop level: 5.99
- avg units by star at end: 1★ 3.05, 2★ 4.64, 3★ 1.81
- avg shards earned: 31.60; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |    2 
wave 15 |   32 ####
wave 16 |   23 ###
wave 17 |   14 ##
wave 18 |   88 ###########
wave 19 |  108 #############
wave 20 |  174 #####################
clear   |   57 #######
```

## 2026-12-07T06:22:04.076Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 66.6%** (333/500)
- wave reached: mean 19.83, median 20
- avg total gold earned: 651.4; avg final shop level: 6.00
- avg units by star at end: 1★ 4.53, 2★ 7.05, 3★ 0.21
- avg shards earned: 64.61; stuck battles: 0

```
wave 15 |    1 
wave 18 |   10 #
wave 19 |   60 #######
wave 20 |   96 ############
clear   |  333 ########################################
```

## 2026-12-07T07:38:10.173Z — easy / meta none

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 48.3%** (145/300)
- wave reached: mean 19.73, median 20
- avg total gold earned: 326.1; avg final shop level: 5.99
- avg units by star at end: 1★ 3.10, 2★ 4.24, 3★ 2.06
- avg shards earned: 27.96; stuck battles: 0

```
wave 15 |    1 
wave 16 |    2 
wave 17 |    1 
wave 18 |   10 ##
wave 19 |   44 #########
wave 20 |   97 ###################
clear   |  145 #############################
```

## 2026-12-07T07:38:16.384Z — easy / meta full

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 100.0%** (300/300)
- wave reached: mean 20.00, median 20
- avg total gold earned: 654.2; avg final shop level: 6.00
- avg units by star at end: 1★ 4.48, 2★ 7.14, 3★ 0.23
- avg shards earned: 40.44; stuck battles: 0

```
clear   |  300 ############################################################
```

## 2026-12-07T07:38:22.908Z — normal / meta none

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 19.7%** (59/300)
- wave reached: mean 19.25, median 20
- avg total gold earned: 310.9; avg final shop level: 5.99
- avg units by star at end: 1★ 3.12, 2★ 4.41, 3★ 1.95
- avg shards earned: 34.59; stuck battles: 0

```
wave 15 |    6 #
wave 16 |    6 #
wave 17 |    7 #
wave 18 |   45 #########
wave 19 |   61 ############
wave 20 |  116 #######################
clear   |   59 ############
```

## 2026-12-07T07:38:29.810Z — hard / meta full

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 97.3%** (292/300)
- wave reached: mean 19.99, median 20
- avg total gold earned: 652.6; avg final shop level: 6.00
- avg units by star at end: 1★ 4.46, 2★ 7.14, 3★ 0.23
- avg shards earned: 80.05; stuck battles: 0

```
wave 18 |    1 
wave 20 |    7 #
clear   |  292 ##########################################################
```

## 2026-12-07T07:38:38.224Z — easy / meta none

- runs: 200 (seeds 1..200), overrides: `{"BASE_CRIT":0}`
- **clear rate: 41.5%** (83/200)
- wave reached: mean 19.73, median 20
- avg total gold earned: 325.1; avg final shop level: 5.99
- avg units by star at end: 1★ 3.03, 2★ 4.39, 3★ 2.02
- avg shards earned: 26.66; stuck battles: 0

```
wave 16 |    1 
wave 17 |    3 #
wave 18 |    9 ###
wave 19 |   23 #######
wave 20 |   81 ########################
clear   |   83 #########################
```

## 2026-12-07T07:38:42.751Z — hard / meta full

- runs: 200 (seeds 1..200), overrides: `{"BASE_CRIT":0}`
- **clear rate: 95.5%** (191/200)
- wave reached: mean 19.98, median 20
- avg total gold earned: 653.4; avg final shop level: 6.00
- avg units by star at end: 1★ 4.52, 2★ 7.03, 3★ 0.23
- avg shards earned: 77.37; stuck battles: 0

```
wave 18 |    1 
wave 19 |    2 #
wave 20 |    6 ##
clear   |  191 #########################################################
```

## 2026-12-07T07:38:47.252Z — easy / meta none

- runs: 200 (seeds 1..200), overrides: `{"HP_GROWTH":1.13}`
- **clear rate: 21.5%** (43/200)
- wave reached: mean 19.46, median 20
- avg total gold earned: 316.3; avg final shop level: 6.00
- avg units by star at end: 1★ 3.04, 2★ 4.75, 3★ 1.78
- avg shards earned: 22.07; stuck battles: 0

```
wave 15 |    1 
wave 16 |    5 ##
wave 17 |    6 ##
wave 18 |   15 #####
wave 19 |   35 ###########
wave 20 |   95 #############################
clear   |   43 #############
```

## 2026-12-07T07:38:51.742Z — hard / meta full

- runs: 200 (seeds 1..200), overrides: `{"HP_GROWTH":1.13}`
- **clear rate: 91.5%** (183/200)
- wave reached: mean 19.96, median 20
- avg total gold earned: 658.9; avg final shop level: 6.00
- avg units by star at end: 1★ 4.45, 2★ 7.16, 3★ 0.21
- avg shards earned: 77.54; stuck battles: 0

```
wave 16 |    1 
wave 18 |    1 
wave 19 |    1 
wave 20 |   14 ####
clear   |  183 #######################################################
```

## 2026-12-07T07:38:56.609Z — easy / meta none

- runs: 200 (seeds 1..200), overrides: `{"HP_GROWTH":1.135}`
- **clear rate: 20.0%** (40/200)
- wave reached: mean 19.36, median 20
- avg total gold earned: 315.2; avg final shop level: 6.00
- avg units by star at end: 1★ 3.13, 2★ 4.37, 3★ 1.95
- avg shards earned: 21.51; stuck battles: 0

```
wave 14 |    1 
wave 15 |    2 #
wave 16 |    2 #
wave 17 |    6 ##
wave 18 |   20 ######
wave 19 |   46 ##############
wave 20 |   83 #########################
clear   |   40 ############
```

## 2026-12-07T07:39:01.435Z — hard / meta full

- runs: 200 (seeds 1..200), overrides: `{"HP_GROWTH":1.135}`
- **clear rate: 91.0%** (182/200)
- wave reached: mean 19.98, median 20
- avg total gold earned: 655.0; avg final shop level: 6.00
- avg units by star at end: 1★ 4.48, 2★ 7.08, 3★ 0.26
- avg shards earned: 76.97; stuck battles: 0

```
wave 17 |    1 
wave 19 |    1 
wave 20 |   16 #####
clear   |  182 #######################################################
```

## 2026-12-07T07:39:11.038Z — easy / meta none

- runs: 200 (seeds 1..200), overrides: `{"DIFFICULTY_MULT":{"easy":1.06,"normal":1.2,"hard":1.5}}`
- **clear rate: 28.0%** (56/200)
- wave reached: mean 19.50, median 20
- avg total gold earned: 320.5; avg final shop level: 6.00
- avg units by star at end: 1★ 2.93, 2★ 4.50, 3★ 1.97
- avg shards earned: 23.57; stuck battles: 0

```
wave 15 |    1 
wave 16 |    5 ##
wave 17 |    1 
wave 18 |   17 #####
wave 19 |   38 ###########
wave 20 |   82 #########################
clear   |   56 #################
```

## 2026-12-07T07:39:15.296Z — easy / meta full

- runs: 200 (seeds 1..200), overrides: `{"DIFFICULTY_MULT":{"easy":1.06,"normal":1.2,"hard":1.5}}`
- **clear rate: 99.5%** (199/200)
- wave reached: mean 20.00, median 20
- avg total gold earned: 652.3; avg final shop level: 6.00
- avg units by star at end: 1★ 4.45, 2★ 7.16, 3★ 0.18
- avg shards earned: 40.17; stuck battles: 0

```
wave 20 |    1 
clear   |  199 ############################################################
```

## 2026-12-07T07:39:19.772Z — normal / meta none

- runs: 200 (seeds 1..200), overrides: `{"DIFFICULTY_MULT":{"easy":1.06,"normal":1.2,"hard":1.5}}`
- **clear rate: 9.5%** (19/200)
- wave reached: mean 18.57, median 19
- avg total gold earned: 298.6; avg final shop level: 6.00
- avg units by star at end: 1★ 3.07, 2★ 4.78, 3★ 1.67
- avg shards earned: 30.80; stuck battles: 0

```
wave 14 |    4 #
wave 15 |   10 ###
wave 16 |   13 ####
wave 17 |    8 ##
wave 18 |   46 ##############
wave 19 |   44 #############
wave 20 |   56 #################
clear   |   19 ######
```

## 2026-12-07T07:39:24.407Z — hard / meta full

- runs: 200 (seeds 1..200), overrides: `{"DIFFICULTY_MULT":{"easy":1.06,"normal":1.2,"hard":1.5}}`
- **clear rate: 89.0%** (178/200)
- wave reached: mean 19.95, median 20
- avg total gold earned: 654.3; avg final shop level: 6.00
- avg units by star at end: 1★ 4.47, 2★ 7.04, 3★ 0.23
- avg shards earned: 76.73; stuck battles: 0

```
wave 16 |    1 
wave 18 |    1 
wave 19 |    5 ##
wave 20 |   15 #####
clear   |  178 #####################################################
```

## 2026-12-07T07:39:33.789Z — easy / meta none

- runs: 300 (seeds 1..300), overrides: `{"DIFFICULTY_MULT":{"easy":1.03,"normal":1.16,"hard":1.75}}`
- **clear rate: 34.3%** (103/300)
- wave reached: mean 19.64, median 20
- avg total gold earned: 319.7; avg final shop level: 5.99
- avg units by star at end: 1★ 3.13, 2★ 4.30, 3★ 2.02
- avg shards earned: 24.84; stuck battles: 0

```
wave 14 |    1 
wave 15 |    2 
wave 16 |    3 #
wave 17 |    2 
wave 18 |   18 ####
wave 19 |   39 ########
wave 20 |  132 ##########################
clear   |  103 #####################
```

## 2026-12-07T07:39:39.949Z — easy / meta full

- runs: 300 (seeds 1..300), overrides: `{"DIFFICULTY_MULT":{"easy":1.03,"normal":1.16,"hard":1.75}}`
- **clear rate: 100.0%** (300/300)
- wave reached: mean 20.00, median 20
- avg total gold earned: 652.3; avg final shop level: 6.00
- avg units by star at end: 1★ 4.45, 2★ 7.16, 3★ 0.19
- avg shards earned: 40.05; stuck battles: 0

```
clear   |  300 ############################################################
```

## 2026-12-07T07:39:46.210Z — normal / meta none

- runs: 300 (seeds 1..300), overrides: `{"DIFFICULTY_MULT":{"easy":1.03,"normal":1.16,"hard":1.75}}`
- **clear rate: 10.7%** (32/300)
- wave reached: mean 18.96, median 19
- avg total gold earned: 308.0; avg final shop level: 6.00
- avg units by star at end: 1★ 2.99, 2★ 4.62, 3★ 1.83
- avg shards earned: 31.88; stuck battles: 0

```
wave 13 |    1 
wave 14 |    1 
wave 15 |   11 ##
wave 16 |   11 ##
wave 17 |   10 ##
wave 18 |   51 ##########
wave 19 |   68 ##############
wave 20 |  115 #######################
clear   |   32 ######
```

## 2026-12-07T07:39:52.873Z — hard / meta full

- runs: 300 (seeds 1..300), overrides: `{"DIFFICULTY_MULT":{"easy":1.03,"normal":1.16,"hard":1.75}}`
- **clear rate: 65.7%** (197/300)
- wave reached: mean 19.69, median 20
- avg total gold earned: 647.9; avg final shop level: 6.00
- avg units by star at end: 1★ 4.48, 2★ 7.17, 3★ 0.17
- avg shards earned: 65.30; stuck battles: 0

```
wave 15 |    1 
wave 16 |    6 #
wave 17 |    5 #
wave 18 |   10 ##
wave 19 |   29 ######
wave 20 |   52 ##########
clear   |  197 #######################################
```

## 2026-12-07T08:50:37.668Z — easy / meta none — v0.6

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 35.0%** (105/300)
- wave reached: mean 19.57, median 20
- avg total gold earned: 309.0; avg final shop level: 5.85
- avg units by star at end: 1★ 2.92, 2★ 4.76, 3★ 1.76
- avg shards earned: 25.24; stuck battles: 0

```
wave 13 |    1 
wave 15 |    3 #
wave 16 |    4 #
wave 17 |    1 
wave 18 |   13 ###
wave 19 |   62 ############
wave 20 |  111 ######################
clear   |  105 #####################
```

## 2026-12-07T08:50:47.433Z — easy / meta full — v0.6

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 99.7%** (299/300)
- wave reached: mean 20.00, median 20
- avg total gold earned: 631.8; avg final shop level: 6.00
- avg units by star at end: 1★ 7.49, 2★ 5.34, 3★ 0.01
- avg shards earned: 40.08; stuck battles: 0

```
wave 20 |    1 
clear   |  299 ############################################################
```

## 2026-12-07T08:50:55.297Z — normal / meta none — v0.6

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 12.0%** (36/300)
- wave reached: mean 18.74, median 19
- avg total gold earned: 290.9; avg final shop level: 5.79
- avg units by star at end: 1★ 3.01, 2★ 4.83, 3★ 1.64
- avg shards earned: 32.08; stuck battles: 0

```
wave 14 |    4 #
wave 15 |   16 ###
wave 16 |   22 ####
wave 17 |    6 #
wave 18 |   50 ##########
wave 19 |   68 ##############
wave 20 |   98 ####################
clear   |   36 #######
```

## 2026-12-07T08:51:05.918Z — hard / meta full — v0.6

- runs: 300 (seeds 1..300), overrides: `none`
- **clear rate: 64.3%** (193/300)
- wave reached: mean 19.51, median 20
- avg total gold earned: 615.7; avg final shop level: 6.00
- avg units by star at end: 1★ 7.54, 2★ 5.28, 3★ 0.01
- avg shards earned: 63.69; stuck battles: 0

```
wave 12 |    2 
wave 13 |    1 
wave 14 |    1 
wave 15 |    5 #
wave 16 |    9 ##
wave 17 |    1 
wave 18 |   16 ###
wave 19 |   23 #####
wave 20 |   49 ##########
clear   |  193 #######################################
```

## 2026-12-08T12:09:22.515Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 73.4%** (367/500)
- wave reached: mean 19.85, median 20
- avg total gold earned: 341.7; avg final shop level: 6.00
- avg units by star at end: 1★ 3.93, 2★ 4.90, 3★ 2.29
- avg shards earned: 34.08; stuck battles: 0

```
wave 10 |    1 
wave 13 |    1 
wave 14 |    1 
wave 15 |    2 
wave 16 |    1 
wave 17 |    1 
wave 18 |    6 #
wave 19 |   24 ###
wave 20 |   96 ############
clear   |  367 ############################################
```

## 2026-12-08T12:10:10.240Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 99.6%** (498/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 637.2; avg final shop level: 6.00
- avg units by star at end: 1★ 8.58, 2★ 6.28, 3★ 0.02
- avg shards earned: 39.94; stuck battles: 0

```
wave 20 |    2 
clear   |  498 ############################################################
```

## 2026-12-08T12:10:38.552Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 20.8%** (104/500)
- wave reached: mean 19.01, median 20
- avg total gold earned: 316.5; avg final shop level: 6.00
- avg units by star at end: 1★ 4.03, 2★ 5.21, 3★ 2.05
- avg shards earned: 34.97; stuck battles: 0

```
wave 13 |    2 
wave 14 |   10 #
wave 15 |    9 #
wave 16 |   34 ####
wave 17 |   10 #
wave 18 |   62 #######
wave 19 |   88 ###########
wave 20 |  181 ######################
clear   |  104 ############
```

## 2026-12-08T12:10:56.976Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 61.2%** (306/500)
- wave reached: mean 19.41, median 20
- avg total gold earned: 613.1; avg final shop level: 6.00
- avg units by star at end: 1★ 8.62, 2★ 6.24, 3★ 0.01
- avg shards earned: 61.58; stuck battles: 0

```
wave 10 |    1 
wave 12 |    1 
wave 13 |    5 #
wave 14 |    3 
wave 15 |    7 #
wave 16 |   14 ##
wave 17 |    8 #
wave 18 |   39 #####
wave 19 |   33 ####
wave 20 |   83 ##########
clear   |  306 #####################################
```

## 2026-12-08T12:30:58.339Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 73.0%** (365/500)
- wave reached: mean 19.84, median 20
- avg total gold earned: 337.6; avg final shop level: 6.00
- avg units by star at end: 1★ 3.92, 2★ 4.96, 3★ 2.28
- avg shards earned: 33.92; stuck battles: 0

```
wave 10 |    1 
wave 13 |    1 
wave 14 |    1 
wave 15 |    2 
wave 16 |    1 
wave 17 |    1 
wave 18 |    9 #
wave 19 |   22 ###
wave 20 |   97 ############
clear   |  365 ############################################
```

## 2026-12-08T12:31:14.688Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 99.6%** (498/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 587.3; avg final shop level: 6.00
- avg units by star at end: 1★ 7.71, 2★ 7.13, 3★ 0.06
- avg shards earned: 40.71; stuck battles: 0

```
wave 20 |    2 
clear   |  498 ############################################################
```

## 2026-12-08T12:31:27.964Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 22.2%** (111/500)
- wave reached: mean 19.00, median 20
- avg total gold earned: 313.5; avg final shop level: 6.00
- avg units by star at end: 1★ 3.99, 2★ 5.27, 3★ 2.03
- avg shards earned: 35.31; stuck battles: 0

```
wave 13 |    2 
wave 14 |   10 #
wave 15 |    9 #
wave 16 |   31 ####
wave 17 |   15 ##
wave 18 |   66 ########
wave 19 |   81 ##########
wave 20 |  175 #####################
clear   |  111 #############
```

## 2026-12-08T12:31:45.125Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 72.4%** (362/500)
- wave reached: mean 19.62, median 20
- avg total gold earned: 578.1; avg final shop level: 6.00
- avg units by star at end: 1★ 7.81, 2★ 7.05, 3★ 0.06
- avg shards earned: 67.34; stuck battles: 0

```
wave 12 |    1 
wave 13 |    4 
wave 14 |    5 #
wave 15 |    7 #
wave 16 |    6 #
wave 17 |    5 #
wave 18 |   15 ##
wave 19 |   21 ###
wave 20 |   74 #########
clear   |  362 ###########################################
```

## 2026-12-08T12:36:32.085Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 64.0%** (320/500)
- wave reached: mean 19.85, median 20
- avg total gold earned: 334.0; avg final shop level: 6.00
- avg units by star at end: 1★ 3.88, 2★ 5.13, 3★ 2.21
- avg shards earned: 31.94; stuck battles: 0

```
wave 14 |    1 
wave 16 |    2 
wave 17 |    2 
wave 18 |   13 ##
wave 19 |   30 ####
wave 20 |  132 ################
clear   |  320 ######################################
```

## 2026-12-08T12:36:55.124Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 592.3; avg final shop level: 6.00
- avg units by star at end: 1★ 7.58, 2★ 7.25, 3★ 0.03
- avg shards earned: 40.61; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-08T12:37:26.147Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 20.2%** (101/500)
- wave reached: mean 18.87, median 20
- avg total gold earned: 310.0; avg final shop level: 6.00
- avg units by star at end: 1★ 4.07, 2★ 5.46, 3★ 1.84
- avg shards earned: 34.52; stuck battles: 0

```
wave 13 |    3 
wave 14 |    4 
wave 15 |   20 ##
wave 16 |   38 #####
wave 17 |   21 ###
wave 18 |   63 ########
wave 19 |   77 #########
wave 20 |  173 #####################
clear   |  101 ############
```

## 2026-12-08T12:37:43.082Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 68.8%** (344/500)
- wave reached: mean 19.50, median 20
- avg total gold earned: 577.1; avg final shop level: 6.00
- avg units by star at end: 1★ 7.91, 2★ 6.93, 3★ 0.06
- avg shards earned: 64.83; stuck battles: 0

```
wave 11 |    1 
wave 12 |    2 
wave 13 |    1 
wave 14 |    5 #
wave 15 |   10 #
wave 16 |   13 ##
wave 17 |    5 #
wave 18 |   21 ###
wave 19 |   30 ####
wave 20 |   68 ########
clear   |  344 #########################################
```

## 2026-12-08T12:45:01.675Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 23.4%** (117/500)
- wave reached: mean 19.00, median 20
- avg total gold earned: 315.0; avg final shop level: 6.00
- avg units by star at end: 1★ 4.00, 2★ 5.38, 3★ 1.97
- avg shards earned: 35.97; stuck battles: 0

```
wave 11 |    1 
wave 13 |    1 
wave 14 |    4 
wave 15 |   24 ###
wave 16 |   22 ###
wave 17 |   15 ##
wave 18 |   55 #######
wave 19 |   96 ############
wave 20 |  165 ####################
clear   |  117 ##############
```

## 2026-12-08T12:45:02.763Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 63.2%** (316/500)
- wave reached: mean 19.79, median 20
- avg total gold earned: 331.4; avg final shop level: 6.00
- avg units by star at end: 1★ 3.96, 2★ 4.90, 3★ 2.29
- avg shards earned: 31.94; stuck battles: 0

```
wave  9 |    1 
wave 16 |    6 #
wave 17 |    4 
wave 18 |    9 #
wave 19 |   42 #####
wave 20 |  122 ###############
clear   |  316 ######################################
```

## 2026-12-08T12:45:04.975Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 585.5; avg final shop level: 6.00
- avg units by star at end: 1★ 7.65, 2★ 7.18, 3★ 0.05
- avg shards earned: 40.25; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-08T12:45:06.086Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 65.2%** (326/500)
- wave reached: mean 19.45, median 20
- avg total gold earned: 569.2; avg final shop level: 6.00
- avg units by star at end: 1★ 7.85, 2★ 6.99, 3★ 0.04
- avg shards earned: 63.99; stuck battles: 0

```
wave 11 |    1 
wave 12 |    4 
wave 13 |   10 #
wave 14 |    3 
wave 15 |    4 
wave 16 |    9 #
wave 17 |   10 #
wave 18 |   17 ##
wave 19 |   28 ###
wave 20 |   88 ###########
clear   |  326 #######################################
```

## 2026-12-08T12:50:59.201Z — normal / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 18.4%** (92/500)
- wave reached: mean 18.83, median 19
- avg total gold earned: 307.2; avg final shop level: 6.00
- avg units by star at end: 1★ 4.11, 2★ 5.55, 3★ 1.71
- avg shards earned: 33.75; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |    9 #
wave 15 |   12 #
wave 16 |   28 ###
wave 17 |   28 ###
wave 18 |   80 ##########
wave 19 |   98 ############
wave 20 |  151 ##################
clear   |   92 ###########
```

## 2026-12-08T12:51:00.072Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 57.2%** (286/500)
- wave reached: mean 19.69, median 20
- avg total gold earned: 326.3; avg final shop level: 6.00
- avg units by star at end: 1★ 3.92, 2★ 5.16, 3★ 2.06
- avg shards earned: 30.50; stuck battles: 0

```
wave  9 |    1 
wave 14 |    1 
wave 15 |    4 
wave 16 |    4 
wave 17 |    1 
wave 18 |   25 ###
wave 19 |   47 ######
wave 20 |  131 ################
clear   |  286 ##################################
```

## 2026-12-08T12:51:03.016Z — easy / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 589.2; avg final shop level: 6.00
- avg units by star at end: 1★ 7.77, 2★ 7.08, 3★ 0.04
- avg shards earned: 40.36; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-08T12:51:03.649Z — hard / meta full

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 67.0%** (335/500)
- wave reached: mean 19.42, median 20
- avg total gold earned: 574.6; avg final shop level: 6.00
- avg units by star at end: 1★ 8.08, 2★ 6.80, 3★ 0.04
- avg shards earned: 64.45; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |   12 #
wave 15 |    9 #
wave 16 |   11 #
wave 17 |    8 #
wave 18 |   25 ###
wave 19 |   40 #####
wave 20 |   58 #######
clear   |  335 ########################################
```

## 2026-12-08T12:52:04.262Z — easy / meta none

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 61.6%** (308/500)
- wave reached: mean 19.77, median 20
- avg total gold earned: 327.9; avg final shop level: 6.00
- avg units by star at end: 1★ 3.92, 2★ 5.18, 3★ 2.07
- avg shards earned: 31.29; stuck battles: 0

```
wave  9 |    1 
wave 14 |    2 
wave 15 |    1 
wave 16 |    5 #
wave 17 |    2 
wave 18 |   11 #
wave 19 |   40 #####
wave 20 |  130 ################
clear   |  308 #####################################
```

## 2026-12-08T12:55:45.042Z — normal / meta none — SYS-006 출발 준비(gold)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 18.4%** (92/500)
- wave reached: mean 18.83, median 19
- avg total gold earned: 307.2; avg final shop level: 6.00
- avg units by star at end: 1★ 4.11, 2★ 5.55, 3★ 1.71
- avg shards earned: 33.75; stuck battles: 0

```
wave 12 |    1 
wave 13 |    1 
wave 14 |    9 #
wave 15 |   12 #
wave 16 |   28 ###
wave 17 |   28 ###
wave 18 |   80 ##########
wave 19 |   98 ############
wave 20 |  151 ##################
clear   |   92 ###########
```

## 2026-12-08T12:55:46.184Z — easy / meta none — SYS-006 출발 준비(gold)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 61.6%** (308/500)
- wave reached: mean 19.77, median 20
- avg total gold earned: 327.9; avg final shop level: 6.00
- avg units by star at end: 1★ 3.92, 2★ 5.18, 3★ 2.07
- avg shards earned: 31.29; stuck battles: 0

```
wave  9 |    1 
wave 14 |    2 
wave 15 |    1 
wave 16 |    5 #
wave 17 |    2 
wave 18 |   11 #
wave 19 |   40 #####
wave 20 |  130 ################
clear   |  308 #####################################
```

## 2026-12-08T12:55:48.945Z — easy / meta full — SYS-006 출발 준비(gold)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 100.0%** (500/500)
- wave reached: mean 20.00, median 20
- avg total gold earned: 587.2; avg final shop level: 6.00
- avg units by star at end: 1★ 7.71, 2★ 7.14, 3★ 0.05
- avg shards earned: 39.97; stuck battles: 0

```
clear   |  500 ############################################################
```

## 2026-12-08T12:55:49.411Z — hard / meta full — SYS-006 출발 준비(gold)

- runs: 500 (seeds 1..500), overrides: `none`
- **clear rate: 63.2%** (316/500)
- wave reached: mean 19.24, median 20
- avg total gold earned: 563.2; avg final shop level: 6.00
- avg units by star at end: 1★ 8.17, 2★ 6.66, 3★ 0.07
- avg shards earned: 62.43; stuck battles: 0

```
wave 10 |    2 
wave 11 |    2 
wave 12 |    1 
wave 13 |    6 #
wave 14 |   12 #
wave 15 |   11 #
wave 16 |   13 ##
wave 17 |    9 #
wave 18 |   29 ###
wave 19 |   30 ####
wave 20 |   69 ########
clear   |  316 ######################################
```
