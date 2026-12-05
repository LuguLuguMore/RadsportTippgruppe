import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sparkles, Eye, EyeOff } from 'lucide-react';

const EXTRA_FBX_ANIMS = [
  { key: 'Yelling', file: './anims/Yelling.fbx' },
  { key: 'Defeat', file: './anims/Defeat.fbx' },
  { key: 'Loser', file: './anims/Loser.fbx' },
  { key: 'Standing Arguing', file: './anims/Standing Arguing.fbx' },
  { key: 'Talking Phone Pacing', file: './anims/Talking Phone Pacing.fbx' },
  { key: 'Throw', file: './anims/Throw.fbx' },
];

// 3 Radsportler (Paris-Roubaix / Gelb & Schwarz + weißer Helm)
// + 3 GRILLEN-Fans (Lüttich / Weinrote Jacke + weiße GRILLEN-Cap)
const CROWD_MEMBERS = [
  {
    id: 'cyclist-1',
    role: 'cyclist',
    file: './models/fan_cheering.glb',
    x: -2.45,
    z: 0.3,
    rotY: 0.24,
    outfit: { shirt: 0xfacc15, stripe: 0x1e293b, shorts: 0x18181b, visor: 0x3b82f6 },
    clips: { winning: 'Victory', neutral: 'Rallying', losing: 'Yelling' },
  },
  {
    id: 'cyclist-2',
    role: 'cyclist',
    file: './models/fan_diablo.glb',
    x: -1.35,
    z: -0.25,
    rotY: 0.14,
    outfit: { shirt: 0x18181b, stripe: 0x475569, shorts: 0x18181b, visor: 0xa855f7 },
    clips: { winning: 'Cheering', neutral: 'Strong_Gesture', losing: 'Defeat' },
  },
  {
    id: 'cyclist-3',
    role: 'cyclist',
    file: './models/fan_clapping.glb',
    x: -0.35,
    z: 0.2,
    rotY: 0.05,
    outfit: { shirt: 0xfacc15, stripe: 0x1e293b, shorts: 0x475569, visor: 0x2563eb },
    clips: { winning: 'Victory_Idle', neutral: 'Waving_Gesture', losing: 'Standing Arguing' },
  },
  {
    id: 'fan-grillen-1',
    role: 'grillen',
    file: './models/fan_flag.glb',
    x: 0.7,
    z: -0.2,
    rotY: -0.06,
    outfit: { shirt: 0x7f1d3a, stripe: 0xf8fafc, shorts: 0x334155, visor: 0x0f172a },
    clips: { winning: 'Victory_Idle', neutral: 'Waving_Gesture', losing: 'Throw' },
  },
  {
    id: 'fan-grillen-2',
    role: 'grillen',
    file: './models/fan_sign.glb',
    x: 1.7,
    z: 0.25,
    rotY: -0.15,
    outfit: { shirt: 0x7f1d3a, stripe: 0xf8fafc, shorts: 0x1e293b, visor: 0x0f172a },
    clips: { winning: 'Cheering', neutral: 'Talking Phone Pacing', losing: 'Loser' },
  },
  {
    id: 'fan-grillen-3',
    role: 'grillen',
    file: './models/spectator.glb',
    x: 2.55,
    z: -0.15,
    rotY: -0.25,
    outfit: { shirt: 0x7f1d3a, stripe: 0xf8fafc, shorts: 0x334155, visor: 0x6366f1 },
    clips: { winning: 'Cheering', neutral: 'Walking', losing: 'Drunk_Idle' },
  },
];

const MOOD_META = {
  winning: {
    label: 'Du führst! 🎉',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    subtitle: 'Radsportler & GRILLEN-Crew feiern deinen Vorsprung',
  },
  neutral: {
    label: 'Mittelfeld 🚴',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    subtitle: 'Die Gruppe winkt, telefoniert & feuert an',
  },
  losing: {
    label: 'Rückstand 💪',
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    subtitle: 'Diskussionen, Frust & Kopfschütteln am Streckenrand',
  },
};

function createGrillenBadgeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GRILLEN', 128, 56);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyGroupStyling(root, member, grillenTexture) {
  const isCyclist = member.role === 'cyclist';

  // Clone and tint materials per character
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = mats.map((m) => {
      const mat = m.clone();
      const name = (mat.name || '').toLowerCase();
      if (name.includes('fanshirt')) {
        mat.map = null;
        mat.color.setHex(member.outfit.shirt);
        mat.needsUpdate = true;
      } else if (name.includes('shirtstripe')) {
        mat.map = null;
        mat.color.setHex(member.outfit.stripe);
        mat.needsUpdate = true;
      } else if (name.includes('fanshorts')) {
        mat.map = null;
        mat.color.setHex(member.outfit.shorts);
        mat.needsUpdate = true;
      } else if (name.includes('capmain') || name.includes('capvisor')) {
        mat.map = null;
        mat.color.setHex(0xf8fafc); // white helmet / white GRILLEN cap
        mat.needsUpdate = true;
      } else if (name.includes('capstripe')) {
        mat.map = null;
        mat.color.setHex(isCyclist ? 0x1e293b : 0xef4444);
        mat.needsUpdate = true;
      } else if (name.includes('visor')) {
        mat.color.setHex(member.outfit.visor);
      }
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
  });

  // Attach a white cycling helmet shell (cyclists) or GRILLEN cap badge (fans) to Head bone
  let headBone = null;
  root.traverse((obj) => {
    if (obj.isBone && obj.name.toLowerCase().includes('head') && !obj.name.toLowerCase().includes('top')) {
      if (!headBone) headBone = obj;
    }
  });

  if (headBone) {
    if (isCyclist) {
      const helmetGeo = new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const helmetMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.3,
        metalness: 0.1,
      });
      const helmet = new THREE.Mesh(helmetGeo, helmetMat);
      helmet.position.set(0, 0.09, 0.0);
      headBone.add(helmet);
    } else if (grillenTexture) {
      const badgeGeo = new THREE.PlaneGeometry(0.14, 0.052);
      const badgeMat = new THREE.MeshBasicMaterial({ map: grillenTexture });
      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.set(0, 0.14, 0.105);
      headBone.add(badge);
    }
  }
}

/**
 * Retargets an FBX Mixamo clip to a GLB Mixamo skeleton by matching bone names
 * and dropping position/scale tracks (prevents cm-vs-m scaling jumps).
 */
function retargetFbxClip(fbxClip, targetRoot, clipName) {
  const boneMap = new Map();
  targetRoot.traverse((obj) => {
    if (obj.isBone) boneMap.set(obj.name, obj);
  });

  const qGlbHipsRest = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  const qTmp = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();

  const tracks = [];
  for (const track of fbxClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx === -1) continue;
    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);
    if (prop !== 'quaternion') continue;

    let matchedBone = null;
    if (boneMap.has(rawBone)) {
      matchedBone = rawBone;
    } else {
      const normalized = rawBone.replace('mixamorig', 'mixamorig:').replace('::', ':');
      if (boneMap.has(normalized)) {
        matchedBone = normalized;
      } else {
        const stripped = rawBone.replace(/^mixamorig:?/i, '');
        for (const candidate of boneMap.keys()) {
          if (candidate.replace(/^mixamorig:?/i, '') === stripped) {
            matchedBone = candidate;
            break;
          }
        }
      }
    }

    if (matchedBone) {
      const clonedTrack = track.clone();
      clonedTrack.name = `${matchedBone}.quaternion`;

      // GLB Armature is Z-up while FBX Hips is Y-up: pre-rotate Hips by Rx(-90 deg)
      if (matchedBone.toLowerCase().endsWith('hips')) {
        const values = clonedTrack.values;
        for (let i = 0; i < values.length; i += 4) {
          qTmp.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
          qOut.copy(qGlbHipsRest).multiply(qTmp);
          values[i] = qOut.x;
          values[i + 1] = qOut.y;
          values[i + 2] = qOut.z;
          values[i + 3] = qOut.w;
        }
      }

      tracks.push(clonedTrack);
    }
  }

  return new THREE.AnimationClip(clipName, fbxClip.duration, tracks);
}

function findClipForMember(entry, clipName) {
  const embedded = entry.animations.find(
    (a) => a.name.toLowerCase() === clipName.toLowerCase()
  );
  if (embedded) return embedded;

  const fbxRaw = entry.fbxPool[clipName];
  if (fbxRaw) {
    if (!entry.retargetedCache[clipName]) {
      entry.retargetedCache[clipName] = retargetFbxClip(fbxRaw, entry.root, clipName);
    }
    return entry.retargetedCache[clipName];
  }
  return entry.animations[0] || null;
}

export default function FanZone3D({ liveMood = 'neutral', t }) {
  const containerRef = useRef(null);
  const crowdRefs = useRef([]);
  const [moodOverride, setMoodOverride] = useState('auto');
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [webglError, setWebglError] = useState('');

  const activeMood = moodOverride === 'auto' ? liveMood : moodOverride;
  const moodInfo = MOOD_META[activeMood] || MOOD_META.neutral;

  useEffect(() => {
    if (collapsed) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError('WebGL wird in diesem Browser nicht unterstützt.');
      return;
    }

    setLoading(true);
    setWebglError('');
    crowdRefs.current = [];

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 280;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.85, 5.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;

    const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.4);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(3, 6, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 0.9);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    const groundGeo = new THREE.CircleGeometry(4.0, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const grillenTexture = createGrillenBadgeTexture();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('./draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    const fbxLoader = new FBXLoader();

    let cancelled = false;
    const fbxPool = {};

    // Load extra FBX animations in parallel with the 6 GLB characters
    const fbxPromises = EXTRA_FBX_ANIMS.map(
      (anim) =>
        new Promise((resolve) => {
          fbxLoader.load(
            anim.file,
            (fbx) => {
              if (!cancelled && fbx.animations && fbx.animations.length > 0) {
                fbxPool[anim.key] = fbx.animations[0];
              }
              resolve();
            },
            undefined,
            () => resolve()
          );
        })
    );

    Promise.all(fbxPromises).then(() => {
      if (cancelled) return;
      let remaining = CROWD_MEMBERS.length;

      CROWD_MEMBERS.forEach((member, idx) => {
        gltfLoader.load(
          member.file,
          (gltf) => {
            if (cancelled) return;
            const root = gltf.scene;
            applyGroupStyling(root, member, grillenTexture);

            const mixer = new THREE.AnimationMixer(root);
            const entry = {
              member,
              root,
              mixer,
              animations: gltf.animations || [],
              fbxPool,
              retargetedCache: {},
              currentAction: null,
            };

            const initialClip = findClipForMember(entry, member.clips[activeMood]);
            if (initialClip) {
              const action = mixer.clipAction(initialClip);
              action.time = idx * 0.35;
              action.play();
              mixer.update(0.01);
              entry.currentAction = action;
            }

            root.updateMatrixWorld(true);

            const boneBox = new THREE.Box3();
            const bonePos = new THREE.Vector3();
            let hasBones = false;
            root.traverse((obj) => {
              if (obj.isBone) {
                obj.getWorldPosition(bonePos);
                boneBox.expandByPoint(bonePos);
                hasBones = true;
              }
            });

            const measureBox = hasBones ? boneBox : new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            measureBox.getSize(size);
            if (size.y > 0.01) {
              root.scale.setScalar(1.7 / size.y);
            }

            root.updateMatrixWorld(true);
            const scaledBox = new THREE.Box3();
            if (hasBones) {
              root.traverse((obj) => {
                if (obj.isBone) {
                  obj.getWorldPosition(bonePos);
                  scaledBox.expandByPoint(bonePos);
                }
              });
            } else {
              scaledBox.setFromObject(root);
            }

            const center = new THREE.Vector3();
            scaledBox.getCenter(center);
            root.position.set(
              member.x - center.x,
              -scaledBox.min.y + 0.05,
              member.z - center.z
            );
            root.rotation.y = member.rotY || 0;

            scene.add(root);
            crowdRefs.current.push(entry);

            remaining -= 1;
            if (remaining <= 0) setLoading(false);
          },
          undefined,
          (err) => {
            console.error('GLB load error:', member.file, err);
            remaining -= 1;
            if (remaining <= 0) setLoading(false);
          }
        );
      });
    });

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      for (const entry of crowdRefs.current) {
        entry.mixer.update(delta);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      grillenTexture.dispose();
      controls.dispose();
      dracoLoader.dispose();
      renderer.dispose();
      crowdRefs.current = [];
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [collapsed]);

  // Smoothly crossfade animations when mood changes
  useEffect(() => {
    for (const entry of crowdRefs.current) {
      const clipName = entry.member.clips[activeMood];
      const nextClip = findClipForMember(entry, clipName);
      if (!nextClip) continue;
      const nextAction = entry.mixer.clipAction(nextClip);
      if (entry.currentAction && entry.currentAction !== nextAction) {
        nextAction.reset().fadeIn(0.4).play();
        entry.currentAction.fadeOut(0.4);
        entry.currentAction = nextAction;
      } else if (!entry.currentAction) {
        nextAction.play();
        entry.currentAction = nextAction;
      }
    }
  }, [activeMood]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">
            {t ? t('fanZoneTitle') : '3D Fan-Kurve · Radsportler & GRILLEN-Crew'}
          </h3>
          <span
            className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${moodInfo.badge}`}
          >
            {moodInfo.label}
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">
            {moodInfo.subtitle}
          </span>
          {!collapsed && loading && (
            <span className="text-xs text-slate-400 animate-pulse">
              Lade Crew & Animationen...
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!collapsed &&
            [
              { id: 'auto', label: t ? t('liveStanding') : 'Live-Stand' },
              { id: 'winning', label: t ? t('winning') : 'Gewinnen' },
              { id: 'neutral', label: t ? t('neutral') : 'Mittelfeld' },
              { id: 'losing', label: t ? t('losing') : 'Verlieren' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMoodOverride(opt.id)}
                className={`text-xs px-2.5 py-1 rounded-lg transition ${
                  moodOverride === opt.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1 ml-1"
          >
            {collapsed ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>{t ? t('show') : 'Einblenden'}</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t ? t('hide') : 'Ausblenden'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="relative bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900">
          {webglError ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              {webglError}
            </div>
          ) : (
            <div
              ref={containerRef}
              className="w-full h-64 sm:h-72 cursor-grab active:cursor-grabbing"
            />
          )}
          <div className="absolute bottom-2 right-3 text-[11px] text-slate-500 pointer-events-none">
            Links: Radsportler (Gelb/Schwarz) · Rechts: GRILLEN-Fans · Ziehen zum Drehen
          </div>
        </div>
      )}
    </div>
  );
}
