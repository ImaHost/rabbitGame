import Phaser from 'phaser';
import { ART } from '../../art';
import { C, COMBO_INFO, ITEM_BY_ID, ITEMS_PER_UNIT, ORIGIN_LABEL, RARITIES, RARITY_LABEL, RELIC_BY_ID, ROLE_LABEL, synergyOfOrigin, synergyOfRole, UNIT_BY_ID, type RunController, type RunSnapshot, type UnitInstance } from '../../game';
import { COL, COMBO_COL, SHOP_RARITY_COLOR, TXT, hexStr, style, text } from '../theme';
import { Button, panel, rule, slice } from '../widgets';
import { H, SHOP, W } from './layout';
import { ITEM_TIER_COL, itemStatText } from './hud';

const OVERLAY_DEPTH = 700;
const CX = W / 2;

/** Gold returned when selling (SPEC: ceil(0.8 × invested), invested = price × copies). */
export function sellRefund(u: UnitInstance): number {
  if (typeof u.sellValue === 'number') return u.sellValue;
  const def = UNIT_BY_ID[u.defId];
  if (!def) return 0;
  const copies = Math.pow(3, u.star - 1);
  return Math.ceil(C.SELL_REFUND * C.UNIT_PRICE[def.rarity] * copies);
}

function veil(s: Phaser.Scene, alpha: number, onTap?: () => void) {
  const r = s.add.rectangle(0, 0, W, H, 0x2a1a10, alpha).setOrigin(0).setInteractive();
  if (onTap) r.on('pointerup', onTap);
  return r;
}

// ---------------------------------------------------------------- unit info
export class InfoPanel {
  private root: Phaser.GameObjects.Container | null = null;
  private hpText: Phaser.GameObjects.Text | null = null;
  private manaText: Phaser.GameObjects.Text | null = null;
  private sellBtn: Button | null = null;
  private enhanceBtn: Button | null = null;
  private enhanceNote: Phaser.GameObjects.Text | null = null;
  private portrait: Phaser.GameObjects.Image | null = null;
  private star = 0;
  uid = -1;

  constructor(
    private scene: Phaser.Scene,
    private onSell: (uid: number) => void,
    private onEnhance: (uid: number) => void,
    private enhanceQuote: RunController['enhanceQuote'],
  ) {}

  get isOpen() { return !!this.root; }

  enhanceTarget(uid: number) {
    if (this.uid !== uid || !this.portrait) return null;
    return { x: this.portrait.x, y: this.portrait.y, depth: OVERLAY_DEPTH + 1, star: this.star };
  }

  open(u: UnitInstance, st: Readonly<RunSnapshot>) {
    const fadeIn = this.uid !== u.uid;
    this.close();
    const s = this.scene;
    const def = UNIT_BY_ID[u.defId];
    if (!def) return;
    this.uid = u.uid;
    this.star = u.star;
    const pw = 1160, ph = 614, px = CX - pw / 2, py = (H - ph) / 2;
    const root = s.add.container(0, 0).setDepth(OVERLAY_DEPTH);
    const blocker = veil(s, 0.66, () => this.close());
    const rc = SHOP_RARITY_COLOR[def.rarity];
    const bg = panel(s, px, py, pw, ph);
    const swallow = s.add.zone(px, py, pw, ph).setOrigin(0).setInteractive();
    root.add([blocker, bg, swallow]);

    // portrait
    const pbx = px + 32, pby = py + 34;
    root.add(panel(s, pbx, pby, 160, 160, 'inset'));
    this.portrait = s.add.image(pbx + 80, pby + 80, ART.portrait(def.id)).setDisplaySize(148, 148);
    root.add(this.portrait);

    // header
    const hx = pbx + 180;
    const job = s.add.text(hx, pby, def.job ?? '', style(22, TXT.main, { serif: true }));
    const name = s.add.text(hx, pby + 24, def.name, style(36, TXT.main, { serif: true }));
    root.add([job, name]);
    for (let i = 0; i < u.star; i++) {
      root.add(s.add.image(name.x + name.width + 17 + i * 25, pby + 45, ART.icon.star).setDisplaySize(24, 24).setTint(u.star === 3 ? 0xfff0a0 : 0xffffff));
    }
    const chip = s.add.text(hx, pby + 69, ` ${RARITY_LABEL[def.rarity]} `, style(20, TXT.main, { backgroundColor: hexStr(rc) }));
    const syn = synergyOfRole(def.role);
    const origin = synergyOfOrigin(def.origin);
    const traits = `${ROLE_LABEL[def.role]}${syn ? ` [${syn.name}]` : ''} · ${ORIGIN_LABEL[def.origin]}${origin ? ` [${origin.name}]` : ''}`;
    const role = s.add.text(hx, pby + 100, traits, style(20, TXT.main));
    const damage = s.add.text(hx, pby + 130, `${def.damageType === 'magic' ? '마법' : '물리'}${def.canHitAir ? ' · 대공' : ''}`, style(20, TXT.main));
    root.add([chip, role, damage]);
    this.hpText = s.add.text(pbx, pby + 176, '', style(22, TXT.good, { bold: true }));
    this.manaText = s.add.text(pbx + 274, pby + 176, '', style(22, TXT.info, { bold: true }));
    root.add([this.hpText, this.manaText]);

    // stats grid (atk/hp already include items; interval and block add the item bonuses here)
    const gy = pby + 218;
    const items = u.items ?? [];
    const sum = (k: 'aspdPct' | 'block') => items.reduce((a, it) => a + (ITEM_BY_ID[it.defId]?.stats[k] ?? 0), 0);
    const aspd = sum('aspdPct'), blk = sum('block');
    const stats: [string, string][] = [
      ['공격력', `${Math.round(u.atk)}`],
      ['공격 간격', `${+(def.atkInterval / (1 + aspd / 100)).toFixed(2)}초`],
      ['사거리', `${def.range}칸`],
      ['저지', `${(u as { block?: number }).block ?? def.block + blk}명`],
    ];
    const cw = (440 - 30) / stats.length;
    stats.forEach(([k, v], i) => {
      const cx = pbx + i * (cw + 10);
      root.add(panel(s, cx, gy, cw, 66, 'inset'));
      root.add(s.add.text(cx + cw / 2, gy + 19, k, style(20, TXT.main)).setOrigin(0.5));
      root.add(s.add.text(cx + cw / 2, gy + 45, v, style(22, TXT.main, { bold: true })).setOrigin(0.5));
    });

    // equipped items (max ITEMS_PER_UNIT, permanent)
    const iy = py + 385;
    const itemGap = 14, itemHeight = 100;
    const iw = (pw - 64 - (ITEMS_PER_UNIT - 1) * itemGap) / ITEMS_PER_UNIT;
    for (let i = 0; i < ITEMS_PER_UNIT; i++) {
      const ix = pbx + i * (iw + itemGap);
      const it = items[i];
      root.add(panel(s, ix, iy, iw, itemHeight, 'inset'));
      if (!it) {
        root.add(text(s, ix + iw / 2, iy + itemHeight / 2, i === items.length ? '아이템 빈 칸\n가방에서 끌어와 장착' : '빈 칸', 22, TXT.main, { align: 'center', lineSpacing: 4 }));
        continue;
      }
      const idef = ITEM_BY_ID[it.defId];
      root.add(s.add.circle(ix + 48, iy + 50, 30, ITEM_TIER_COL[idef?.tier ?? 1], 0.25).setStrokeStyle(2, ITEM_TIER_COL[idef?.tier ?? 1], 0.9));
      root.add(s.add.image(ix + 48, iy + 50, ART.item(it.defId)).setDisplaySize(56, 56));
      root.add(s.add.text(ix + 90, iy + 15, idef?.name ?? it.defId, style(22, TXT.main, { bold: true })));
      root.add(s.add.text(ix + 90, iy + 46, itemStatText(idef, '\n', true), style(20, TXT.good)));
    }

    // skill
    const sy = pby, sx = pbx + 464, sw = px + pw - 32 - sx;
    root.add(panel(s, sx, sy, sw, 284, 'inset'));
    const sk = def.skill;
    root.add(s.add.text(sx + 24, sy + 24, `스킬 · ${sk.name}`, style(30, TXT.main, { serif: true })));
    root.add(s.add.text(sx + sw - 24, sy + 30, `마나 ${def.maxMana}`, style(22, TXT.info, { bold: true })).setOrigin(1, 0));
    const vals = sk.values.map((v, i) => (i === u.star - 1 ? `[${v}]` : `${v}`)).join(' / ');
    const wrap = { width: sw - 48, useAdvancedWrap: true };
    root.add(s.add.text(sx + 24, sy + 77, sk.desc, style(24, TXT.main, { wordWrap: wrap })));
    root.add(s.add.text(sx + 24, sy + 152, `수치 (★1/★2/★3): ${vals}`, style(22, TXT.main, { wordWrap: wrap })));
    const s3 = u.star === 3;
    root.add(s.add.text(sx + 24, sy + 203, `★★★ 추가 효과: ${sk.star3Desc}`, style(22, s3 ? TXT.gold : TXT.main, { bold: s3, wordWrap: wrap })));

    // flavor
    root.add(text(s, CX, py + 350, `“${def.flavor}”`, 22, TXT.main, { serif: true }));

    // buttons
    const by = py + ph - 78;
    this.sellBtn = new Button(s, CX - 318, by, 264, 66, '', {
      skin: 'dark', textColor: TXT.bad, fontSize: 24, onClick: () => this.onSell(u.uid),
    });
    this.enhanceBtn = new Button(s, CX, by, 340, 66, '강화', {
      skin: 'mint', fontSize: 26, sub: '', subSize: 22, onClick: () => this.onEnhance(u.uid),
    });
    this.enhanceNote = text(s, CX, by + 51, '', 22, TXT.bad);
    const close = new Button(s, CX + 318, by, 264, 66, '닫기', { skin: 'dark', fontSize: 24, onClick: () => this.close() });
    root.add([this.sellBtn, this.enhanceBtn, this.enhanceNote, close]);

    if (fadeIn) {
      root.setAlpha(0);
      s.tweens.add({ targets: root, alpha: 1, duration: 120 });
    }
    this.root = root;
    this.update(st);
  }

  update(st: Readonly<RunSnapshot>) {
    if (!this.root) return;
    const u = st.units.find(x => x.uid === this.uid);
    if (!u) { this.close(); return; }
    if (u.star !== this.star) { this.open(u, st); return; }
    const hp = `체력 ${Math.max(0, Math.round(u.hp))} / ${Math.round(u.maxHp)}${u.knockedOut ? '  (기절)' : ''}`;
    if (this.hpText && this.hpText.text !== hp) this.hpText.setText(hp);
    const mp = `마나 ${Math.round(u.mana)} / ${u.maxMana}`;
    if (this.manaText && this.manaText.text !== mp) this.manaText.setText(mp);
    const allowed = st.phase === 'prep' || (st.phase === 'battle' && u.pos.kind === 'bench');
    this.sellBtn?.setLabel(`판매  +${sellRefund(u)}골드`).setEnabled(allowed);
    const quote = this.enhanceQuote(u.uid);
    this.enhanceBtn?.setSub(quote ? `${quote.cost}골드 · 성공 ${Math.round(quote.chance * 100)}%` : '최고 단계');
    this.enhanceBtn?.setEnabled(allowed && !!quote && st.gold >= quote.cost);
    const risk = u.star === 1 ? '실패 시 1★ 유지' : '실패 시 ★-1';
    const reason = !allowed ? '지금 강화할 수 없어요' : quote && st.gold < quote.cost ? '골드 부족' : '';
    const note = quote ? [reason, risk].filter(Boolean).join(' · ') : '';
    if (this.enhanceNote && this.enhanceNote.text !== note) this.enhanceNote.setText(note);
  }

  close() {
    this.root?.destroy();
    this.root = null; this.hpText = null; this.manaText = null; this.sellBtn = null;
    this.enhanceBtn = null; this.enhanceNote = null; this.portrait = null;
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
    const pw = 1200, ph = 492, px = CX - pw / 2, py = (H - ph) / 2;
    const root = s.add.container(0, 0).setDepth(OVERLAY_DEPTH + 10);
    root.add(veil(s, 0.82));
    root.add(panel(s, px, py, pw, ph));
    root.add(text(s, CX, py + 48, '유물 선택', 44, TXT.main, { serif: true }));
    root.add(text(s, CX, py + 93, `웨이브 ${wave} 돌파 보상 · 하나를 고르세요`, 23, TXT.main));
    root.add(rule(s, CX, py + 121, 330, 0.8));
    const cw = 360, ch = 300, gap = 20;
    const y = py + 306;
    choices.forEach((id, i) => {
      const r = RELIC_BY_ID[id];
      const x = CX + (i - (choices.length - 1) / 2) * (cw + gap);
      const card = s.add.container(x, y);
      const bg = slice(s, 0, 0, cw, ch, 'inset');
      const hit = s.add.zone(0, 0, cw, ch);
      const crest = s.add.image(0, -66, ART.relic(id)).setDisplaySize(122, 122);
      const nm = text(s, 0, 27, r?.name ?? id, 33, TXT.main, { serif: true });
      const ds = s.add.text(0, 64, r?.desc ?? '', style(23, TXT.main, { align: 'center', wordWrap: { width: cw - 48, useAdvancedWrap: true } })).setOrigin(0.5, 0);
      card.add([bg, crest, slice(s, 0, 27, cw - 48, 46, 'gold'), nm, ds, hit]);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => card.setScale(0.97));
      hit.on('pointerout', () => card.setScale(1));
      hit.on('pointerup', () => {
        card.setScale(1);
        if (this.picked) return;
        this.picked = true;
        s.tweens.add({ targets: card, scale: 1.02, duration: 120, yoyo: true, onComplete: () => onPick(id) });
      });
      card.setAlpha(0).setY(y + 14);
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
    const root = s.add.container(0, 0).setDepth(OVERLAY_DEPTH - 20);
    const blocker = veil(s, 0.3, () => this.close());
    const w = 1060, h = 246, x = CX - w / 2, y = SHOP.y0 - h - 14;
    const bg = panel(s, x, y, w, h);
    const hit = s.add.zone(x, y, w, h).setOrigin(0).setInteractive();
    hit.on('pointerup', () => this.close());
    root.add([blocker, bg, hit]);
    root.add(s.add.text(x + 30, y + 23, `상점 Lv.${st.shop.level} 등장 확률`, style(32, TXT.main, { serif: true })));
    root.add(new Button(s, x + w - 87, y + 44, 114, 46, '닫기', { fontSize: 22, onClick: () => this.close() }));
    const gap = 12;
    const cw = (w - 60 - (RARITIES.length - 1) * gap) / RARITIES.length;
    const track = cw - 40;
    RARITIES.forEach((r, i) => {
      const rx = x + 30 + i * (cw + gap), ry = y + 87;
      const mid = rx + cw / 2;
      const pct = st.shop.odds[r] ?? 0;
      root.add(panel(s, rx, ry, cw, 126, 'inset'));
      root.add(s.add.circle(mid - 53, ry + 27, 9, SHOP_RARITY_COLOR[r], 1).setStrokeStyle(1.5, COL.line, 1));
      root.add(text(s, mid + 10, ry + 27, RARITY_LABEL[r], 22, TXT.main));
      root.add(text(s, mid, ry + 66, `${pct}%`, 32, TXT.main, { bold: true }));
      root.add(s.add.rectangle(mid, ry + 103, track, 12, 0xfff2d9).setStrokeStyle(1.5, COL.line, 1));
      if (pct > 0) {
        const fill = s.add.rectangle(mid - track / 2, ry + 103, Math.max(3, track * pct / 100), 12, SHOP_RARITY_COLOR[r]);
        root.add(fill.setOrigin(0, 0.5).setStrokeStyle(1.5, COL.line, 1));
      }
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
    const pw = 1260, ph = 646, px = CX - pw / 2, py = (H - ph) / 2;
    const root = s.add.container(0, 0).setDepth(OVERLAY_DEPTH + 5);
    root.add(veil(s, 0.74, () => this.close()));
    root.add(panel(s, px, py, pw, ph));
    root.add(s.add.zone(px, py, pw, ph).setOrigin(0).setInteractive());
    root.add(s.add.image(CX - 56, py + 45, ART.die(5)).setDisplaySize(44, 44));
    root.add(text(s, CX + 25, py + 45, '족보', 42, TXT.main, { serif: true }));
    root.add(rule(s, CX, py + 80, 300, 0.9));
    root.add(text(s, CX, py + 119,
      '주사위를 굴리면 나온 눈의 합만큼 골드를 받아요.\n눈이 아래 조합(족보)을 이루면 보너스 골드를 더 받아요!',
      23, TXT.main, { align: 'center', lineSpacing: 5 }));

    const order = ['pair', 'straight', 'triple'] as const;
    const gap = 18, inset = 30;
    const rw = (pw - 2 * inset - (order.length - 1) * gap) / order.length, rh = 270;
    order.forEach((k, i) => {
      const info = COMBO_INFO[k];
      const col = COMBO_COL[k];
      const rx = px + inset + i * (rw + gap), ry = py + 167;
      const mid = rx + rw / 2;
      root.add(panel(s, rx, ry, rw, rh, 'inset'));
      root.add(text(s, mid, ry + 34, info.label, 32, col.d, { serif: true }));
      root.add(text(s, mid, ry + 75, info.rule, 23, TXT.main));
      root.add(s.add.text(mid, ry + 101, info.reward, style(22, TXT.gold, { align: 'center', wordWrap: { width: rw - 44, useAdvancedWrap: true } })).setOrigin(0.5, 0));
      // 굴림판의 주사위와 같은 그림으로 족보 예시를 표시합니다.
      const faces = info.example.split('·').map(v => parseInt(v.trim(), 10)).filter(n => n >= 1 && n <= 6);
      const combo = comboIdx(faces, k);
      const dsz = 56, step = dsz + 13;
      faces.forEach((f, j) => {
        const dx = mid + (j - (faces.length - 1) / 2) * step, dy = ry + 191;
        if (combo.includes(j)) root.add(s.add.image(dx, dy, ART.fx2.glow).setTint(col.n).setDisplaySize(dsz * 1.7, dsz * 1.7).setAlpha(0.7));
        root.add(s.add.image(dx, dy, ART.die(f)).setDisplaySize(dsz, dsz));
      });
      root.add(text(s, mid, ry + 241, '예시', 22, TXT.main));
    });

    const fy = py + 464;
    root.add(text(s, CX, fy, '여러 족보가 겹치면 가장 높은 것 하나만 (트리플 > 스트레이트 > 페어)', 22, TXT.main));
    root.add(text(s, CX, fy + 28, '주사위를 눌러 무료로 다시 굴릴 수 있어요 — 수입이 오를 때만 바뀝니다', 22, TXT.main));
    root.add(text(s, CX, fy + 56, '업그레이드와 유물로 보너스가 커지기도 해요', 22, TXT.main));
    root.add(new Button(s, CX, py + ph - 55, 260, 62, '확인', { skin: 'gold', fontSize: 25, onClick: () => this.close() }));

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
