// Working title — change here when the final title is chosen.
export const GAME_TITLE = '토끼 마을 수비대';
export const GAME_SUBTITLE = 'BUNNY DICE DEFENSE (가제)';
// v0.8: the game canvas is 1920×1080 landscape. Title / village / result screens still use the
// 720×1280 portrait design and are shown in a centred column (see ui/portrait.ts).
export const GAME_W = 1920;
export const GAME_H = 1080;
export const PORTRAIT_W = 720;
export const PORTRAIT_H = 1280;
// Bundled OFL fonts (see public/fonts, subset by tools/subset_fonts.py). Boot must await document.fonts.load for each.
export const FONT = '"DD Sans", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif'; // weights 600 / 800
export const FONT_SERIF = '"DD Serif", "Jua", "Noto Sans KR", sans-serif';  // v3: rounded storybook headings (Jua, OFL)
export const FONT_TITLE = '"DD Title", "Jua", sans-serif';                   // v3: logo (Jua, has Hangul + Latin)
export const FONT_FACES = ['600 20px "DD Sans"', '800 20px "DD Sans"', '800 20px "DD Serif"', '700 20px "DD Title"'];
