import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Bookmark,
  Check,
  Copy,
  FolderPlus,
  Gamepad2,
  GitBranch,
  Hand,
  Maximize2,
  MessageSquare,
  Move,
  Plus,
  Rocket,
  RotateCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  GameDefinition,
  IRLARating,
  StudioAssetCategory,
  StudioObjectBehavior,
  StudioPlacedObject,
  StudioProjectData,
  StudioTerrainStyle,
  TimeOfDay,
} from '../types/rocorp';
import {
  buildStudioAssetMesh,
  buildStudioTerrain,
  createDefaultStudioProject,
  STUDIO_TOOLBOX_ASSETS,
  StudioAssetDef,
  StudioTerrainData,
} from '../three/studioAssets';
import { StudioAssetIcon } from './StudioAssetIcon';
import { StudioScriptEditor } from './StudioScriptEditor';
import { IRLA_RATINGS } from '../data/games';

export type StudioTransformTool = 'translate' | 'rotate' | 'scale' | 'drag';

interface RocorpStudioProps {
  creatorName: string;
  initialProject?: StudioProjectData;
  savedProjects: StudioProjectData[];
  onSaveProject: (project: StudioProjectData) => void;
  onPublishGame: (project: StudioProjectData) => GameDefinition;
  onPlayTest: (game: GameDefinition) => void;
  onClose: () => void;
}

const STUDIO_COLOR_SWATCHES = [
  '#2E7D32',
  '#65A30D',
  '#854D0E',
  '#92400E',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#FACC15',
  '#2563EB',
  '#38BDF8',
  '#9333EA',
  '#64748B',
  '#F8FAFC',
];

function buildGameDefinitionFromProject(
  project: StudioProjectData,
  creatorName: string
): GameDefinition {
  const collectiblesCount = project.objects.filter(
    (o) => o.behavior === 'collectible' || o.behavior === 'goal'
  ).length;
  return {
    id: project.publishedGameId || `studio-${project.projectId}`,
    title: project.title.trim() || 'Jogo do Rocorp Studio',
    creator: creatorName,
    description:
      project.description.trim() ||
      `Mundo low-poly criado no Rocorp Studio por ${creatorName}.`,
    irla: project.irla,
    biome: 'studio_custom',
    ruleType: 'studio_custom',
    iconPreset: {
      primaryHex: '#2563EB',
      secondaryHex: '#10B981',
      motif: project.terrainStyle === 'alps' ? 'arctic' : 'village',
    },
    likes: 1,
    dislikes: 0,
    activePlayers: 1,
    defaultTime: project.defaultTime,
    defaultRain: project.defaultRain,
    defaultSkyboxUrl: project.defaultSkyboxUrl,
    defaultMusicTrack: project.defaultMusicTrack,
    objectiveText:
      project.scriptRules[0]?.name ||
      'Explore o mapa criado no Rocorp Studio e cumpra os objetivos.',
    targetCount: Math.max(1, collectiblesCount),
    passes: [],
    comments: [],
    studioProject: project,
  };
}

export const RocorpStudio: React.FC<RocorpStudioProps> = ({
  creatorName,
  initialProject,
  savedProjects,
  onSaveProject,
  onPublishGame,
  onPlayTest,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [project, setProject] = useState<StudioProjectData>(
    () => initialProject ?? createDefaultStudioProject(creatorName)
  );
  const [tool, setTool] = useState<StudioTransformTool>('translate');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => (initialProject?.objects[0]?.id ?? 'obj-boat-1')
  );

  // Panels & Modals
  const [scriptOpen, setScriptOpen] = useState(false);
  const [chatConfigOpen, setChatConfigOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expandedToolboxOpen, setExpandedToolboxOpen] = useState(false);
  const [toolboxCategory, setToolboxCategory] = useState<'todos' | StudioAssetCategory>('todos');
  const [toolboxSearch, setToolboxSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string>('');
  const [publishedGameResult, setPublishedGameResult] = useState<GameDefinition | null>(null);

  // Mutable refs for Three.js loop
  const projectRef = useRef<StudioProjectData>(project);
  const toolRef = useRef<StudioTransformTool>(tool);
  const selectedIdRef = useRef<string | null>(selectedId);
  const objectMeshMapRef = useRef<Map<string, THREE.Group>>(new Map());
  const terrainRef = useRef<StudioTerrainData | null>(null);
  const orbitTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1, 0));

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? '' : cur));
    }, 2600);
  };

  // Sync Refs to Scene Imperatively
  const sceneSyncRef = useRef<{
    syncObjects: (objs: StudioPlacedObject[]) => void;
    syncEnvironment: (proj: StudioProjectData) => void;
    syncTerrain: (style: StudioTerrainStyle) => void;
    syncGizmo: (selId: string | null, t: StudioTransformTool) => void;
  } | null>(null);

  useEffect(() => {
    sceneSyncRef.current?.syncObjects(project.objects);
  }, [project.objects]);

  useEffect(() => {
    sceneSyncRef.current?.syncTerrain(project.terrainStyle);
  }, [project.terrainStyle]);

  useEffect(() => {
    sceneSyncRef.current?.syncEnvironment(project);
  }, [project.defaultTime, project.defaultRain, project.defaultSkyboxUrl]);

  useEffect(() => {
    sceneSyncRef.current?.syncGizmo(selectedId, tool);
  }, [selectedId, tool]);

  // Keyboard shortcuts (G/R/S/D/Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (scriptOpen) return;
      const k = e.key.toLowerCase();
      if (k === 'g') setTool('translate');
      else if (k === 'r') setTool('rotate');
      else if (k === 's') setTool('scale');
      else if (k === 'd') setTool('drag');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdRef.current) {
        const targetId = selectedIdRef.current;
        setProject((prev) => ({
          ...prev,
          objects: prev.objects.filter((o) => o.id !== targetId),
        }));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scriptOpen]);

  // MAIN THREE.JS STUDIO VIEWPORT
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
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      55,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.1,
      400
    );
    camera.position.set(16, 15, 28);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Lighting
    const hemiLight = new THREE.HemisphereLight('#BAE6FD', '#3F6212', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    sunLight.position.set(35, 60, 28);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 150;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // OrbitControls & TransformControls
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.maxPolarAngle = Math.PI * 0.48;
    orbit.minDistance = 5;
    orbit.maxDistance = 75;
    orbit.target.set(0, 1.5, 4);

    const transformControls = new TransformControls(camera, canvas);
    transformControls.setSize(0.95);
    scene.add(transformControls.getHelper());

    // Selection Bounding Box Wireframe (matching Screenshot 1)
    const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), '#FFFFFF');
    boxHelper.visible = false;
    scene.add(boxHelper);

    // Terrain Root & Objects Root
    const terrainRoot = new THREE.Group();
    const objectsRoot = new THREE.Group();
    scene.add(terrainRoot, objectsRoot);

    let activeTerrain: StudioTerrainData | null = null;
    const buildTerrain = (style: StudioTerrainStyle) => {
      terrainRoot.clear();
      activeTerrain = buildStudioTerrain(style, maxAniso);
      terrainRoot.add(activeTerrain.group);
      terrainRef.current = activeTerrain;
    };

    const syncEnvironment = (proj: StudioProjectData) => {
      const t = proj.defaultTime;
      const rain = proj.defaultRain;
      const bg =
        t === 'day'
          ? rain
            ? '#64748B'
            : '#A5F3FC'
          : t === 'dawn'
          ? '#9D174D'
          : '#090E1A';
      scene.background = new THREE.Color(bg);
      scene.fog = new THREE.FogExp2(bg, rain ? 0.012 : 0.0038);

      if (t === 'day') {
        hemiLight.intensity = rain ? 0.6 : 0.9;
        sunLight.color.set('#FFFBEB');
        sunLight.intensity = rain ? 0.85 : 1.45;
      } else if (t === 'dawn') {
        hemiLight.intensity = 0.65;
        sunLight.color.set('#FB923C');
        sunLight.intensity = 1.05;
      } else {
        hemiLight.intensity = 0.45;
        sunLight.color.set('#93C5FD');
        sunLight.intensity = 0.65;
      }

      if (proj.defaultSkyboxUrl.trim()) {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(proj.defaultSkyboxUrl.trim(), (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.mapping = THREE.EquirectangularReflectionMapping;
          scene.background = tex;
        });
      }
    };

    const meshMetaCache = new Map<string, string>();
    const syncObjects = (objs: StudioPlacedObject[]) => {
      const keepIds = new Set(objs.map((o) => o.id));
      // Remove deleted
      objectMeshMapRef.current.forEach((grp, id) => {
        if (!keepIds.has(id)) {
          if (transformControls.object === grp) transformControls.detach();
          objectsRoot.remove(grp);
          objectMeshMapRef.current.delete(id);
          meshMetaCache.delete(id);
        }
      });

      // Add or update
      for (const obj of objs) {
        const sig = `${obj.assetId}|${obj.colorHex}`;
        let grp = objectMeshMapRef.current.get(obj.id);
        if (!grp || meshMetaCache.get(obj.id) !== sig) {
          if (grp) {
            if (transformControls.object === grp) transformControls.detach();
            objectsRoot.remove(grp);
          }
          const built = buildStudioAssetMesh(obj, maxAniso);
          grp = built.group;
          objectsRoot.add(grp);
          objectMeshMapRef.current.set(obj.id, grp);
          meshMetaCache.set(obj.id, sig);
        }
        grp.position.set(obj.pos[0], obj.pos[1], obj.pos[2]);
        grp.rotation.set(obj.rot[0], obj.rot[1], obj.rot[2]);
        grp.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
      }

      // Refresh selection box
      const curSel = selectedIdRef.current
        ? objectMeshMapRef.current.get(selectedIdRef.current)
        : undefined;
      if (curSel) {
        boxHelper.setFromObject(curSel);
        boxHelper.visible = true;
      } else {
        boxHelper.visible = false;
      }
    };

    const syncGizmo = (selId: string | null, t: StudioTransformTool) => {
      const grp = selId ? objectMeshMapRef.current.get(selId) : undefined;
      if (!grp) {
        transformControls.detach();
        boxHelper.visible = false;
        return;
      }
      boxHelper.setFromObject(grp);
      boxHelper.visible = true;
      if (t === 'drag') {
        transformControls.detach();
      } else {
        transformControls.attach(grp);
        transformControls.setMode(t);
      }
    };

    sceneSyncRef.current = {
      syncObjects,
      syncEnvironment,
      syncTerrain: buildTerrain,
      syncGizmo,
    };

    // Initial build
    buildTerrain(projectRef.current.terrainStyle);
    syncEnvironment(projectRef.current);
    syncObjects(projectRef.current.objects);
    syncGizmo(selectedIdRef.current, toolRef.current);

    // Sync transformControls back to React state
    let gizmoDragging = false;
    transformControls.addEventListener('dragging-changed', (ev) => {
      gizmoDragging = Boolean(ev.value);
      orbit.enabled = !gizmoDragging;
    });

    transformControls.addEventListener('objectChange', () => {
      const grp = transformControls.object;
      if (!grp) return;
      boxHelper.setFromObject(grp);
      const id = grp.userData.studioObjectId as string | undefined;
      if (!id) return;
      const p: [number, number, number] = [
        Number(grp.position.x.toFixed(2)),
        Number(grp.position.y.toFixed(2)),
        Number(grp.position.z.toFixed(2)),
      ];
      const r: [number, number, number] = [
        Number(grp.rotation.x.toFixed(2)),
        Number(grp.rotation.y.toFixed(2)),
        Number(grp.rotation.z.toFixed(2)),
      ];
      const s: [number, number, number] = [
        Number(Math.max(0.2, grp.scale.x).toFixed(2)),
        Number(Math.max(0.2, grp.scale.y).toFixed(2)),
        Number(Math.max(0.2, grp.scale.z).toFixed(2)),
      ];
      setProject((prev) => ({
        ...prev,
        objects: prev.objects.map((o) =>
          o.id === id ? { ...o, pos: p, rot: r, scale: s } : o
        ),
      }));
    });

    // Raycaster for Clicking to Select & Direct Surface Dragging ('drag' mode)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let surfaceDraggingId: string | null = null;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== canvas || gizmoDragging) return;
      downX = e.clientX;
      downY = e.clientY;

      if (toolRef.current === 'drag') {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(objectsRoot.children, true);
        if (hits.length > 0) {
          const id = hits[0].object.userData.studioObjectId as string | undefined;
          if (id) {
            surfaceDraggingId = id;
            setSelectedId(id);
            orbit.enabled = false;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!surfaceDraggingId || !activeTerrain) return;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const groundHits = raycaster.intersectObject(activeTerrain.groundMesh, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        const nx = Number(THREE.MathUtils.clamp(pt.x, -45, 45).toFixed(2));
        const nz = Number(THREE.MathUtils.clamp(pt.z, -45, 45).toFixed(2));
        const ny = Number(Math.max(-0.5, activeTerrain.getHeightAt(nx, nz)).toFixed(2));
        const grp = objectMeshMapRef.current.get(surfaceDraggingId);
        if (grp) {
          grp.position.set(nx, ny, nz);
          boxHelper.setFromObject(grp);
        }
        const dragId = surfaceDraggingId;
        setProject((prev) => ({
          ...prev,
          objects: prev.objects.map((o) =>
            o.id === dragId ? { ...o, pos: [nx, ny, nz] } : o
          ),
        }));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (surfaceDraggingId) {
        surfaceDraggingId = null;
        orbit.enabled = true;
      }
      if (e.target !== canvas || gizmoDragging) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) <= 5) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(objectsRoot.children, true);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.studioObjectId as string | undefined;
          if (hitId) setSelectedId(hitId);
        } else {
          setSelectedId(null);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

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
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      orbit.update();
      orbitTargetRef.current.copy(orbit.target);
      if (boxHelper.visible && selectedIdRef.current) {
        const grp = objectMeshMapRef.current.get(selectedIdRef.current);
        if (grp) boxHelper.setFromObject(grp);
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      sceneSyncRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      transformControls.dispose();
      orbit.dispose();
      renderer.dispose();
    };
  }, []);

  const selectedObj = useMemo(
    () => project.objects.find((o) => o.id === selectedId) ?? null,
    [project.objects, selectedId]
  );

  const filteredToolbox = useMemo(() => {
    const q = toolboxSearch.trim().toLowerCase();
    return STUDIO_TOOLBOX_ASSETS.filter((a) => {
      if (toolboxCategory !== 'todos' && a.category !== toolboxCategory) return false;
      if (q && !a.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [toolboxCategory, toolboxSearch]);

  const handleSpawnAsset = (asset: StudioAssetDef) => {
    const jitterX = Number(((Math.random() - 0.5) * 6).toFixed(2));
    const jitterZ = Number(((Math.random() - 0.5) * 6).toFixed(2));
    const tx = Number((orbitTargetRef.current.x + jitterX).toFixed(2));
    const tz = Number((orbitTargetRef.current.z + jitterZ).toFixed(2));
    const ty = Number(
      Math.max(0, terrainRef.current?.getHeightAt(tx, tz) ?? 0).toFixed(2)
    );

    const nextObj: StudioPlacedObject = {
      id: `obj-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      assetId: asset.id,
      name: asset.name,
      pos: [tx, ty, tz],
      rot: [0, 0, 0],
      scale: [1, 1, 1],
      colorHex: asset.defaultColor,
      behavior: asset.defaultBehavior,
    };

    setProject((prev) => ({
      ...prev,
      objects: [...prev.objects, nextObj],
    }));
    setSelectedId(nextObj.id);
    setExpandedToolboxOpen(false);
    showToast(`${asset.name} adicionado à cena`);
  };

  const updateSelectedObj = (patch: Partial<StudioPlacedObject>) => {
    if (!selectedId) return;
    setProject((prev) => ({
      ...prev,
      objects: prev.objects.map((o) => (o.id === selectedId ? { ...o, ...patch } : o)),
    }));
  };

  const handleDuplicateSelected = () => {
    if (!selectedObj) return;
    const copy: StudioPlacedObject = {
      ...selectedObj,
      id: `obj-${Date.now()}`,
      name: `${selectedObj.name} (Cópia)`,
      pos: [
        Number((selectedObj.pos[0] + 2).toFixed(2)),
        selectedObj.pos[1],
        Number((selectedObj.pos[2] + 2).toFixed(2)),
      ],
    };
    setProject((prev) => ({
      ...prev,
      objects: [...prev.objects, copy],
    }));
    setSelectedId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setProject((prev) => ({
      ...prev,
      objects: prev.objects.filter((o) => o.id !== selectedId),
    }));
    setSelectedId(null);
  };

  const handleSaveDraft = () => {
    const stamped: StudioProjectData = {
      ...project,
      updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };
    setProject(stamped);
    onSaveProject(stamped);
    showToast('Projeto salvo no Rocorp Studio');
  };

  const handlePublishNow = () => {
    const stamped: StudioProjectData = {
      ...project,
      updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      publishedGameId: project.publishedGameId || `studio-${project.projectId}`,
    };
    setProject(stamped);
    onSaveProject(stamped);
    const published = onPublishGame(stamped);
    setPublishedGameResult(published);
    showToast('Jogo publicado no ROCOrp!');
  };

  const handlePlayTest = () => {
    const stamped = { ...project };
    onSaveProject(stamped);
    const previewGame = buildGameDefinitionFromProject(stamped, creatorName);
    onPlayTest(previewGame);
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#0A0F1A] overflow-hidden select-none">
      {/* Full-Screen 3D Studio Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TOP FLOATING STUDIO TOOLBAR (Inspired by Reference Screenshot 1) */}
      <header className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[97vw] bg-[#0B0F18]/95 border border-slate-700/80 rounded-2xl px-3 py-2 flex items-center gap-2 overflow-x-auto shadow-xl">
        {/* Brand Badge */}
        <div className="pr-2.5 border-r border-slate-800 flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-xs font-display font-bold text-white">
            RS
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-display font-bold text-white leading-none truncate max-w-[130px]">
              {project.title}
            </p>
            <p className="text-[10px] text-slate-400">Rocorp Studio</p>
          </div>
        </div>

        {/* Transform Tools: Move, Rotate, Scale, Direct Drag */}
        <div className="flex items-center gap-1 pr-2 border-r border-slate-800 shrink-0">
          {(
            [
              { id: 'translate', label: 'Mover', key: 'G', icon: Move },
              { id: 'rotate', label: 'Girar', key: 'R', icon: RotateCw },
              { id: 'scale', label: 'Escala', key: 'S', icon: Maximize2 },
              { id: 'drag', label: 'Arrastar', key: 'D', icon: Hand },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                title={`${item.label} (${item.key})`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900/90 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Studio Features: Script Logic, Chat Config, Settings, Save, Test, Publish */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setScriptOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-emerald-300 text-xs font-semibold whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Script ({project.scriptRules.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setChatConfigOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              chatConfigOpen
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700/70 text-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              settingsOpen
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700/70 text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Mapa</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-slate-200 text-xs font-semibold whitespace-nowrap"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Salvar</span>
          </button>

          <button
            type="button"
            onClick={handlePlayTest}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Testar</span>
          </button>

          <button
            type="button"
            onClick={handlePublishNow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Publicar</span>
          </button>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Rocorp Studio"
          className="ml-1 w-7 h-7 rounded-full bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#0F1420]/95 border border-emerald-500/60 text-xs font-semibold text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* RIGHT INSPECTOR PANEL (When an Object is Selected) */}
      {selectedObj && (
        <aside className="absolute top-20 right-3 z-20 w-72 max-h-[68vh] overflow-y-auto bg-[#0D1017]/95 border border-slate-700/80 rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
              Inspetor 3D
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Duplicar objeto"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                title="Remover objeto"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-950 text-slate-300 hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Nome do Objeto</label>
            <input
              type="text"
              value={selectedObj.name}
              onChange={(e) => updateSelectedObj({ name: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Comportamento no Jogo</label>
            <select
              value={selectedObj.behavior}
              onChange={(e) =>
                updateSelectedObj({ behavior: e.target.value as StudioObjectBehavior })
              }
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
            >
              <option value="decor">Decoração</option>
              <option value="solid">Obstáculo Sólido</option>
              <option value="platform">Plataforma / Piso</option>
              <option value="collectible">Coletável (+1 Ponto)</option>
              <option value="npc">Personagem / NPC</option>
              <option value="goal">Bandeira / Objetivo Final</option>
            </select>
          </div>

          {/* Color Picker */}
          <div className="space-y-1.5">
            <label className="text-[11px] text-slate-400">Cor Low-Poly</label>
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateSelectedObj({ colorHex: hex })}
                  className={`w-5 h-5 rounded-md border ${
                    selectedObj.colorHex.toLowerCase() === hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* Position X Y Z */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Posição (X, Y, Z)</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((axis) => (
                <input
                  key={axis}
                  type="number"
                  step={0.25}
                  value={selectedObj.pos[axis]}
                  onChange={(e) => {
                    const nextPos: [number, number, number] = [...selectedObj.pos];
                    nextPos[axis] = Number(e.target.value) || 0;
                    updateSelectedObj({ pos: nextPos });
                  }}
                  className="px-2 py-1 bg-[#07090F] border border-slate-800 rounded-lg text-[11px] font-mono text-white outline-none"
                />
              ))}
            </div>
          </div>

          {/* Rotation Y & Scale */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">
                Girar Y ({Math.round((selectedObj.rot[1] * 180) / Math.PI)}°)
              </label>
              <input
                type="range"
                min={-Math.PI}
                max={Math.PI}
                step={0.05}
                value={selectedObj.rot[1]}
                onChange={(e) => {
                  const nextRot: [number, number, number] = [
                    selectedObj.rot[0],
                    parseFloat(e.target.value),
                    selectedObj.rot[2],
                  ];
                  updateSelectedObj({ rot: nextRot });
                }}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">
                Escala ({selectedObj.scale[0].toFixed(2)}x)
              </label>
              <input
                type="range"
                min={0.3}
                max={3.5}
                step={0.05}
                value={selectedObj.scale[0]}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  updateSelectedObj({ scale: [v, v, v] });
                }}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </aside>
      )}

      {/* CHAT CONFIG MODAL/DRAWER */}
      {chatConfigOpen && (
        <div className="absolute top-20 left-3 z-30 w-80 bg-[#0D1017]/95 border border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-white">Configurar Chat do Jogo</h3>
            <button
              type="button"
              onClick={() => setChatConfigOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-200">
            <span>Chat Ativo no Jogo</span>
            <button
              type="button"
              onClick={() =>
                setProject((p) => ({
                  ...p,
                  chatConfig: { ...p.chatConfig, enabled: !p.chatConfig.enabled },
                }))
              }
              className={`px-3 py-1 rounded-lg font-semibold ${
                project.chatConfig.enabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {project.chatConfig.enabled ? 'Ativado' : 'Desativado'}
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Nome do Canal</label>
            <input
              type="text"
              value={project.chatConfig.channelName}
              onChange={(e) =>
                setProject((p) => ({
                  ...p,
                  chatConfig: { ...p.chatConfig, channelName: e.target.value },
                }))
              }
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Mensagem de Boas-Vindas</label>
            <textarea
              rows={2}
              value={project.chatConfig.welcomeMessage}
              onChange={(e) =>
                setProject((p) => ({
                  ...p,
                  chatConfig: { ...p.chatConfig, welcomeMessage: e.target.value },
                }))
              }
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-200">
            <span>Respostas de Jogadores / IA</span>
            <button
              type="button"
              onClick={() =>
                setProject((p) => ({
                  ...p,
                  chatConfig: { ...p.chatConfig, allowAiReplies: !p.chatConfig.allowAiReplies },
                }))
              }
              className={`px-3 py-1 rounded-lg font-semibold ${
                project.chatConfig.allowAiReplies
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {project.chatConfig.allowAiReplies ? 'Sim' : 'Não'}
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Jogadores Simulados (vírgula)</label>
            <input
              type="text"
              value={project.chatConfig.npcNames.join(', ')}
              onChange={(e) =>
                setProject((p) => ({
                  ...p,
                  chatConfig: {
                    ...p.chatConfig,
                    npcNames: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  },
                }))
              }
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
            />
          </div>
        </div>
      )}

      {/* GAME SETTINGS, TERRAIN & SAVED PROJECTS DRAWER */}
      {settingsOpen && (
        <div className="absolute top-20 left-3 z-30 w-80 sm:w-96 max-h-[72vh] overflow-y-auto bg-[#0D1017]/95 border border-slate-700 rounded-2xl p-4 space-y-3.5 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-white">
              Configurações do Jogo e Mapa
            </h3>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Título do Jogo</label>
            <input
              type="text"
              value={project.title}
              onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Descrição</label>
            <textarea
              rows={2}
              value={project.description}
              onChange={(e) => setProject((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Terreno Base</label>
              <select
                value={project.terrainStyle}
                onChange={(e) =>
                  setProject((p) => ({ ...p, terrainStyle: e.target.value as StudioTerrainStyle }))
                }
                className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              >
                <option value="island">Ilha Low-Poly</option>
                <option value="plains">Planície Verde</option>
                <option value="alps">Montanhas Alpinas</option>
                <option value="flat">Baseplate Plana</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Classificação IRLA</label>
              <select
                value={project.irla}
                onChange={(e) => setProject((p) => ({ ...p, irla: e.target.value as IRLARating }))}
                className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              >
                {IRLA_RATINGS.filter((r) => r !== 'Todas').map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Período Padrão</label>
              <select
                value={project.defaultTime}
                onChange={(e) =>
                  setProject((p) => ({ ...p, defaultTime: e.target.value as TimeOfDay }))
                }
                className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              >
                <option value="day">Dia</option>
                <option value="dawn">Madrugada</option>
                <option value="night">Noite</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Música do Mapa</label>
              <select
                value={project.defaultMusicTrack}
                onChange={(e) =>
                  setProject((p) => ({
                    ...p,
                    defaultMusicTrack: e.target.value as StudioProjectData['defaultMusicTrack'],
                  }))
                }
                className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
              >
                <option value="nordic_ambient">Nórdica Ambiente</option>
                <option value="swiss_folk">Suíça Alpina</option>
                <option value="ro2016_chiptune">Chiptune 2016</option>
                <option value="night_lofi">Noite Lo-Fi</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Skybox por URL (opcional)</label>
            <input
              type="url"
              value={project.defaultSkyboxUrl}
              onChange={(e) => setProject((p) => ({ ...p, defaultSkyboxUrl: e.target.value }))}
              placeholder="https://.../skybox.jpg"
              className="w-full px-2.5 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
            />
          </div>

          {/* Saved Projects Switcher */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Meus Projetos ({savedProjects.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  const fresh = createDefaultStudioProject(creatorName);
                  setProject(fresh);
                  setSelectedId(fresh.objects[0]?.id ?? null);
                  showToast('Novo projeto criado');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold"
              >
                <FolderPlus className="w-3 h-3" /> Novo
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {savedProjects.map((sp) => (
                <button
                  key={sp.projectId}
                  type="button"
                  onClick={() => {
                    setProject(sp);
                    setSelectedId(sp.objects[0]?.id ?? null);
                    showToast(`Projeto carregado: ${sp.title}`);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between border ${
                    sp.projectId === project.projectId
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#07090F] border-slate-800 text-slate-300'
                  }`}
                >
                  <span className="truncate">{sp.title}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {sp.objects.length} obj
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM TOOLBOX DOCK (Inspired by Reference Screenshot 1) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96vw] flex items-center gap-2 bg-[#0B0F18]/95 border border-slate-700/80 rounded-2xl px-3 py-2 shadow-2xl">
        <span className="text-[11px] font-semibold text-slate-400 pr-2 border-r border-slate-800 hidden sm:inline whitespace-nowrap">
          Toolbox
        </span>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-[74vw] pb-0.5">
          {STUDIO_TOOLBOX_ASSETS.slice(0, 12).map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => handleSpawnAsset(asset)}
              title={`Adicionar ${asset.name}`}
              className="group relative w-12 h-12 rounded-xl bg-[#131926] hover:bg-[#1E293B] border border-slate-800 hover:border-blue-500/70 flex items-center justify-center shrink-0 transition-all"
            >
              <StudioAssetIcon asset={asset} size={32} />
              <span className="absolute -bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-slate-950 border border-slate-700 text-[9px] text-slate-300 flex items-center justify-center">
                +
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setExpandedToolboxOpen((v) => !v)}
          title="Abrir Toolbox Completo (22 modelos)"
          className="w-11 h-11 rounded-full bg-white text-slate-950 hover:bg-blue-50 flex items-center justify-center shrink-0 transition-colors"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>

      {/* EXPANDED TOOLBOX CATALOG MODAL */}
      {expandedToolboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#0F1420] border border-slate-700 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-white">
                Toolbox Completo Low-Poly ({filteredToolbox.length})
              </h3>
              <button
                type="button"
                onClick={() => setExpandedToolboxOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'todos', label: 'Todos' },
                    { id: 'natureza', label: 'Natureza' },
                    { id: 'construcoes', label: 'Construções' },
                    { id: 'objetos', label: 'Objetos' },
                    { id: 'personagens', label: 'Personagens' },
                    { id: 'terreno', label: 'Terreno' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setToolboxCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      toolboxCategory === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#07090F] text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={toolboxSearch}
                  onChange={(e) => setToolboxSearch(e.target.value)}
                  placeholder="Buscar objeto..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#07090F] border border-slate-800 rounded-lg text-xs text-white outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {filteredToolbox.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => handleSpawnAsset(asset)}
                  className="p-3 rounded-xl bg-[#07090F] hover:bg-slate-800/80 border border-slate-800 hover:border-blue-500 flex flex-col items-center gap-2 text-center transition-colors"
                >
                  <StudioAssetIcon asset={asset} size={42} />
                  <span className="text-xs font-medium text-white line-clamp-1">
                    {asset.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PUBLISHED SUCCESS MODAL */}
      {publishedGameResult && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0F1420] border border-emerald-500/60 rounded-2xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/50 text-emerald-400 mx-auto flex items-center justify-center">
              <Rocket className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-display font-bold text-white">
                Jogo Publicado no ROCOrp!
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                "{publishedGameResult.title}" agora está disponível no catálogo com o mapa 3D,
                objetos, configurações de chat e scripts idênticos ao que você criou.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = publishedGameResult;
                  setPublishedGameResult(null);
                  onPlayTest(target);
                }}
                className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl"
              >
                Jogar Agora
              </button>
              <button
                type="button"
                onClick={() => {
                  setPublishedGameResult(null);
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl"
              >
                Ir ao Catálogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VISUAL NODE SCRIPT GRAPH EDITOR (Inspired by Reference Screenshot 2) */}
      {scriptOpen && (
        <StudioScriptEditor
          rules={project.scriptRules}
          onChangeRules={(nextRules) =>
            setProject((prev) => ({ ...prev, scriptRules: nextRules }))
          }
          onClose={() => setScriptOpen(false)}
        />
      )}
    </div>
  );
};
