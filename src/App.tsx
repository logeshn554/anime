import { useEffect, useRef, useState } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  FileText,
  Film,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { StudioRenderer } from '../engine/renderer.js';
import { FACE_EXPRESSIONS, VISEMES } from '../engine/faceRig.js';
import { createLookdevStudio, SCENE_META as LOOKDEV_META } from '../scenes/scene_00_lookdev.js';
import { createScene01, SCENE_01_META } from '../scenes/scene_01.js';
import {
  CHARACTER_LOCKS,
  LOCATION_LOCKS,
  MASTER_CLIPS_150,
  MASTER_FILM_META,
  createMasterFilmStudio,
  getMasterClipAtTime,
} from '../scenes/master_film.js';
import { ACTS_SPEC, getBatchClips } from '../data/master_script_150.js';

declare global {
  interface Window {
    renderAtTime?: (t: number) => void;
    __renderCharRef?: (charId: string) => void;
    __renderLocRef?: (locId: string, opts?: { bedroomMode?: 'interior' | 'exterior'; showScaleRef?: boolean }) => void;
    __studioReady?: boolean;
    __sceneMeta?: typeof MASTER_FILM_META | typeof SCENE_01_META | typeof LOOKDEV_META;
  }
}

type StudioTab = 'master' | 'refs' | 'scene01' | 'lookdev';
type RefSubTab = 'characters' | 'locations';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isHeadlessRender = params.get('render') === '1';
  const requestedScene = params.get('scene') || 'master_film';

  const mountRef = useRef<HTMLDivElement | null>(null);

  // Studio UI State (defaults to 5-Min Master Film — Clip 001)
  const initialTab: StudioTab =
    requestedScene === 'scene_00_lookdev'
      ? 'lookdev'
      : requestedScene === 'scene_01'
        ? 'scene01'
        : 'master';

  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [refSubTab, setRefSubTab] = useState<RefSubTab>('characters');
  const [dockOpen, setDockOpen] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [onTwos, setOnTwos] = useState(true);
  const [timeSec, setTimeSec] = useState(initialTab === 'lookdev' ? 0.4 : 1.0);
  const [activeShotIdx, setActiveShotIdx] = useState(1);
  const [activeShotLabel, setActiveShotLabel] = useState<string>(MASTER_CLIPS_150[0].timestamp);

  // Reference Sheet Controls
  const [charKey, setCharKey] = useState<string>('alex');
  const [locKey, setLocKey] = useState<string>('classroom');
  const [bedroomMode, setBedroomMode] = useState<'interior' | 'exterior'>('interior');
  const [showScaleRef, setShowScaleRef] = useState<boolean>(false);
  const [expression, setExpression] = useState<string>('glowing_eyes');
  const [viseme, setViseme] = useState<string>('rest');
  const [energyLevel, setEnergyLevel] = useState<number>(0.68);
  const [backpackVisible, setBackpackVisible] = useState<boolean>(true);

  const stateRef = useRef({
    tab,
    refSubTab,
    playing,
    onTwos,
    timeSec,
    charKey,
    locKey,
    bedroomMode,
    showScaleRef,
    expression,
    viseme,
    energyLevel,
    backpackVisible,
    needsCameraReset: true,
  });

  stateRef.current = {
    ...stateRef.current,
    tab,
    refSubTab,
    playing,
    onTwos,
    timeSec,
    charKey,
    locKey,
    bedroomMode,
    showScaleRef,
    expression,
    viseme,
    energyLevel,
    backpackVisible,
  };

  const requestRenderRef = useRef<() => void>(() => {});
  const resetOrbitRef = useRef<() => void>(() => {});

  // Keyboard shortcuts: H toggles Controls, I toggles Clip Sheet, Space plays/pauses
  useEffect(() => {
    if (isHeadlessRender) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      } else if (e.key === 'i' || e.key === 'I') {
        setSheetOpen((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHeadlessRender]);

  // Mount Three.js StudioRenderer ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderW = parseInt(params.get('w') || '1920', 10) || 1920;
    const renderH = parseInt(params.get('h') || '1080', 10) || 1080;
    const initialW = isHeadlessRender ? renderW : container.clientWidth || window.innerWidth;
    const initialH = isHeadlessRender ? renderH : container.clientHeight || window.innerHeight;

    const studioRenderer = new StudioRenderer(container, {
      width: initialW,
      height: initialH,
      forceFullQuality: isHeadlessRender,
    });

    // Headless render mode mounts ONLY the requested scene for fast deterministic exports
    if (isHeadlessRender) {
      if (requestedScene === 'scene_00_lookdev') {
        const lookdev = createLookdevStudio(studioRenderer);
        window.__sceneMeta = LOOKDEV_META;
        window.renderAtTime = (t: number) => {
          lookdev.renderLookdevAtTime(t, { onTwos: true });
        };
        lookdev.renderLookdevAtTime(0.4, { onTwos: true });
      } else if (requestedScene === 'scene_01') {
        const scene01 = createScene01(studioRenderer);
        window.__sceneMeta = SCENE_01_META;
        window.renderAtTime = (t: number) => {
          scene01.renderAtTime(t, { onTwos: true });
        };
        scene01.renderAtTime(1.0, { onTwos: true });
      } else {
        const master = createMasterFilmStudio(studioRenderer);
        window.__sceneMeta = MASTER_FILM_META;
        window.renderAtTime = (t: number) => {
          master.renderAtTime(t, { onTwos: true });
        };
        window.__renderCharRef = (charId: string) => {
          master.renderCharacterReference(charId, 0.5, { resetCamera: true });
        };
        window.__renderLocRef = (locId: string, opts?: { bedroomMode?: 'interior' | 'exterior'; showScaleRef?: boolean }) => {
          master.renderLocationReference(locId, 0.5, {
            resetCamera: true,
            bedroomMode: opts?.bedroomMode || 'interior',
            showScaleRef: opts?.showScaleRef ?? false,
          });
        };
        master.renderAtTime(1.0, { onTwos: true });
      }
      window.__studioReady = true;
      return () => {
        studioRenderer.dispose();
        delete window.renderAtTime;
        delete window.__renderCharRef;
        delete window.__renderLocRef;
        delete window.__studioReady;
      };
    }

    // Interactive Mode: lazy-instantiate controllers on demand
    let masterCtrl: ReturnType<typeof createMasterFilmStudio> | null = null;
    let scene01Ctrl: ReturnType<typeof createScene01> | null = null;
    let lookdevCtrl: ReturnType<typeof createLookdevStudio> | null = null;
    let masterControls: OrbitControls | null = null;
    let activeSceneId: 'master' | 'scene01' | 'lookdev' | null = null;

    const ensureMaster = () => {
      if (!masterCtrl) {
        masterCtrl = createMasterFilmStudio(studioRenderer);
        masterControls = new OrbitControls(masterCtrl.camera, studioRenderer.renderer.domElement);
        masterControls.enableDamping = !studioRenderer.isSoftwareGl;
        masterControls.dampingFactor = 0.08;
        masterControls.maxDistance = 26;
        masterControls.minDistance = 0.85;
        masterControls.enabled = false;
        masterControls.addEventListener('change', () => {
          if (masterControls?.enabled && !stateRef.current.playing) {
            requestRender();
          }
        });
      }
      if (activeSceneId !== 'master') {
        studioRenderer.attachScene(masterCtrl.scene, masterCtrl.camera);
        activeSceneId = 'master';
      }
      return masterCtrl;
    };

    const ensureScene01 = () => {
      if (!scene01Ctrl) {
        scene01Ctrl = createScene01(studioRenderer);
      }
      if (activeSceneId !== 'scene01') {
        studioRenderer.attachScene(scene01Ctrl.scene, scene01Ctrl.camera);
        activeSceneId = 'scene01';
      }
      return scene01Ctrl;
    };

    const ensureLookdev = () => {
      if (!lookdevCtrl) {
        lookdevCtrl = createLookdevStudio(studioRenderer);
      }
      if (activeSceneId !== 'lookdev') {
        studioRenderer.attachScene(lookdevCtrl.scene, lookdevCtrl.camera);
        activeSceneId = 'lookdev';
      }
      return lookdevCtrl;
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const drawCurrentFrame = () => {
      const s = stateRef.current;
      if (s.tab === 'master') {
        const m = ensureMaster();
        if (masterControls) masterControls.enabled = false;
        const { clip } = m.renderAtTime(s.timeSec, { onTwos: s.onTwos });
        setActiveShotIdx(clip.clipNumber);
        setActiveShotLabel(`${clip.timestamp} · ${clip.backgroundEnvironment}`);
      } else if (s.tab === 'refs') {
        const m = ensureMaster();
        if (masterControls) masterControls.enabled = true;
        const resetCam = s.needsCameraReset;
        s.needsCameraReset = false;
        if (s.refSubTab === 'characters') {
          m.renderCharacterReference(s.charKey, s.timeSec, {
            resetCamera: resetCam,
            expression: s.expression,
            viseme: s.viseme,
            energyLevel: s.charKey === 'alex' ? s.energyLevel : 0,
            backpackVisible: s.backpackVisible,
          });
          if (resetCam && masterControls) {
            const lock = CHARACTER_LOCKS.find((c) => c.id === s.charKey) || CHARACTER_LOCKS[0];
            masterControls.target.set(lock.refCamera.target[0], lock.refCamera.target[1], lock.refCamera.target[2]);
            masterControls.update();
          }
        } else {
          m.renderLocationReference(s.locKey, s.timeSec, {
            resetCamera: resetCam,
            bedroomMode: s.bedroomMode,
            showScaleRef: s.showScaleRef,
          });
          if (resetCam && masterControls) {
            const envMap = m.environments as Record<string, { defaultCamera?: { target: number[] } }>;
            const dc = envMap[s.locKey]?.defaultCamera;
            if (dc) {
              if (s.locKey === 'alex_house_bedroom' && s.bedroomMode === 'exterior') {
                masterControls.target.set(0, 2.8, -5.5);
              } else {
                masterControls.target.set(dc.target[0], dc.target[1], dc.target[2]);
              }
              masterControls.update();
            }
          }
        }
      } else if (s.tab === 'scene01') {
        if (masterControls) masterControls.enabled = false;
        const s01 = ensureScene01();
        const info = s01.renderAtTime(s.timeSec, { onTwos: s.onTwos });
        setActiveShotIdx(info.shot);
        setActiveShotLabel(info.label);
      } else {
        if (masterControls) masterControls.enabled = false;
        const ld = ensureLookdev();
        const shot = ld.renderLookdevAtTime(s.timeSec, { onTwos: s.onTwos });
        setActiveShotIdx(shot.index);
        setActiveShotLabel(shot.label);
      }
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        if (masterControls?.enabled) masterControls.update();
        drawCurrentFrame();
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (studioRenderer.isSoftwareGl) {
          frameId = studioRenderer.afterDraw(done);
        } else {
          done();
        }
      });
    };

    requestRenderRef.current = requestRender;
    resetOrbitRef.current = () => {
      stateRef.current.needsCameraReset = true;
      requestRender();
    };

    window.__sceneMeta = MASTER_FILM_META;
    window.renderAtTime = (t: number) => {
      const m = ensureMaster();
      m.renderAtTime(t, { onTwos: true });
    };

    requestRender();
    window.__studioReady = true;

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (masterCtrl) {
        masterCtrl.camera.aspect = w / h;
        masterCtrl.camera.updateProjectionMatrix();
      }
      if (scene01Ctrl) {
        scene01Ctrl.camera.aspect = w / h;
        scene01Ctrl.camera.updateProjectionMatrix();
      }
      if (lookdevCtrl) {
        lookdevCtrl.camera.aspect = w / h;
        lookdevCtrl.camera.updateProjectionMatrix();
      }
      studioRenderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      masterControls?.dispose();
      studioRenderer.dispose();
      delete window.renderAtTime;
      delete window.__studioReady;
    };
  }, [isHeadlessRender, requestedScene]);

  // Trigger on-demand render whenever interactive UI controls change
  useEffect(() => {
    if (isHeadlessRender) return;
    requestRenderRef.current();
  }, [
    isHeadlessRender,
    tab,
    refSubTab,
    timeSec,
    onTwos,
    charKey,
    locKey,
    bedroomMode,
    showScaleRef,
    expression,
    viseme,
    energyLevel,
    backpackVisible,
  ]);

  const activeDuration =
    tab === 'master'
      ? MASTER_FILM_META.duration
      : tab === 'scene01'
        ? SCENE_01_META.duration
        : LOOKDEV_META.duration;
  const activeFps = 24;

  // Playback loop (24fps paced safely for both GPU and software WebGL)
  useEffect(() => {
    if (!playing || isHeadlessRender) return;
    let last = performance.now();
    let timer = 0;
    const step = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setTimeSec((prev) => {
        const next = prev + dt;
        return next >= activeDuration ? 0 : next;
      });
      timer = window.setTimeout(step, 42);
    };
    timer = window.setTimeout(step, 42);
    return () => clearTimeout(timer);
  }, [playing, isHeadlessRender, activeDuration]);

  const frameNumber = Math.min(Math.round(activeDuration * activeFps), Math.round(timeSec * activeFps));
  const activeClip = getMasterClipAtTime(timeSec).clip;
  const activeBatchClips = getBatchClips(activeClip.batch);

  if (isHeadlessRender) {
    const rw = parseInt(params.get('w') || '1920', 10) || 1920;
    const rh = parseInt(params.get('h') || '1080', 10) || 1080;
    return (
      <main style={{ width: `${rw}px`, height: `${rh}px` }} className="bg-black overflow-hidden">
        <div ref={mountRef} data-testid="studio-canvas" style={{ width: `${rw}px`, height: `${rh}px` }} />
      </main>
    );
  }

  return (
    <main
      className="relative w-screen h-screen bg-[#0b0d17] overflow-hidden"
      data-active-tab={tab}
      data-active-shot={activeShotIdx}
      data-active-clip={activeClip.clipNumber}
      data-active-loc={locKey}
      data-active-char={charKey}
    >
      {/* Dedicated Full-Bleed WebGL Viewport */}
      <div ref={mountRef} data-testid="studio-canvas" className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Production Title Badge */}
      <header className="pointer-events-none fixed top-4 left-5 z-10 flex flex-col gap-0.5 max-w-[68vw]">
        <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-[#f4f7ff] drop-shadow-sm">
          WHAT IF… EVERY TIME YOU GET HURT, YOU BECOME STRONGER?
        </h1>
        <p className="text-xs text-[#a9b6d4] font-mono-num">
          {tab === 'master'
            ? `5-Min Film · Clip ${String(activeClip.clipNumber).padStart(3, '0')}/150 · Batch ${String(activeClip.batch).padStart(2, '0')}/15 · Act ${activeClip.act} · ${activeClip.timestamp}`
            : tab === 'refs'
              ? `Locked Reference Sheets · ${refSubTab === 'characters' ? '6 Characters' : '8 Locations'} · 1920×1080 · 24fps`
              : tab === 'scene01'
                ? `Scene 01 Hook · Shot ${String(activeShotIdx).padStart(2, '0')}/20 (${activeShotLabel})`
                : `Look-Dev Calibration · 1920×1080 · 24fps`}
        </p>
      </header>

      {/* Slide-Over 13-Field Hollywood Clip Director Sheet (Master Film Mode) */}
      {tab === 'master' && sheetOpen && (
        <aside
          aria-label="Clip Director Production Sheet"
          className="fixed top-4 right-4 bottom-[205px] z-30 w-[min(430px,92vw)] rounded-xl bg-[#0e1322]/96 border border-white/15 shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#090d18]">
            <div>
              <p className="text-xs font-mono-num text-[#00d9ff]">
                CLIP {String(activeClip.clipNumber).padStart(3, '0')} / 150 · BATCH {String(activeClip.batch).padStart(2, '0')} · {activeClip.timestamp}
              </p>
              <h2 className="text-sm font-semibold text-white">
                {ACTS_SPEC[activeClip.act - 1]?.title}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous Clip"
                onClick={() => {
                  setPlaying(false);
                  const prevIdx = Math.max(0, activeClip.clipNumber - 2);
                  setTimeSec(prevIdx * 2 + 1.0);
                }}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next Clip"
                onClick={() => {
                  setPlaying(false);
                  const nextIdx = Math.min(149, activeClip.clipNumber);
                  setTimeSec(nextIdx * 2 + 1.0);
                }}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close Clip Sheet"
                onClick={() => setSheetOpen(false)}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 text-xs">
            {[
              ['1. Timestamp', activeClip.timestamp],
              ['2. Character Appearance', activeClip.characterAppearance],
              ['3. Character Position', activeClip.characterPosition],
              ['4. Character Action', activeClip.characterAction],
              ['5. Facial Expression', activeClip.facialExpression],
              ['6. Camera Angle', activeClip.cameraAngle],
              ['7. Camera Movement', activeClip.cameraMovement],
              ['8. Lighting', activeClip.lighting],
              ['9. Background / Environment', activeClip.backgroundEnvironment],
              ['10. Dialogue', activeClip.dialogue],
              ['11. Sound Effects', activeClip.soundEffects],
              ['12. Music Instructions', activeClip.musicInstructions],
              ['13. Continuity Reference', activeClip.continuityReference],
            ].map(([label, val]) => (
              <div key={label} className="rounded-lg bg-white/5 border border-white/8 px-3 py-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7ceeff] mb-0.5">
                  {label}
                </div>
                <div className="text-[#dce5f7] leading-relaxed">{val}</div>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Collapsible Unified Bottom Studio Control Dock */}
      <section
        aria-label="Studio Viewport Controls"
        className="fixed bottom-3 left-1/2 z-20 flex flex-col items-center w-[min(1040px,96vw)] transition-transform duration-200 ease-out"
        style={{ transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 34px))' }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          className="flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg bg-[#101524] border border-b-0 border-white/15 text-xs font-medium text-[#cfd8ee] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        <div className="w-full rounded-xl bg-[#101524]/95 border border-white/15 shadow-2xl px-4 py-2.5 flex flex-col gap-2.5">
          {/* Top Row: Studio Mode Tabs + Transport */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div role="tablist" aria-label="Studio Mode" className="flex items-center gap-1 p-1 rounded-lg bg-[#090c16] border border-white/10">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'master'}
                onClick={() => {
                  setPlaying(false);
                  setTab('master');
                  setTimeSec(1.0);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'master' ? 'bg-[#00d9ff] text-[#090d18]' : 'text-[#aebad6] hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>5-Min Film (150 Clips)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'refs'}
                onClick={() => {
                  setPlaying(false);
                  stateRef.current.needsCameraReset = true;
                  setTab('refs');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'refs' ? 'bg-[#00d9ff] text-[#090d18]' : 'text-[#aebad6] hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Reference Sheets</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'scene01'}
                onClick={() => {
                  setPlaying(false);
                  setTab('scene01');
                  setTimeSec(1.0);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'scene01' ? 'bg-[#00d9ff] text-[#090d18]' : 'text-[#aebad6] hover:text-white'
                }`}
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>Scene 01 (40s)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'lookdev'}
                onClick={() => {
                  setPlaying(false);
                  setTab('lookdev');
                  setTimeSec(0.4);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'lookdev' ? 'bg-[#00d9ff] text-[#090d18]' : 'text-[#aebad6] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Look-Dev</span>
              </button>
            </div>

            {tab !== 'refs' ? (
              <div className="flex items-center gap-2">
                {tab === 'master' && (
                  <button
                    type="button"
                    onClick={() => setSheetOpen((s) => !s)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sheetOpen
                        ? 'bg-[#1a2b48] border-[#00d9ff]/70 text-[#8ff2ff]'
                        : 'bg-white/8 border-white/15 text-white hover:bg-white/14'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{sheetOpen ? 'Hide Clip Sheet' : 'Clip Sheet (13 Fields)'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pause Timeline' : 'Play Timeline'}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOnTwos((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    onTwos
                      ? 'bg-[#1a2944] border-[#00d9ff]/60 text-[#9cf2ff]'
                      : 'bg-transparent border-white/15 text-[#aebad6] hover:text-white'
                  }`}
                >
                  On 2s
                </button>
                <span className="font-mono-num text-xs text-[#9eb0d6] min-w-[106px] text-right">
                  {timeSec.toFixed(1)}s · F{String(frameNumber).padStart(4, '0')}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#8e9ec2]">Drag to orbit · Scroll to zoom</span>
                <button
                  type="button"
                  onClick={() => resetOrbitRef.current()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset View</span>
                </button>
              </div>
            )}
          </div>

          {/* 5-MIN MASTER FILM CONTROLS (15 Batches × 10 Clips = 150 Clips) */}
          {tab === 'master' && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="range"
                  aria-label="5-Minute Master Timeline Scrubber"
                  min={0}
                  max={MASTER_FILM_META.duration}
                  step={0.5}
                  value={timeSec}
                  onChange={(e) => {
                    setPlaying(false);
                    setTimeSec(parseFloat(e.target.value));
                  }}
                  className="studio-slider flex-1 min-w-[200px]"
                />
                <select
                  aria-label="Select Production Batch"
                  value={activeClip.batch}
                  onChange={(e) => {
                    setPlaying(false);
                    const b = parseInt(e.target.value, 10);
                    setTimeSec((b - 1) * 20 + 1.0);
                  }}
                  className="bg-[#090c16] border border-white/15 rounded-md px-2.5 py-1 text-white text-xs"
                >
                  {Array.from({ length: 15 }, (_, idx) => {
                    const b = idx + 1;
                    const cStart = (b - 1) * 10 + 1;
                    const cEnd = b * 10;
                    return (
                      <option key={b} value={b}>
                        Batch {String(b).padStart(2, '0')} (Clips {String(cStart).padStart(3, '0')}–{String(cEnd).padStart(3, '0')})
                      </option>
                    );
                  })}
                </select>
                <select
                  aria-label="Jump to Act"
                  value={activeClip.act}
                  onChange={(e) => {
                    setPlaying(false);
                    const a = ACTS_SPEC.find((x) => x.act === parseInt(e.target.value, 10));
                    if (a) setTimeSec((a.startClip - 1) * 2 + 1.0);
                  }}
                  className="bg-[#090c16] border border-white/15 rounded-md px-2.5 py-1 text-white text-xs max-w-[220px]"
                >
                  {ACTS_SPEC.map((a) => (
                    <option key={a.act} value={a.act}>
                      {a.title} ({a.range})
                    </option>
                  ))}
                </select>
              </div>

              {/* 10 Clips in Active Batch */}
              <div className="flex flex-wrap items-center gap-1.5">
                {activeBatchClips.map((c) => (
                  <button
                    key={c.clipNumber}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setTimeSec(c.startSec + 1.0);
                    }}
                    className={`px-2 py-1 rounded-md text-xs font-mono-num font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeClip.clipNumber === c.clipNumber
                        ? 'bg-[#1a2b48] text-[#7ef0ff] border border-[#00d9ff]/60'
                        : 'bg-white/5 text-[#bcc8e2] border border-transparent hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    C{String(c.clipNumber).padStart(3, '0')} · {c.timestamp.split('–')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* LOCKED REFERENCE SHEETS (6 Characters + 8 Locations) */}
          {tab === 'refs' && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      stateRef.current.needsCameraReset = true;
                      setRefSubTab('characters');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      refSubTab === 'characters' ? 'bg-[#00d9ff] text-[#090d18]' : 'bg-white/8 text-[#c7d3ec]'
                    }`}
                  >
                    6 Character References
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stateRef.current.needsCameraReset = true;
                      setRefSubTab('locations');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      refSubTab === 'locations' ? 'bg-[#00d9ff] text-[#090d18]' : 'bg-white/8 text-[#c7d3ec]'
                    }`}
                  >
                    8 Location References
                  </button>
                </div>

                {refSubTab === 'locations' && (
                  <div className="flex items-center gap-2 text-xs">
                    {locKey === 'alex_house_bedroom' && (
                      <button
                        type="button"
                        onClick={() => {
                          stateRef.current.needsCameraReset = true;
                          setBedroomMode((m) => (m === 'interior' ? 'exterior' : 'interior'));
                        }}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
                      >
                        {bedroomMode === 'interior' ? 'Switch to Rainy Exterior' : 'Switch to Bedroom Interior'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowScaleRef((v) => !v)}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
                    >
                      {showScaleRef ? 'Hide Alex Scale Ref' : 'Show Alex Scale Ref'}
                    </button>
                  </div>
                )}
              </div>

              {refSubTab === 'characters' ? (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CHARACTER_LOCKS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          stateRef.current.needsCameraReset = true;
                          setCharKey(ch.id);
                          setExpression(
                            ch.id === 'alex' ? 'glowing_eyes' : ch.id === 'ryan' ? 'smirk' : ch.id === 'emma' || ch.id === 'noah' ? 'happy' : 'neutral'
                          );
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          charKey === ch.id
                            ? 'bg-[#1a2b48] text-[#7ef0ff] border border-[#00d9ff]/60'
                            : 'bg-white/5 text-[#bcc8e2] border border-transparent hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {ch.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 text-[#b9c6e2]">
                      <span>Expression</span>
                      <select
                        aria-label="Facial Expression"
                        value={expression}
                        onChange={(e) => setExpression(e.target.value)}
                        className="bg-[#090c16] border border-white/15 rounded-md px-2 py-1 text-white text-xs"
                      >
                        {FACE_EXPRESSIONS.map((ex) => (
                          <option key={ex} value={ex}>
                            {ex.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-1.5 text-[#b9c6e2]">
                      <span>Viseme</span>
                      <select
                        aria-label="Mouth Viseme"
                        value={viseme}
                        onChange={(e) => setViseme(e.target.value)}
                        className="bg-[#090c16] border border-white/15 rounded-md px-2 py-1 text-white text-xs"
                      >
                        {VISEMES.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    {charKey === 'alex' && (
                      <>
                        <label className="flex items-center gap-1.5 text-[#b9c6e2]">
                          <span>Blue Veins</span>
                          <input
                            type="range"
                            aria-label="Alex Bio Energy Level"
                            min={0}
                            max={1}
                            step={0.05}
                            value={energyLevel}
                            onChange={(e) => setEnergyLevel(parseFloat(e.target.value))}
                            className="studio-slider w-24"
                          />
                          <span className="font-mono-num text-[#7ef0ff] w-8">{Math.round(energyLevel * 100)}%</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setBackpackVisible((b) => !b)}
                          className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
                        >
                          {backpackVisible ? 'Hide Backpack' : 'Show Backpack'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {LOCATION_LOCKS.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        stateRef.current.needsCameraReset = true;
                        setLocKey(loc.id);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        locKey === loc.id
                          ? 'bg-[#1a2b48] text-[#7ef0ff] border border-[#00d9ff]/60'
                          : 'bg-white/5 text-[#bcc8e2] border border-transparent hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {loc.index}. {loc.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SCENE 01 OPENING HOOK (40s) */}
          {tab === 'scene01' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Scene 01 Timeline Scrubber"
                  min={0}
                  max={SCENE_01_META.duration}
                  step={1 / 24}
                  value={Math.min(timeSec, SCENE_01_META.duration)}
                  onChange={(e) => {
                    setPlaying(false);
                    setTimeSec(parseFloat(e.target.value));
                  }}
                  className="studio-slider flex-1"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {SCENE_01_META.auditShots.map((shot) => (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setTimeSec(shot.t);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      activeShotIdx === shot.shot
                        ? 'bg-[#1a2b48] text-[#7ef0ff] border border-[#00d9ff]/60'
                        : 'bg-white/5 text-[#bcc8e2] border border-transparent hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {shot.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* LOOK-DEV (5s) */}
          {tab === 'lookdev' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {LOOKDEV_META.auditShots.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setTimeSec(shot.t);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    activeShotIdx === shot.index
                      ? 'bg-[#1a2b48] text-[#7ef0ff] border border-[#00d9ff]/60'
                      : 'bg-white/5 text-[#bcc8e2] border border-transparent hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {shot.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
