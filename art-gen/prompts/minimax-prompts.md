# MiniMax 프롬프트 모음 — 토끼 마을 수비대

이미지 모델은 영어 프롬프트에서 결과가 가장 안정적이라 프롬프트는 영어로 적었어요. 설명은 한국어예요.
결과물은 `art-gen/minimax/` 에 저장돼요. 파일 이름은 아래 각 항목의 `저장 이름`으로 바꿔 두면 이후 작업이 편해요.

> 사용자 레퍼런스 이미지는 다른 작가의 그림일 수 있어요. 참고 이미지로 직접 넣지 말고 아래처럼 말로 묘사한 분위기만 쓰세요.

## 공통 스타일 문장 (모든 프롬프트 끝에 붙이기)

```
soft pastel watercolor sticker illustration, single chubby chibi bunny, 2.3 heads tall, warm cream fur with one soft watercolor shade, light pink inner ears, thin warm brown outline slightly bold, minimal face with small dot eyes and tiny mouth and soft pink cheek blush, short stubby limbs, small round tail, plain white background, centered full body, no text, no watermark, cute cozy storybook mood
```

## 1단계 — 스타일 시안 4장 (하나 고르기)

`text_to_image`, `aspect_ratio: "1:1"`, `n: 4`

```
a bunny village guard holding a small round wooden shield with a carrot emblem, wearing a tiny iron pot helmet with a leaf on top and a sage green scarf, standing in a brave pose, three-quarter side view facing right, [공통 스타일 문장]
```

변형을 보고 싶으면 마지막에 아래 중 하나를 더해 4장씩 다시 뽑아요.
- `, thicker outline, flatter colors` (게임에서 더 잘 읽힘)
- `, softer outline, more watercolor texture` (레퍼런스에 가까움)
- `, slightly sleepy half-closed eyes` (졸린 표정 버전)

고른 1장을 `style-base.png` 로 저장해 주세요. 이게 20종의 기준 토끼가 돼요.

## 2단계 — 직업별 초상화 (기준 토끼를 참고 이미지로)

`image_edit` (참고 이미지: `style-base.png`), 없으면 `text_to_image` 에 같은 문장.

```
same bunny character as the reference, same body, same face, same outline and colors, now dressed as {JOB}: {OUTFIT}, holding {PROP}, three-quarter side view facing right, [공통 스타일 문장]
```

| 저장 이름 | {JOB} | {OUTFIT} | {PROP} |
|---|---|---|---|
| rina.png | village shield guard | tiny iron pot helmet with a leaf, sage green scarf | round wooden shield with a carrot emblem |
| momo.png | slingshot kid | red bandana knotted between the ears, one ear folded | wooden slingshot and an acorn pouch |
| haru.png | forest archer | green leaf hood with ears poking out, short cape | small wooden bow |
| sora.png | herb healer | dandelion flower crown, cream apron | herb bundle staff with a sprout |
| mio.png | frost mage | navy witch hat with snowflake, light blue scarf | crystal staff |
| akane.png | shadow ninja (grey-brown fur) | dark headband, long red muffler | small dagger |
| sera.png | lightning caster | goggles on forehead, purple cape with zigzag trim | lightning wand with sparks |
| noa.png | lucky merchant | merchant cap, brown vest, four-leaf clover pin | big gold coin |
| astra.png | star sage (faint silver shimmer fur) | star crown, navy starry cape | floating open book |
| chrono.png | clock mage | tiny top hat with a clock, lilac scarf | hourglass |
| gamja.png | farmer | straw hat with a wheat stalk, blue overalls | pitchfork |
| jwinun.png | field scout (grey-brown fur) | olive cowl scarf | short sword |
| hodu.png | blacksmith | goggles, leather apron | big hammer |
| somsatang.png | yarn weaver | lace bonnet, lavender dress | glowing yarn string between paws |
| bangul.png | crossbow ranger | slouch cap with a little bell, blue capelet | small crossbow |
| kkuldanji.png | beekeeper | beekeeper hat with short veil, bee-striped shirt | honey dipper and a tiny bee |
| bawi.png | armored knight | knight helm with red plume and ear slots, plate armor | tall tower shield |
| dalbit.png | moon twin-blade swordsman (dark grey fur) | crescent circlet, sheer veil | two curved blades |
| haneul.png | wind archer | feathered teal cap, teal coat with gold trim | ornate longbow |
| dalqueen.png | moon rabbit queen | crown with a crescent moon, white and lavender gown | moon scepter |

같은 토끼로 안 보이면 프롬프트 앞에 `exact same character design as the reference image,` 를 한 번 더 붙여요.

## 3단계 — 적 (선택)

```
a sly weasel bandit villain, darker brown fur, narrowed eyes, sharp silhouette, walking pose facing left, soft pastel watercolor sticker illustration, thin warm brown outline, plain white background, cute but mischievous storybook villain, no text
```
fox scout / armored wolf / crow / mole miner / wolf chief / fox witch 로 바꿔 가며 생성해요. 저장 이름은 `enemy-weasel.png` 처럼요.

## 4단계 — 큰 그림

| 저장 이름 | 설정 | 프롬프트 |
|---|---|---|
| title.png | 16:9 | `a cozy bunny village at sunset seen from a hill, mushroom houses, carrot fields, wooden fence, a dark forest edge on the right, soft pastel watercolor storybook illustration, warm light, empty sky area at top center for a logo, no text, no characters` |
| village-map.png | 16:9 | `top-down storybook map of a small bunny village, town hall with a clock tower in the center, carrot barn, library, clover shrine gazebo, market stall, training yard with a target, school house, wooden fence and gate, pond, soft pastel watercolor, no text` |
| capsule.png | 920×430에 맞춰 크롭 | Steam 캡슐용: 스타일 시안 토끼 3마리가 방패·새총·지팡이를 들고 숲에서 나오는 여우와 마주 선 장면, 위 공통 스타일, 로고 자리 비워 두기 |

## 생성 후

- 결과 파일은 `art-gen/minimax/` 에 그대로 두고 저에게 알려 주세요.
- 이 대화를 Claude 데스크톱 앱에서 이어가면 PC에서 바로 가져올 수 있어요. 아니면 채팅에 첨부해 주셔도 돼요.
- 배경 제거, 크기 맞춤, 색·선 굵기 보정은 제가 일괄로 처리해요.
- 어떤 파일을 AI로 만들었는지는 CREDITS.md에 기록해 둘게요. Steam 출시 때 AI 사용을 공개해야 하기 때문이에요.
