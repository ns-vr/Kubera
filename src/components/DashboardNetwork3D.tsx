/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, Tag, Layers } from 'lucide-react';
import { Institution, SimulationState } from '../engine/types';

interface ProjectedLabel {
  id: string;
  code: string;
  x: number;
  y: number;
  visible: boolean;
  isStressed: boolean;
  isSelected: boolean;
  liqPct: number;
}

const _vec = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _color = new THREE.Color();

const COLOR_HEALTHY = new THREE.Color(0x10b981);
const COLOR_CYAN = new THREE.Color(0x22d3ee);
const COLOR_RESERVE = new THREE.Color(0x7c5cff);
const COLOR_WARNING = new THREE.Color(0xf59e0b);
const COLOR_STRESS = new THREE.Color(0xe11d48);
const COLOR_MUTED_EDGE = new THREE.Color(0x283552);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface DashboardNetwork3DProps {
  simState: SimulationState;
  selectedBankId: string | null;
  onSelectBank: (bankId: string | null) => void;
}

export function DashboardNetwork3D({
  simState,
  selectedBankId,
  onSelectBank,
}: DashboardNetwork3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<SimulationState>(simState);
  const selectedRef = useRef<string | null>(selectedBankId);
  const onSelectRef = useRef(onSelectBank);
  const resetCamRef = useRef<(() => void) | null>(null);

  const [showLabels, setShowLabels] = useState(true);
  const [showDelayedOnly, setShowDelayedOnly] = useState(false);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const showLabelsRef = useRef(showLabels);
  const delayedOnlyRef = useRef(showDelayedOnly);

  stateRef.current = simState;
  selectedRef.current = selectedBankId;
  onSelectRef.current = onSelectBank;
  showLabelsRef.current = showLabels;
  delayedOnlyRef.current = showDelayedOnly;

  // Rebuild trigger whenever the topology (institution count or seed) changes
  const topologyKey = `${simState.seed}-${simState.institutions.length}-${simState.edges.length}`;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x090c14, 1);

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090c14);
    scene.fog = new THREE.FogExp2(0x090c14, 0.025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    const defaultCamPos = new THREE.Vector3(0, 11.5, 20.5);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 7;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.target.set(0, 0, 0);

    resetCamRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    // Lighting rig
    scene.add(new THREE.HemisphereLight(0x94a3b8, 0x0f172a, 0.95));
    const keyLight = new THREE.DirectionalLight(0xe2e8f0, 1.9);
    keyLight.position.set(12, 18, 12);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7c5cff, 1.3);
    rimLight.position.set(-14, 6, -12);
    scene.add(rimLight);
    const accentLight = new THREE.DirectionalLight(0x22d3ee, 1.0);
    accentLight.position.set(10, -4, -14);
    scene.add(accentLight);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // Subtle concentric polar grid floor matching banking tiers
    const floorY = -3.4;
    const gridMat = new THREE.LineBasicMaterial({ color: 0x1e273e, transparent: true, opacity: 0.65 });
    disposableMats.push(gridMat);
    for (const r of [2.7, 5.4, 8.2, 10.6]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, floorY, Math.sin(a) * r));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      disposableGeos.push(g);
      scene.add(new THREE.Line(g, gridMat));
    }

    // Build bank node visual groups from initial topology
    const nodeCoreGeo = new THREE.OctahedronGeometry(0.42, 1);
    const nodeCollarGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.14, 6);
    const nodeHaloGeo = new THREE.TorusGeometry(0.8, 0.032, 10, 32);
    const nodeSelectGeo = new THREE.TorusGeometry(1.06, 0.04, 10, 40);
    const proxyGeo = new THREE.SphereGeometry(0.95, 10, 10);
    disposableGeos.push(nodeCoreGeo, nodeCollarGeo, nodeHaloGeo, nodeSelectGeo, proxyGeo);

    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x182032,
      metalness: 0.85,
      roughness: 0.25,
    });
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const selectMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 });
    disposableMats.push(collarMat, proxyMat, selectMat);

    const nodeVisuals = new Map<
      string,
      {
        group: THREE.Group;
        core: THREE.Mesh;
        coreMat: THREE.MeshStandardMaterial;
        halo: THREE.Mesh;
        haloMat: THREE.MeshBasicMaterial;
        selectRing: THREE.Mesh;
        pos: THREE.Vector3;
      }
    >();
    const pickables: THREE.Object3D[] = [];

    for (const inst of stateRef.current.institutions) {
      const group = new THREE.Group();
      const pos = new THREE.Vector3(inst.position[0], inst.position[1], inst.position[2]);
      group.position.copy(pos);

      const scale = inst.tier === 'Tier 1' ? 1.25 : inst.tier === 'Tier 2' ? 0.96 : 0.78;
      group.scale.setScalar(scale);

      const coreMat = new THREE.MeshStandardMaterial({
        color: COLOR_CYAN.clone(),
        emissive: COLOR_CYAN.clone(),
        emissiveIntensity: 0.7,
        metalness: 0.35,
        roughness: 0.25,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: COLOR_RESERVE.clone(),
        transparent: true,
        opacity: 0.25,
      });
      disposableMats.push(coreMat, haloMat);

      const core = new THREE.Mesh(nodeCoreGeo, coreMat);
      const collar = new THREE.Mesh(nodeCollarGeo, collarMat);
      collar.position.y = -0.35;
      const halo = new THREE.Mesh(nodeHaloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      const selectRing = new THREE.Mesh(nodeSelectGeo, selectMat);
      selectRing.rotation.x = Math.PI / 2;
      selectRing.visible = false;

      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.userData = { bankId: inst.id, code: inst.code };
      pickables.push(proxy);

      // Subtle vertical drop line anchoring node to reference plane
      const anchorGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -0.42, 0),
        new THREE.Vector3(0, (floorY - pos.y) / scale, 0),
      ]);
      const anchorMat = new THREE.LineBasicMaterial({ color: 0x222c44, transparent: true, opacity: 0.32 });
      disposableGeos.push(anchorGeo);
      disposableMats.push(anchorMat);
      group.add(new THREE.Line(anchorGeo, anchorMat));

      group.add(core, collar, halo, selectRing, proxy);
      scene.add(group);
      nodeVisuals.set(inst.id, { group, core, coreMat, halo, haloMat, selectRing, pos });
    }

    // Build curved directed edges from actual network topology
    const edgeVisuals = new Map<
      string,
      {
        curve: THREE.QuadraticBezierCurve3;
        line: THREE.Line;
        mat: THREE.LineBasicMaterial;
        sourceId: string;
        targetId: string;
      }
    >();

    for (const edge of stateRef.current.edges) {
      const sNode = nodeVisuals.get(edge.source);
      const tNode = nodeVisuals.get(edge.target);
      if (!sNode || !tNode) continue;

      const mid = sNode.pos.clone().add(tNode.pos).multiplyScalar(0.5);
      const dist = sNode.pos.distanceTo(tNode.pos);
      mid.y += Math.max(0.5, dist * 0.14);
      // Slight lateral curve offset so bidirectional edges remain distinguishable
      const offsetX = -(tNode.pos.z - sNode.pos.z) * 0.06;
      const offsetZ = (tNode.pos.x - sNode.pos.x) * 0.06;
      mid.x += offsetX;
      mid.z += offsetZ;

      const curve = new THREE.QuadraticBezierCurve3(sNode.pos, mid, tNode.pos);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(20));
      const mat = new THREE.LineBasicMaterial({
        color: COLOR_MUTED_EDGE.clone(),
        transparent: true,
        opacity: 0.2,
      });
      disposableGeos.push(geo);
      disposableMats.push(mat);

      const line = new THREE.Line(geo, mat);
      scene.add(line);
      edgeVisuals.set(`${edge.source}->${edge.target}`, {
        curve,
        line,
        mat,
        sourceId: edge.source,
        targetId: edge.target,
      });
    }

    // InstancedMesh pool for live simulation transaction particles (up to 160 active payments)
    const MAX_PARTICLES = 160;
    const pGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    disposableGeos.push(pGeo);
    disposableMats.push(pMat);
    const particlesMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    particlesMesh.frustumCulled = false;
    particlesMesh.count = 0;
    scene.add(particlesMesh);
    const _mat4 = new THREE.Matrix4();
    const _quat = new THREE.Quaternion();
    const _scale = new THREE.Vector3();

    // Raycasting for bank selection & hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return; // ignore orbit drags
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        onSelectRef.current(hits[0].object.userData.bankId);
      } else {
        onSelectRef.current(null);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 65) return;
      lastHoverTime = now;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredCode(hits[0].object.userData.code);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredCode(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastLabelSync = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) frameId = window.setTimeout(poll, 6);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.elapsedTime;
      const state = stateRef.current;
      const selId = selectedRef.current;
      const delayedOnly = delayedOnlyRef.current;

      controls.update();

      // Update nodes from live simulation state
      for (let i = 0; i < state.institutions.length; i++) {
        const inst: Institution = state.institutions[i];
        const vis = nodeVisuals.get(inst.id);
        if (!vis) continue;

        const liqRatio = inst.initialLiquidity > 0 ? inst.availableLiquidity / inst.initialLiquidity : 1;
        if (inst.isStressed || inst.stressLevel >= 0.52) {
          _color.copy(COLOR_STRESS);
        } else if (inst.lastAckDelayedCount > 0 || inst.stressLevel >= 0.28 || liqRatio < 0.65) {
          _color.copy(COLOR_WARNING);
        } else if (inst.tier === 'Tier 1') {
          _color.copy(COLOR_CYAN);
        } else {
          _color.copy(COLOR_HEALTHY);
        }

        vis.coreMat.color.lerp(_color, 0.16);
        vis.coreMat.emissive.lerp(_color, 0.16);
        vis.coreMat.emissiveIntensity = inst.isStressed
          ? 1.05 + Math.sin(elapsed * 4.5 + i) * 0.25
          : 0.55 + Math.min(0.5, liqRatio * 0.35);

        // Halo ring represents active liquidity reservation / unconfirmed obligation exposure
        const hasReserve = inst.reservedLiquidity > 1 || inst.unconfirmedDebit > 2;
        vis.haloMat.color.copy(inst.unconfirmedDebit > inst.reservedLiquidity ? COLOR_WARNING : COLOR_RESERVE);
        vis.haloMat.opacity = hasReserve ? Math.min(0.85, 0.28 + inst.stressLevel * 0.5) : 0.14;
        vis.halo.rotation.z = elapsed * 0.4 + i * 0.5;
        const rScale = hasReserve ? 1.0 + Math.sin(elapsed * 2.2 + i) * 0.08 : 0.94;
        vis.halo.scale.setScalar(rScale);

        vis.selectRing.visible = selId === inst.id;
        if (vis.selectRing.visible) {
          vis.selectRing.rotation.z = -elapsed * 0.8;
        }
      }

      // Update edges from live congestion & delayed ACK counts
      for (let i = 0; i < state.edges.length; i++) {
        const e = state.edges[i];
        const vis = edgeVisuals.get(`${e.source}->${e.target}`);
        if (!vis) continue;

        const isConnectedToSel = selId !== null && (e.source === selId || e.target === selId);
        if (delayedOnly && e.delayedAckCount === 0 && !isConnectedToSel) {
          vis.mat.opacity = 0.04;
          vis.mat.color.copy(COLOR_MUTED_EDGE);
          continue;
        }

        if (e.delayedAckCount > 0) {
          vis.mat.color.copy(COLOR_WARNING);
          vis.mat.opacity = isConnectedToSel ? 0.95 : Math.min(0.75, 0.35 + e.delayedAckCount * 0.15);
        } else if (e.congestion > 0.45) {
          vis.mat.color.copy(COLOR_RESERVE);
          vis.mat.opacity = isConnectedToSel ? 0.9 : 0.52;
        } else if (e.activeCount > 0) {
          vis.mat.color.copy(COLOR_CYAN);
          vis.mat.opacity = isConnectedToSel ? 0.85 : 0.36;
        } else {
          vis.mat.color.copy(COLOR_MUTED_EDGE);
          vis.mat.opacity = isConnectedToSel ? 0.65 : selId ? 0.07 : 0.18;
        }
      }

      // Update live transaction particles via InstancedMesh
      let pCount = 0;
      const payments = state.payments;
      for (let i = 0; i < payments.length && pCount < MAX_PARTICLES; i++) {
        const pmt = payments[i];
        if (delayedOnly && pmt.executionState !== 'EXECUTED_UNCONFIRMED' && !pmt.isDuplicateExecution) {
          continue;
        }
        const ev = edgeVisuals.get(`${pmt.senderId}->${pmt.receiverId}`);
        if (!ev) continue;

        const animOffset = state.status === 'running' ? (elapsed * 0.55 + i * 0.17) % 1 : pmt.progress;
        let t = animOffset;
        if (pmt.executionState === 'NOT_EXECUTED') {
          t = 0.08 + ((elapsed * 0.15 + i * 0.11) % 0.14);
          _color.setHex(0x64748b);
        } else if (pmt.isDuplicateExecution) {
          _color.copy(COLOR_STRESS);
        } else if (pmt.executionState === 'EXECUTED_UNCONFIRMED') {
          t = 0.38 + ((elapsed * 0.2 + i * 0.19) % 0.26);
          _color.copy(COLOR_WARNING);
        } else {
          _color.copy(COLOR_CYAN);
        }

        ev.curve.getPoint(Math.min(1, Math.max(0, t)), _vec);
        const pScale = pmt.isDuplicateExecution ? 1.45 : Math.min(1.5, Math.max(0.7, pmt.amount / 24));
        _scale.setScalar(pScale);
        _mat4.compose(_vec, _quat, _scale);
        particlesMesh.setMatrixAt(pCount, _mat4);
        particlesMesh.setColorAt(pCount, _color);
        pCount++;
      }
      particlesMesh.count = pCount;
      particlesMesh.instanceMatrix.needsUpdate = true;
      if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;

      renderer.render(scene, camera);

      // Sync lightweight HTML label overlay at ~10Hz
      const now = performance.now();
      if (showLabelsRef.current && now - lastLabelSync > 110) {
        lastLabelSync = now;
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        const nextLabels: ProjectedLabel[] = state.institutions.map((inst) => {
          _proj.set(inst.position[0], inst.position[1] + 0.85, inst.position[2]);
          _proj.project(camera);
          const visible = _proj.z > -1 && _proj.z < 1 && Math.abs(_proj.x) < 1.02 && Math.abs(_proj.y) < 1.02;
          return {
            id: inst.id,
            code: inst.code,
            x: ((_proj.x + 1) / 2) * cw,
            y: (-(_proj.y - 1) / 2) * ch,
            visible,
            isStressed: inst.isStressed,
            isSelected: selId === inst.id,
            liqPct: Math.round((inst.availableLiquidity / Math.max(1, inst.initialLiquidity)) * 100),
          };
        });
        setLabels(nextLabels);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [topologyKey]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#090C14] p-6 text-center">
        <p className="text-xs text-[#8B96AE]">WebGL context unavailable — select an institution below to inspect live state.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 max-w-md">
          {simState.institutions.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelectBank(b.id)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border ${
                selectedBankId === b.id
                  ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#F1F5F9]'
                  : 'border-[#1E2538] bg-[#141824] text-[#8B96AE]'
              }`}
            >
              {b.code}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090C14]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Semantic HTML projected node labels */}
      {showLabels && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {labels.map(
            (l) =>
              l.visible && (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectBank(l.id)}
                  style={{ transform: `translate(${l.x}px, ${l.y}px) translate(-50%, -100%)` }}
                  className={`pointer-events-auto absolute top-0 left-0 px-1.5 py-0.5 text-[10px] font-mono tracking-tight rounded transition-colors whitespace-nowrap ${
                    l.isSelected
                      ? 'bg-[#22D3EE] text-[#07090E] font-semibold'
                      : l.isStressed
                      ? 'bg-[#E11D48]/85 text-white'
                      : 'bg-[#0B0E17]/80 text-[#CBD5E1] hover:text-white border border-[#25304A]/80'
                  }`}
                >
                  {l.code}
                  <span className="ml-1 opacity-75">{l.liqPct}%</span>
                </button>
              )
          )}
        </div>
      )}

      {/* Discreet top-left legend (no backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 pointer-events-none flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 bg-[#0A0D15]/90 border border-[#1E2538] rounded text-[10px] font-mono text-[#8B96AE]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#22D3EE]" /> Tier 1 / Settled
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Healthy
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Delayed / Unconfirmed
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#7C5CFF]" /> Reserved
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#E11D48]" /> Stressed / Duplicate
        </span>
      </div>

      {/* Hover hint */}
      {hoveredCode && (
        <div className="absolute top-3 right-3 pointer-events-none px-2 py-1 bg-[#0A0D15]/90 border border-[#22D3EE]/50 rounded text-[10px] font-mono text-[#22D3EE]">
          Inspect {hoveredCode}
        </div>
      )}

      {/* Compact bottom control dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 bg-[#0A0D15]/92 border border-[#1E2538] rounded-md">
        <button
          type="button"
          onClick={() => setShowLabels((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 ${
            showLabels
              ? 'bg-[#1E2538] text-[#F1F5F9]'
              : 'text-[#8B96AE] hover:text-[#F1F5F9]'
          }`}
        >
          <Tag className="w-3 h-3" /> Labels
        </button>
        <button
          type="button"
          onClick={() => setShowDelayedOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 ${
            showDelayedOnly
              ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
              : 'text-[#8B96AE] hover:text-[#F1F5F9]'
          }`}
        >
          <Layers className="w-3 h-3" /> Isolate Unconfirmed
        </button>
        <button
          type="button"
          onClick={() => resetCamRef.current?.()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#8B96AE] hover:text-[#F1F5F9] rounded transition-colors whitespace-nowrap shrink-0"
          title="Reset camera angle"
        >
          <RotateCcw className="w-3 h-3" /> Reset View
        </button>
      </div>
    </div>
  );
}
