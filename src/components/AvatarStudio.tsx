import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AvatarConfig, EmoteType, Gender } from '../types/rocorp';
import {
  AVATAR_ACCESSORIES,
  AVATAR_HATS,
  AVATAR_OUTFITS,
  AVATAR_SKIN_TONES,
} from '../data/games';
import { buildHumanoidAvatar, RiggedAvatar } from '../three/avatarBuilder';
import { RotateCcw, Sparkles, UserCheck } from 'lucide-react';

interface AvatarStudioProps {
  avatar: AvatarConfig;
  onChangeAvatar: (next: AvatarConfig) => void;
}

export const AvatarStudio: React.FC<AvatarStudioProps> = ({ avatar, onChangeAvatar }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const emoteRef = useRef<EmoteType>('idle');
  const [activeEmote, setActiveEmote] = useState<EmoteType>('idle');
  const [rotOffset, setRotOffset] = useState(0.35);
  const rotOffsetRef = useRef(0.35);
  const avatarGroupRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<RiggedAvatar | null>(null);

  useEffect(() => {
    emoteRef.current = activeEmote;
  }, [activeEmote]);

  useEffect(() => {
    rotOffsetRef.current = rotOffset;
  }, [rotOffset]);

  // Initialize Three.js Preview Canvas once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 420, container.clientHeight || 480);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B101D');
    scene.fog = new THREE.FogExp2('#0B101D', 0.035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 420) / (container.clientHeight || 480),
      0.1,
      100
    );
    camera.position.set(0, 2.0, 5.2);
    camera.lookAt(0, 1.35, 0);

    // 3-point studio lighting
    const hemi = new THREE.HemisphereLight('#93C5FD', '#1E293B', 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.65);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#3B82F6', 0.9);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    // Studio Pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: '#172033', roughness: 0.4, metalness: 0.3 })
    );
    pedestal.position.y = -0.125;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.38, 1.44, 32),
      new THREE.MeshBasicMaterial({ color: '#2563EB', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const holder = new THREE.Group();
    scene.add(holder);
    avatarGroupRef.current = holder;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      if (rigRef.current) {
        rigRef.current.root.rotation.y = THREE.MathUtils.damp(
          rigRef.current.root.rotation.y,
          rotOffsetRef.current,
          8,
          dt
        );
        rigRef.current.animate(elapsed, dt, {
          speed: 0,
          isGrounded: true,
          isSwimming: false,
          isClimbing: false,
          emote: emoteRef.current,
        });
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  // Rebuild avatar mesh cleanly whenever AvatarConfig changes
  useEffect(() => {
    const holder = avatarGroupRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
    const rig = buildHumanoidAvatar(avatar, false);
    rig.root.rotation.y = rotOffsetRef.current;
    holder.add(rig.root);
    rigRef.current = rig;
  }, [avatar]);

  const update = <K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) => {
    onChangeAvatar({ ...avatar, [key]: value });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* 3D Live Viewport */}
      <div className="lg:col-span-5 bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserCheck className="w-4 h-4 text-blue-400" />
            <span>Preview 3D Humanoide</span>
          </div>
          <button
            type="button"
            onClick={() => setRotOffset((r) => r + Math.PI / 2)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Girar 90°
          </button>
        </div>

        <div ref={mountRef} className="w-full h-[380px] sm:h-[430px] bg-[#0B101D]" />

        {/* 3 Poses / Emotes Tester */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              Testar Poses e Emotes Iniciais
            </span>
            <span>{activeEmote === 'idle' ? 'Repouso' : activeEmote}</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { id: 'idle', label: 'Normal' },
                { id: 'saudacao', label: 'Saudação' },
                { id: 'vitoria', label: 'Vitória' },
                { id: 'meditacao', label: 'Meditação' },
              ] as { id: EmoteType; label: string }[]
            ).map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => setActiveEmote(em.id)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  activeEmote === em.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {em.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Customization Controls */}
      <div className="lg:col-span-7 bg-[#0F1420] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Modelo Corporal</h3>
          <div className="grid grid-cols-2 gap-3">
            {(['Masculino', 'Feminino'] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() =>
                  onChangeAvatar({
                    ...avatar,
                    gender: g,
                    hairStyle: g === 'Feminino' && avatar.hairStyle === 'curto' ? 'longo' : avatar.hairStyle,
                  })
                }
                className={`py-2.5 px-4 rounded-xl text-sm font-semibold border transition-colors ${
                  avatar.gender === g
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Tom de Pele</h3>
          <div className="flex flex-wrap gap-2.5">
            {AVATAR_SKIN_TONES.map((tone) => (
              <button
                key={tone.id}
                type="button"
                onClick={() => update('skinColor', tone.hex)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  avatar.skinColor === tone.hex
                    ? 'border-blue-500 bg-blue-600/15 text-white'
                    : 'border-slate-800 bg-[#07090F] text-slate-300 hover:border-slate-700'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: tone.hex }}
                />
                <span>{tone.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Estilo de Cabelo</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(
              [
                { id: 'curto', label: 'Curto' },
                { id: 'longo', label: 'Longo' },
                { id: 'coque', label: 'Coque' },
                { id: 'moicano', label: 'Moicano' },
                { id: 'classico', label: 'Clássico' },
              ] as const
            ).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => update('hairStyle', h.id)}
                className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  avatar.hairStyle === h.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Chapéus</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {AVATAR_HATS.map((hat) => (
              <button
                key={hat.id}
                type="button"
                onClick={() => update('hat', hat.id)}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border text-left transition-colors ${
                  avatar.hat === hat.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {hat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Roupas e Uniformes</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {AVATAR_OUTFITS.map((outfit) => (
              <button
                key={outfit.id}
                type="button"
                onClick={() => update('outfit', outfit.id)}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border text-left transition-colors ${
                  avatar.outfit === outfit.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {outfit.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Acessórios</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {AVATAR_ACCESSORIES.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => update('accessory', acc.id)}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border text-left transition-colors ${
                  avatar.accessory === acc.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#07090F] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
