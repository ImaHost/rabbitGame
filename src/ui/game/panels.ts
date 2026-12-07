import Phaser from 'phaser';
import { ART } from '../../art';
import { C, COMBO_INFO, ITEM_BY_ID, ITEMS_PER_UNIT, RARITIES, RARITY_COLOR, RARITY_LABEL, RELIC_BY_ID, ROLE_LABEL, synergyOfRole, UNIT_BY_ID, type RunSnapshot, type UnitInstance } from '../../game';
import { COL, COMBO_COL, TXT, INK_STROKE, deepen, style, text } from '../theme';
import { Button, panel, rule, slice } from '../widgets';
import { BX, H as SH, W as SW } from './layout';
// Overlays keep their 720-wide portrait design and are shown centred on the 1920×1080 screen:
// every overlay root is offset by (OX, OY); the veil covers the whole screen.
const W = 720;
const OX = (SW - W) / 2, OY = -100;
import { ITEM_TIER_COL, itemStatText } from './hud';

const OVERLAY_DEPTH = 700;

/** Gold returned when selling (SPEC: ceil(0.8 × invested), invested = price × copies). */
export function sellRefund(u: UnitInstance): number {
  if (typeof u.sellValue === 'number') return u.sellValue;
  const def = UNIT_BY_ID[u.defId];
  if (!def) return 0;
  const copies = Math.pow(3, u.star - 1);
  return Math.ceil(C.SELL_REFUND * C.UNIT_PRICE[def.rarity] * copies);
}

function veil(s: Phaser.Scene, alpha: number, onTap?: () => void, ox = OX, oy = OY) {
  const r = s.add.rectangle(-ox, -oy, SW, SH, 0x2a1a10, alpha).setOrigin(0).setInteractive();
  if (onTap) r.on('pointerup', onTap);
  return r;
}

// ---------------------------------------------------------------- unit info
export class InfoPanel {
  private root: Phaser.GameObjects.Container | null = null;
  private hpText: Phaser.GameObjects.Text | null = null;
  private manaText: Phaser.GameObjects.Text | null = null;
  private sellBtn: Button | null = null;
  uid = -1;

  constructor(private scene: Phaser.Scene, private onSell: (uid: number) => void) {}

  get isOpen() { return !!this.root; }

  open(u: UnitInstance, st: Readonly<RunSnapshot>) {
    this.close();
    const s = this.scene;
    const def = UNIT_BY_ID[u.defId];
    if (!def) return;
    this.uid = u.uid;
    const px = 24, py = 148, pw = W - 48, ph = 764;
    const root = s.add.container(OX, OY).setDepth(OVERLAY_DEPTH);
    const blocker = veil(s, 0.66, () => this.close());
    const rc = RARITY_COLOR[def.rarity];
    const bg = panel(s, px, py, pw, ph);
    const swallow = s.add.zone(px, py, pw, ph).setOrigin(0).setInteractive();
    const accent = s.add.graphics();
    accent.lineStyle(3, rc, 0.9).lineBetween(px + 40, py + 17, px + pw - 40, py + 17);
    root.add([blocker, bg, swallow, accent]);

    // portrait
    const pbx = px + 26, pby = py + 30;
    root.add(panel(s, pbx, pby, 168, 168, 'inset'));
    root.add(s.add.image(pbx + 84, pby + 84, ART.portrait(def.id)).setDisplaySize(156, 156));
    const pf = s.add.graphics();
    pf.lineStyle(2, rc, 1).strokeRect(pbx + 6, pby + 6, 156, 156);
    root.add(pf);

    // header
    const hx = pbx + 192;
    // job + name, e.g. "방패병 콩떡"
    const job = s.add.text(hx, pby + 26, def.job ?? '', style(22, TXT.dim, { serif: true })).setOrigin(0, 1);
    const name = s.add.text(hx + (def.job ? job.width + 8 : 0), pby + 34, def.name, style(36, TXT.main, { serif: true })).setOrigin(0, 1);
    root.add([job, name]);
    for (let i = 0; i < u.star; i++) {
      root.add(s.add.image(name.x + name.width + 20 + i * 28, pby + 14, ART.icon.star).setDisplaySize(28, 28).setTint(u.star === 3 ? 0xfff0a0 : 0xffffff));
    }
    const chip = s.add.text(hx, pby + 58, ` ${RARITY_LABEL[def.rarity]} `, style(17, '#ffffff', { bold: true, backgroundColor: deepen(RARITY_COLOR[def.rarity], 0.2), stroke: INK_STROKE, strokeThickness: 2 }));
    const role = s.add.text(hx + chip.width + 10, pby + 58, `${ROLE_LABEL[def.role]}${synergyOfRole(def.role) ? ` [${synergyOfRole(def.role)!.name}]` : ''} · ${def.damageType === 'magic' ? '마법' : '물리'}${def.canHitAir ? ' · 대공' : ''}`, style(17, TXT.dim, { bold: true }));
    root.add([chip, role]);
    this.hpText = s.add.text(hx, pby + 98, '', style(19, TXT.good, { bold: true }));
    this.manaText = s.add.text(hx, pby + 128, '', style(19, TXT.info, { bold: true }));
    root.add([this.hpText, this.manaText]);

    // stats grid (atk/hp already include items; interval and block add the item bonuses here)
    const gy = pby + 188;
    const items = u.items ?? [];
    const sum = (k: 'aspdPct' | 'block') => items.reduce((a, it) => a + (ITEM_BY_ID[it.defId]?.stats[k] ?? 0), 0);
    const aspd = sum('aspdPct'), blk = sum('block');
    const stats: [string, string][] = [
      ['공격력', `${Math.round(u.atk)}`],
      ['공격 간격', `${+(def.atkInterval / (1 + aspd / 100)).toFixed(2)}초`],
      ['사거리', `${def.range}칸`],
      ['저지', `${(u as { block?: number }).block ?? def.block + blk}명`],
    ];
    const cw = (pw - 52 - 30) / 4;
    stats.forEach(([k, v], i) => {
      const cx = px + 26 + i * (cw + 10);
      root.add(panel(s, cx, gy, cw, 66, 'inset'));
      root.add(s.add.text(cx + cw / 2, gy + 19, k, style(15, TXT.dim, { bold: true })).setOrigin(0.5));
      root.add(s.add.text(cx + cw / 2, gy + 45, v, style(22, TXT.main, { bold: true })).setOrigin(0.5));
    });

    // equipped items (max ITEMS_PER_UNIT, permanent)
    const iy = gy + 80;
    const iw = (pw - 52 - 20) / 3;
    for (let i = 0; i < ITEMS_PER_UNIT; i++) {
      const ix = px + 26 + i * (iw + 10);
      const it = items[i];
      root.add(panel(s, ix, iy, iw, 66, 'inset'));
      if (!it) {
        root.add(s.add.text(ix + iw / 2, iy + 33, i === items.length ? '아이템 빈 칸\n가방에서 끌어와 장착' : '빈 칸', style(13, TXT.faint, { bold: true, align: 'center' })).setOrigin(0.5));
        continue;
      }
      const idef = ITEM_BY_ID[it.defId];
      root.add(s.add.circle(ix + 33, iy + 33, 25, ITEM_TIER_COL[idef?.tier ?? 1], 0.25).setStrokeStyle(2, ITEM_TIER_COL[idef?.tier ?? 1], 0.9));
      root.add(s.add.image(ix + 33, iy + 32, ART.item(it.defId)).setDisplaySize(48, 48));
      root.add(s.add.text(ix + 64, iy + 20, idef?.name ?? it.defId, style(16, TXT.main, { bold: true })).setOrigin(0, 0.5));
      root.add(s.add.text(ix + 64, iy + 45, itemStatText(idef, '\n', true), style(12, TXT.good, { bold: true, lineSpacing: -2 })).setOrigin(0, 0.5));
    }

    // skill
    const sy = iy + 82;
    root.add(panel(s, px + 26, sy, pw - 52, 196, 'inset'));
    const sk = def.skill;
    root.add(s.add.text(px + 44, sy + 14, `스킬 · ${sk.name}`, style(23, TXT.gold, { serif: true })));
    root.add(s.add.text(px + pw - 44, sy + 18, `마나 ${def.maxMana}`, style(16, TXT.info, { bold: true })).setOrigin(1, 0));
    const vals = sk.values.map((v, i) => (i === u.star - 1 ? `[${v}]` : `${v}`)).join(' / ');
    root.add(s.add.text(px + 44, sy + 54, sk.desc, style(19, TXT.main, { wordWrap: { width: pw - 88, useAdvancedWrap: true } })));
    root.add(s.add.text(px + 44, sy + 112, `수치 (★1/★2/★3): ${vals}`, style(16, TXT.dim)));
    const s3 = u.star === 3;
    root.add(s.add.text(px + 44, sy + 142, `★★★ 추가 효과: ${sk.star3Desc}`, style(17, s3 ? TXT.gold : TXT.dim, { bold: s3, wordWrap: { width: pw - 88, useAdvancedWrap: true } })));

    // flavor
    root.add(rule(s, W / 2, sy + 216, 360, 0.5));
    root.add(s.add.text(W / 2, sy + 240, `“${def.flavor}”`, style(17, TXT.dim, { serif: true })).setOrigin(0.5));

    // buttons
    const by = py + ph - 58;
    const prep = st.phase === 'prep';
    const refund = sellRefund(u);
    this.sellBtn = new Button(s, W / 2 - 140, by, 252, 66, `판매  +${refund}골드`, {
      skin: 'dark', textColor: '#ffd6da', fontSize: 23, onClick: () => this.onSell(u.uid),
      sub: prep ? undefined : '준비 단계에서만 가능', subSize: 15, subColor: '#ecd8b8',
    });
    this.sellBtn.setEnabled(prep);
    const close = new Button(s, W / 2 + 140, by, 252, 66, '닫기', { skin: 'dark', fontSize: 23, onClick: () => this.close() });
    root.add([this.sellBtn, close]);

    root.setAlpha(0);
    s.tweens.add({ targets: root, alpha: 1, duration: 120 });
    this.root = root;
    this.update(st);
  }

  update(st: Readonly<RunSnapshot>) {
    if (!this.root) return;
    const u = st.units.find(x => x.uid === this.uid);
    if (!u) { this.close(); return; }
    const hp = `체력 ${Math.max(0, Math.round(u.hp))} / ${Math.round(u.maxHp)}${u.knockedOut ? '  (기절)' : ''}`;
    if (this.hpText && this.hpText.text !== hp) this.hpText.setText(hp);
    const mp = `마나 ${Math.round(u.mana)} / ${u.maxMana}`;
    if (this.manaText && this.manaText.text !== mp) this.manaText.setText(mp);
    this.sellBtn?.setEnabled(st.phase === 'prep');
  }

  close() {
    this.root?.destroy();
    this.root = null; this.hpText = null; this.manaText = null; this.sellBtn = null;
    this.uid = -1;
  }
}

// ---------------------------------------------------------------- relic choice
export class RelicOverlay {
  private root: Phaser.GameObjects.Container | null = null;
  private picked = false;
  constructor(private scene: Phaser.Scene) {}
  get isOpen() { return !!this.root; }

  open(choices: string[], wave: number, onPick: (id: string) => void) {
    this.close();
    this.picked = false;
    const s = this.scene;
    const root = s.add.container(OX, OY).setDepth(OVERLAY_DEPTH + 10);
    root.add(veil(s, 0.82));
    const glow = s.add.image(W / 2, 250, ART.fx2.glow).setTint(COL.gold).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(520, 200).setAlpha(0.35);
    root.add(glow);
    root.add(text(s, W / 2, 246, '유물 선택', 54, TXT.honey, { serif: true, stroke: INK_STROKE, strokeThickness: 8 }));
    root.add(rule(s, W / 2, 290, 320, 0.9));
    root.add(text(s, W / 2, 322, `웨이브 ${wave} 돌파 보상 · 하나를 고르세요`, 21, TXT.cream, { bold: true, stroke: INK_STROKE, strokeThickness: 4 }));
    choices.forEach((id, i) => {
      const r = RELIC_BY_ID[id];
      const y = 450 + i * 176;
      const card = s.add.container(W / 2, y);
      const bg = slice(s, 0, 0, 612, 152, 'panel');
      const hit = s.add.zone(0, 0, 612, 152);
      const crest = s.add.image(-226, 0, ART.relic(id)).setDisplaySize(112, 112);
      const crest2 = s.add.image(-226, 0, ART.fx2.glow).setTint(COL.goldLight).setDisplaySize(150, 150).setAlpha(0.5);
      const bt = s.add.zone(0, 0, 1, 1);
      const nm = s.add.text(-152, -30, r?.name ?? id, style(30, TXT.main, { serif: true })).setOrigin(0, 0.5);
      const ds = s.add.text(-152, 20, r?.desc ?? '', style(19, TXT.dim, { bold: true, wordWrap: { width: 440, useAdvancedWrap: true } })).setOrigin(0, 0.5);
      card.add([bg, crest2, crest, bt, nm, ds, hit]);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => card.setScale(0.97));
      hit.on('pointerout', () => card.setScale(1));
      hit.on('pointerup', () => {
        card.setScale(1);
        if (this.picked) return;
        this.picked = true;
        s.tweens.add({ targets: card, scale: 1.05, duration: 120, yoyo: true, onComplete: () => onPick(id) });
      });
      card.setAlpha(0).setY(y + 40);
      s.tweens.add({ targets: card, alpha: 1, y, duration: 260, delay: 120 + i * 90, ease: 'Cubic.out' });
      root.add(card);
    });
    this.root = root;
  }

  /** allow another attempt (e.g. chooseRelic failed) */
  unlock() { this.picked = false; }

  close() { this.root?.destroy(); this.root = null; }
}

// ---------------------------------------------------------------- shop odds
export class OddsPopup {
  private root: Phaser.GameObjects.Container | null = null;
  constructor(private scene: Phaser.Scene) {}
  get isOpen() { return !!this.root; }
  toggle(st: Readonly<RunSnapshot>) { if (this.root) this.close(); else this.open(st); }

  open(st: Readonly<RunSnapshot>) {
    this.close();
    const s = this.scene;
    const root = s.add.container(BX, -198).setDepth(OVERLAY_DEPTH - 20);
    const blocker = veil(s, 0.3, () => this.close(), BX, -198);
    const x = 376, y = 832, w = 334, h = 236;
    const bg = panel(s, x, y, w, h);
    const hit = s.add.zone(x, y, w, h).setOrigin(0).setInteractive();
    hit.on('pointerup', () => this.close());
    root.add([blocker, bg, hit]);
    root.add(s.add.text(x + 22, y + 18, `상점 Lv.${st.shop.level} 등장 확률`, style(19, TXT.gold, { serif: true })));
    RARITIES.forEach((r, i) => {
      const ry = y + 68 + i * 33;
      const pct = st.shop.odds[r] ?? 0;
      root.add(s.add.text(x + 22, ry, RARITY_LABEL[r], style(16, deepen(RARITY_COLOR[r], 0.35), { bold: true })).setOrigin(0, 0.5));
      root.add(s.add.rectangle(x + 112, ry, 150, 10, 0xe2c896, 1).setOrigin(0, 0.5).setStrokeStyle(1.5, COL.line, 1));
      if (pct > 0) root.add(s.add.rectangle(x + 112, ry, Math.max(3, 150 * pct / 100), 10, RARITY_COLOR[r], 1).setOrigin(0, 0.5));
      root.add(s.add.text(x + w - 20, ry, `${pct}%`, style(16, pct > 0 ? TXT.main : TXT.faint, { bold: true })).setOrigin(1, 0.5));
    });
    root.setAlpha(0);
    s.tweens.add({ targets: root, alpha: 1, duration: 100 });
    this.root = root;
  }

  close() { this.root?.destroy(); this.root = null; }
}

// ---------------------------------------------------------------- combo guide (족보)
export const GUIDE_SEEN_KEY = 'dicedef.ui.comboGuideSeen';
export function guideSeen(): boolean { try { return localStorage.getItem(GUIDE_SEEN_KEY) === '1'; } catch { return false; } }
export function markGuideSeen() { try { localStorage.setItem(GUIDE_SEEN_KEY, '1'); } catch { /* ignore */ } }

export class ComboGuide {
  private root: Phaser.GameObjects.Container | null = null;
  constructor(private scene: Phaser.Scene, private onClose?: () => void) {}
  get isOpen() { return !!this.root; }

  open() {
    if (this.root) return;
    markGuideSeen();
    const s = this.scene;
    const pw = 652, ph = 820, px = (W - pw) / 2, py = 178;
    const root = s.add.container(OX, OY).setDepth(OVERLAY_DEPTH + 5);
    root.add(veil(s, 0.74, () => this.close()));
    root.add(panel(s, px, py, pw, ph));
    root.add(s.add.zone(px, py, pw, ph).setOrigin(0).setInteractive());
    root.add(s.add.image(W / 2, py + 52, ART.icon2.dice).setDisplaySize(44, 44).setX(W / 2 - 62));
    root.add(text(s, W / 2 + 20, py + 52, '족보', 42, TXT.gold, { serif: true }));
    root.add(rule(s, W / 2, py + 92, 300, 0.9));
    root.add(text(s, W / 2, py + 134,
      '주사위를 굴리면 나온 눈의 합만큼 골드를 받아요.\n눈이 아래 조합(족보)을 이루면 보너스 골드를 더 받아요!',
      18, TXT.main, { bold: true, align: 'center', lineSpacing: 6 }));

    const order: ('pair' | 'straight' | 'triple')[] = ['pair', 'straight', 'triple'];
    order.forEach((k, i) => {
      const info = COMBO_INFO[k];
      const col = COMBO_COL[k];
      const rx = px + 28, ry = py + 190 + i * 150, rw = pw - 56, rh = 136;
      root.add(panel(s, rx, ry, rw, rh, 'inset'));
      const bar = s.add.rectangle(rx + 6, ry + 10, 4, rh - 20, col.n, 1).setOrigin(0);
      root.add(bar);
      root.add(s.add.text(rx + 26, ry + 16, info.label, style(32, col.d, { serif: true })));
      root.add(s.add.text(rx + 26, ry + 60, info.rule, style(19, TXT.main, { bold: true })));
      root.add(s.add.text(rx + 26, ry + 92, info.reward, style(17, TXT.gold, { bold: true, wordWrap: { width: 350, useAdvancedWrap: true } })));
      // example drawn with die textures, glowing like the combo dice in the tray
      const faces = info.example.split('·').map(v => parseInt(v.trim(), 10)).filter(n => n >= 1 && n <= 6);
      const combo = comboIdx(faces, k);
      const dsz = 50, gap = 10;
      const dx0 = rx + rw - 22 - (faces.length * dsz + (faces.length - 1) * gap) + dsz / 2;
      faces.forEach((f, j) => {
        const dx = dx0 + j * (dsz + gap), dy = ry + 54;
        if (combo.includes(j)) root.add(s.add.image(dx, dy, ART.fx2.glow).setTint(col.n).setDisplaySize(dsz * 1.7, dsz * 1.7).setAlpha(0.7));
        root.add(s.add.image(dx, dy, ART.die(f)).setDisplaySize(dsz, dsz));
      });
      root.add(s.add.text(dx0 - dsz / 2 + (faces.length * dsz + (faces.length - 1) * gap) / 2, ry + 102, '예시', style(14, TXT.dim, { bold: true })).setOrigin(0.5));
    });

    const fy = py + 650;
    root.add(text(s, W / 2, fy, '여러 족보가 겹치면 가장 높은 것 하나만 (트리플 > 스트레이트 > 페어)', 15, TXT.dim, { bold: true }));
    root.add(text(s, W / 2, fy + 26, '주사위를 눌러 무료로 다시 굴릴 수 있어요 — 수입이 오를 때만 바뀝니다', 15, TXT.dim, { bold: true }));
    root.add(text(s, W / 2, fy + 52, '업그레이드와 유물로 보너스가 커지기도 해요', 15, TXT.dim, { bold: true }));
    root.add(new Button(s, W / 2, py + ph - 52, 260, 62, '확인', { skin: 'gold', fontSize: 25, onClick: () => this.close() }));

    root.setAlpha(0);
    s.tweens.add({ targets: root, alpha: 1, duration: 160 });
    this.root = root;
  }

  close() {
    if (!this.root) return;
    this.root.destroy();
    this.root = null;
    this.onClose?.();
  }
}

function comboIdx(v: number[], k: 'pair' | 'straight' | 'triple'): number[] {
  if (k === 'straight') return v.map((_, i) => i);
  const need = k === 'triple' ? 3 : 2;
  for (let f = 6; f >= 1; f--) {
    const ix = v.map((x, i) => (x === f ? i : -1)).filter(i => i >= 0);
    if (ix.length >= need) return ix.slice(0, need);
  }
  return [];
}
