/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroNode {
  pos: THREE.Vector3;
  tier: 0 | 1 | 2;
  group: THREE.Group;
  ring: THREE.Mesh;
  pulsePhase: number;
}

interface HeroFlow {
  curve: THREE.QuadraticBezierCurve3;
  particle: THREE.Mesh;
  speed: number;
  offset: number;
  delayed: boolean;
}

const _vec = new THREE.Vector3();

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

export function HeroNetwork3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x07090e, 1);

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090e);
    scene.fog = new THREE.FogExp2(0x07090e, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(0, 6.8, 19.5);
    camera.lookAt(0, 0, 0);

    // Three-point studio lighting + cool/violet contrast
    const hemi = new THREE.HemisphereLight(0x8ba2ff, 0x0b1220, 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xede9fe, 2.0);
    keyLight.position.set(10, 14, 12);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.4);
    rimLight.position.set(-14, -4, -10);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Subtle polar reference grid
    const gridRings = [4.0, 7.6, 11.2];
    const gridMat = new THREE.LineBasicMaterial({
      color: 0x24304d,
      transparent: true,
      opacity: 0.35,
    });
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [gridMat];

    for (const r of gridRings) {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 96; s++) {
        const a = (s / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, -3.2, Math.sin(a) * r));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      disposableGeos.push(g);
      rootGroup.add(new THREE.Line(g, gridMat));
    }

    // Build deterministic interconnected bank hubs (composite multi-part nodes)
    const nodes: HeroNode[] = [];
    const coreGeo = new THREE.OctahedronGeometry(0.42, 1);
    const shellGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.14, 6);
    const ringGeo = new THREE.TorusGeometry(0.76, 0.025, 10, 36);
    disposableGeos.push(coreGeo, shellGeo, ringGeo);

    const hubMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1b2336,
      metalness: 0.85,
      roughness: 0.25,
    });
    const violetEmissive = new THREE.MeshStandardMaterial({
      color: 0x7c5cff,
      emissive: 0x7c5cff,
      emissiveIntensity: 0.9,
      metalness: 0.3,
      roughness: 0.2,
    });
    const cyanEmissive = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.85,
      metalness: 0.25,
      roughness: 0.25,
    });
    const amberEmissive = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      metalness: 0.2,
      roughness: 0.25,
    });
    disposableMats.push(hubMetalMat, violetEmissive, cyanEmissive, amberEmissive);

    const ringSpecs: Array<{ count: number; radius: number; yAmp: number; tier: 0 | 1 | 2 }> = [
      { count: 5, radius: 3.4, yAmp: 0.9, tier: 0 },
      { count: 9, radius: 6.8, yAmp: 1.9, tier: 1 },
      { count: 12, radius: 10.2, yAmp: 2.5, tier: 2 },
    ];

    let seedVal = 1337;
    const rand = () => {
      seedVal = (seedVal * 1664525 + 1013904223) >>> 0;
      return seedVal / 4294967296;
    };

    for (const spec of ringSpecs) {
      for (let i = 0; i < spec.count; i++) {
        const angle = (i / spec.count) * Math.PI * 2 + spec.tier * 0.42;
        const r = spec.radius + (rand() - 0.5) * 0.8;
        const y = Math.sin(angle * 2 + spec.tier) * spec.yAmp + (rand() - 0.5) * 0.7;
        const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

        const group = new THREE.Group();
        group.position.copy(pos);
        const s = spec.tier === 0 ? 1.2 : spec.tier === 1 ? 0.92 : 0.7;
        group.scale.setScalar(s);

        const matChoice =
          spec.tier === 0 ? cyanEmissive : rand() > 0.78 ? amberEmissive : violetEmissive;
        const core = new THREE.Mesh(coreGeo, matChoice);
        const base = new THREE.Mesh(shellGeo, hubMetalMat);
        base.position.y = -0.34;
        const cap = new THREE.Mesh(shellGeo, hubMetalMat);
        cap.position.y = 0.34;
        cap.scale.setScalar(0.68);
        const ring = new THREE.Mesh(ringGeo, matChoice);
        ring.rotation.x = Math.PI / 2;

        group.add(core, base, cap, ring);
        rootGroup.add(group);
        nodes.push({ pos, tier: spec.tier, group, ring, pulsePhase: rand() * Math.PI * 2 });
      }
    }

    // Curved pathways & moving transaction particles
    const flows: HeroFlow[] = [];
    const particleGeo = new THREE.SphereGeometry(0.085, 8, 8);
    disposableGeos.push(particleGeo);

    const lineCyan = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.24 });
    const lineViolet = new THREE.LineBasicMaterial({ color: 0x7c5cff, transparent: true, opacity: 0.22 });
    const lineAmber = new THREE.LineDashedMaterial({
      color: 0xf59e0b,
      dashSize: 0.28,
      gapSize: 0.18,
      transparent: true,
      opacity: 0.45,
    });
    const ptCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const ptViolet = new THREE.MeshBasicMaterial({ color: 0xa78bfa });
    const ptAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    disposableMats.push(lineCyan, lineViolet, lineAmber, ptCyan, ptViolet, ptAmber);

    for (let i = 0; i < nodes.length; i++) {
      const connections = nodes[i].tier === 0 ? 4 : nodes[i].tier === 1 ? 3 : 2;
      for (let c = 0; c < connections; c++) {
        const targetIdx = (i + 1 + Math.floor(rand() * (nodes.length - 1))) % nodes.length;
        if (targetIdx === i) continue;
        const a = nodes[i].pos;
        const b = nodes[targetIdx].pos;
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y += a.distanceTo(b) * 0.14;

        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const pts = curve.getPoints(28);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        disposableGeos.push(geo);

        const isDelayed = rand() < 0.16;
        const line = new THREE.Line(geo, isDelayed ? lineAmber : rand() > 0.5 ? lineCyan : lineViolet);
        if (isDelayed) line.computeLineDistances();
        rootGroup.add(line);

        const particle = new THREE.Mesh(particleGeo, isDelayed ? ptAmber : rand() > 0.45 ? ptCyan : ptViolet);
        rootGroup.add(particle);
        flows.push({
          curve,
          particle,
          speed: isDelayed ? 0.08 + rand() * 0.06 : 0.18 + rand() * 0.22,
          offset: rand(),
          delayed: isDelayed,
        });
      }
    }

    // Distant field points for depth
    const dustCount = 260;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (rand() - 0.5) * 44;
      dustPositions[i * 3 + 1] = (rand() - 0.5) * 24;
      dustPositions[i * 3 + 2] = (rand() - 0.5) * 34;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0x64748b,
      size: 0.08,
      transparent: true,
      opacity: 0.5,
    });
    disposableGeos.push(dustGeo);
    disposableMats.push(dustMat);
    scene.add(new THREE.Points(dustGeo, dustMat));

    // Subtle mouse parallax
    let targetRotX = 0;
    let targetRotY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetRotY = nx * 0.28;
      targetRotX = ny * 0.12;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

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
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      rootGroup.rotation.y += dt * 0.08;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetRotY * 5.2, 2.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 6.8 + targetRotX * 3.0, 2.2, dt);
      camera.lookAt(0, -0.3, 0);

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = 1 + Math.sin(elapsed * 1.4 + n.pulsePhase) * 0.06;
        n.ring.scale.setScalar(pulse);
        n.ring.rotation.z = elapsed * 0.25 + n.pulsePhase;
      }

      for (let i = 0; i < flows.length; i++) {
        const f = flows[i];
        const rawT = (f.offset + elapsed * f.speed) % 1;
        // Delayed flows stall briefly mid-flight to visually depict acknowledgement hesitation
        const t = f.delayed && rawT > 0.45 && rawT < 0.68 ? 0.45 + (rawT - 0.45) * 0.12 : rawT;
        f.curve.getPoint(t, _vec);
        f.particle.position.copy(_vec);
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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#07090E] terminal-grid">
        <div className="text-center px-6">
          <div className="text-xs text-[#8B96AE] tracking-wide">
            Interactive 3D network viewport unavailable in current graphics context
          </div>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full" aria-hidden="true" />;
}
