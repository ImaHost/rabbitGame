// Entry for proto.html: landscape side-view + cut-out rig prototype (does not touch the main game).
import Phaser from 'phaser';
import { ProtoScene } from './ProtoScene';
import { W, H } from './layout';
import { RIGS, proceduralRig } from '../ui/rig/characters';
import { fetchManifests } from '../ui/rig/bitmap';
import { partOrigin } from '../ui/rig/art/paint';

const FACES = ['600 20px "DD Sans"', '800 20px "DD Sans"', '800 20px "DD Serif"'];

async function boot() {
  const fonts = (document as any).fonts as FontFaceSet | undefined;
  if (fonts?.load) {
    try { await Promise.race([Promise.all(FACES.map(f => fonts.load(f))), new Promise(r => setTimeout(r, 4000))]); }
    catch (err) { console.warn('font load failed', err); }
  }
  const q = new URLSearchParams(location.search);
  const capture = q.get('capture') === '1';
  // bitmap part sets: public/<rigbase>/<id>/rig.json (+ PNGs); missing → procedural parts
  await fetchManifests(q.get('rigbase') ?? 'rig', Object.keys(RIGS));
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    backgroundColor: '#2a1e16',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, preserveDrawingBuffer: capture },
    scene: [ProtoScene],
  });
  // test / capture hooks: frame-stepping makes recorded videos smooth regardless of headless fps
  let t = 0;
  (window as any).__proto = {
    game,
    scene: () => game.scene.getScene('Proto') as ProtoScene,
    ready: () => !!(game.scene.getScene('Proto') as ProtoScene)?.battle,
    pause: () => { game.loop.sleep(); t = game.loop.time; },
    step: (ms: number, n = 1) => { for (let i = 0; i < n; i++) { t += ms; game.step(t, ms); } },
    frame: () => game.canvas.toDataURL('image/jpeg', 0.92),
    /** Export the procedural parts of a rig as a bitmap part set ({ 'rig.json': text, '<part>.png': dataURL }). */
    exportRig: (id: string) => {
      const scene = game.scene.getScene('Proto') as ProtoScene;
      const def = proceduralRig(id);
      const files: Record<string, string> = {};
      const parts: Record<string, { pivot: [number, number]; z: number }> = {};
      for (const s of def.slots) {
        const name = s.id === 'face' ? 'face_neutral' : s.id;
        if (!name) continue;
        const src = scene.textures.get(s.tex).getSourceImage() as HTMLCanvasElement;
        const o = partOrigin(s.tex) ?? [0.5, 0.5];
        files[`${name}.png`] = src.toDataURL('image/png');
        parts[name] = { pivot: [Math.round(o[0] * src.width * 10) / 10, Math.round(o[1] * src.height * 10) / 10], z: s.z };
        if (s.id === 'face') for (const [e, key] of Object.entries(def.faces)) {
          if (!key || e === 'neutral') continue;
          const fs = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
          files[`face_${e}.png`] = fs.toDataURL('image/png');
          parts[`face_${e}`] = { pivot: parts[name].pivot, z: s.z };
        }
      }
      files['rig.json'] = JSON.stringify({ id, pxPerRig: 2, parts }, null, 1);
      return files;
    },
  };
}
boot();
