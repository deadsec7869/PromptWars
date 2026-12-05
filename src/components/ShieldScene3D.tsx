"use client";

/**
 * ShieldScene3D - Three.js WebGL "Aegis Shield Core" Component
 *
 * A multi-layered 3D shield visualization that reacts to analysis state:
 * - Inner faceted icosahedron with glass-like physical material
 * - Two tilted orbital gyroscope rings
 * - Ambient floating security nodes
 * - State-reactive color, pulse, and motion behaviors
 * - Pointer-parallax camera drift
 * - Full WebGL cleanup on unmount
 * - Silent CSS gradient fallback if WebGL unavailable
 */

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";

type ShieldStatus = "idle" | "analyzing" | "SCAM_HOOK" | "SUSPICIOUS" | "SAFE";

interface ShieldScene3DProps {
  status: ShieldStatus;
  className?: string;
}

// ============================================================================
// COLOR PALETTES PER STATE
// ============================================================================

const STATE_COLORS: Record<ShieldStatus, {
  core: { color: number; emissive: number; emissiveIntensity: number };
  ring1: { color: number; emissive: number };
  ring2: { color: number; emissive: number };
  nodes: { color: number; emissive: number };
  bg: { color1: number; color2: number };
}> = {
  idle: {
    core: { color: 0x0a1628, emissive: 0x003d6b, emissiveIntensity: 0.15 },
    ring1: { color: 0x00d4ff, emissive: 0x004466 },
    ring2: { color: 0x0088cc, emissive: 0x002244 },
    nodes: { color: 0x00ffff, emissive: 0x003366 },
    bg: { color1: 0x030712, color2: 0x0a1628 },
  },
  analyzing: {
    core: { color: 0x0d1b2e, emissive: 0x0066cc, emissiveIntensity: 0.35 },
    ring1: { color: 0x00aaff, emissive: 0x0055aa },
    ring2: { color: 0x0088ff, emissive: 0x004488 },
    nodes: { color: 0x44ddff, emissive: 0x0066aa },
    bg: { color1: 0x050d1a, color2: 0x0d1b2e },
  },
  SCAM_HOOK: {
    core: { color: 0x2d0a0a, emissive: 0xcc0000, emissiveIntensity: 0.6 },
    ring1: { color: 0xff3300, emissive: 0xaa0000 },
    ring2: { color: 0xff6600, emissive: 0x883300 },
    nodes: { color: 0xff4422, emissive: 0xaa1100 },
    bg: { color1: 0x1a0303, color2: 0x2d0a0a },
  },
  SUSPICIOUS: {
    core: { color: 0x2d1f0a, emissive: 0xcc8800, emissiveIntensity: 0.4 },
    ring1: { color: 0xffaa00, emissive: 0x886600 },
    ring2: { color: 0xffcc00, emissive: 0x664400 },
    nodes: { color: 0xffdd44, emissive: 0x886600 },
    bg: { color1: 0x1a1203, color2: 0x2d1f0a },
  },
  SAFE: {
    core: { color: 0x0a2d0a, emissive: 0x00cc33, emissiveIntensity: 0.3 },
    ring1: { color: 0x00ff44, emissive: 0x006622 },
    ring2: { color: 0x44ff88, emissive: 0x004422 },
    nodes: { color: 0x88ffaa, emissive: 0x006633 },
    bg: { color1: 0x031a03, color2: 0x0a2d0a },
  },
};

// ============================================================================
// SHADER MATERIALS
// ============================================================================

const coreVertexShader = `
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vElevation;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vElevation = length(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const coreFragmentShader = `
  uniform vec3 uCoreColor;
  uniform vec3 uEmissiveColor;
  uniform float uEmissiveIntensity;
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uCameraPosition;

  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vElevation;

  void main() {
    // Fresnel/rim lighting for glass-like sheen
    vec3 viewDir = normalize(uCameraPosition - vWorldPosition);
    float rim = 1.0 - max(dot(vNormal, viewDir), 0.0);
    rim = pow(rim, 2.5);

    // Faceted shading with subtle noise
    float noise = sin(vWorldPosition.x * 10.0 + uTime) * sin(vWorldPosition.y * 10.0 + uTime * 0.7) * sin(vWorldPosition.z * 10.0 + uTime * 0.5) * 0.02;

    // Base color with elevation variation
    vec3 color = uCoreColor * (0.9 + 0.2 * vElevation) + noise;

    // Emissive pulse
    float pulse = sin(uTime * 2.0) * 0.5 + 0.5;
    vec3 emissive = uEmissiveColor * uEmissiveIntensity * (0.5 + 0.5 * pulse * uPulse);

    // Rim highlight
    vec3 rimColor = vec3(0.2, 0.6, 1.0) * rim * 0.8;

    gl_FragColor = vec4(color + emissive + rimColor, 0.92);
  }
`;

const ringVertexShader = `
  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const ringFragmentShader = `
  uniform vec3 uRingColor;
  uniform vec3 uEmissiveColor;
  uniform float uTime;
  uniform float uSweep;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    // Orbital sweep effect
    float angle = atan(vPosition.y, vPosition.x);
    float sweep = sin(angle * 3.0 - uTime * 2.0 - uSweep * 6.28) * 0.5 + 0.5;

    // Radial gradient
    float radial = 1.0 - smoothstep(0.85, 1.0, vUv.x);

    float alpha = radial * (0.3 + 0.7 * sweep) * uOpacity;
    vec3 color = mix(uRingColor * 0.5, uEmissiveColor, sweep * 0.5);

    gl_FragColor = vec4(color, alpha);
  }
`;

const nodeVertexShader = `
  attribute float uSize;
  attribute float uPhase;
  varying float vPhase;
  varying float vSize;

  void main() {
    vPhase = uPhase;
    vSize = uSize;
    vec3 pos = position;
    // Subtle floating motion in vertex shader
    float floatY = sin(uPhase * 2.0) * 0.05;
    pos.y += floatY;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uSize * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const nodeFragmentShader = `
  uniform vec3 uNodeColor;
  uniform vec3 uEmissiveColor;
  uniform float uTime;
  uniform float uPulse;

  varying float vPhase;
  varying float vSize;

  void main() {
    // Circular point with soft edge
    float dist = length(gl_PointCoord - 0.5) * 2.0;
    float alpha = smoothstep(1.0, 0.0, dist);

    // Pulse per node
    float pulse = sin(uTime * 1.5 + vPhase * 6.28) * 0.5 + 0.5;
    vec3 color = mix(uNodeColor, uEmissiveColor, pulse * 0.6 * uPulse);

    gl_FragColor = vec4(color, alpha * 0.8);
  }
`;

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ShieldScene3D({ status, className = "" }: ShieldScene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Three.js refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const coreRef = useRef<THREE.Mesh | null>(null);
  const ring1Ref = useRef<THREE.Mesh | null>(null);
  const ring2Ref = useRef<THREE.Mesh | null>(null);
  const nodesRef = useRef<THREE.Points | null>(null);
  const animationIdRef = useRef<number | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Animation state
  const timeRef = useRef(0);
  const targetTimeRef = useRef(0);
  const pulseRef = useRef(0);
  const sweepRef = useRef(0);
  const cameraOffsetRef = useRef({ x: 0, y: 0 });
  const targetCameraOffsetRef = useRef({ x: 0, y: 0 });

  // Check WebGL availability and reduced motion
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      setWebglAvailable(!!gl);
    } catch {
      setWebglAvailable(false);
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  // Initialize Three.js scene
  const initScene = useCallback(() => {
    if (!mountRef.current || !webglAvailable) return;

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 3.5);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(1, 1); // Will be resized by ResizeObserver
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    rendererRef.current = renderer;

    mountRef.current.appendChild(renderer.domElement);

    // ========================================================================
    // CORE ICOSAHEDRON - Faceted glass-like shield
    // ========================================================================
    const coreGeometry = new THREE.IcosahedronGeometry(0.85, 1); // faceted
    const coreMaterial = new THREE.ShaderMaterial({
      vertexShader: coreVertexShader,
      fragmentShader: coreFragmentShader,
      uniforms: {
        uCoreColor: { value: new THREE.Color(STATE_COLORS.idle.core.color) },
        uEmissiveColor: { value: new THREE.Color(STATE_COLORS.idle.core.emissive) },
        uEmissiveIntensity: { value: STATE_COLORS.idle.core.emissiveIntensity },
        uTime: { value: 0 },
        uPulse: { value: 1 },
        uCameraPosition: { value: new THREE.Vector3(0, 0, 3.5) },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    coreRef.current = core;
    scene.add(core);

    // ========================================================================
    // ORBITAL RING 1 - Primary gyroscope ring
    // ========================================================================
    const ringGeometry = new THREE.RingGeometry(1.1, 1.35, 64, 1, 0, Math.PI * 2);
    const ringMaterial1 = new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      uniforms: {
        uRingColor: { value: new THREE.Color(STATE_COLORS.idle.ring1.color) },
        uEmissiveColor: { value: new THREE.Color(STATE_COLORS.idle.ring1.emissive) },
        uTime: { value: 0 },
        uSweep: { value: 0 },
        uOpacity: { value: 0.6 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ring1 = new THREE.Mesh(ringGeometry, ringMaterial1);
    ring1.rotation.x = -Math.PI / 2;
    ring1.rotation.z = Math.PI / 6; // tilted
    ring1Ref.current = ring1;
    scene.add(ring1);

    // ========================================================================
    // ORBITAL RING 2 - Secondary counter-rotating ring
    // ========================================================================
    const ringGeometry2 = new THREE.RingGeometry(1.45, 1.6, 64, 1, 0, Math.PI * 2);
    const ringMaterial2 = new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      uniforms: {
        uRingColor: { value: new THREE.Color(STATE_COLORS.idle.ring2.color) },
        uEmissiveColor: { value: new THREE.Color(STATE_COLORS.idle.ring2.emissive) },
        uTime: { value: 0 },
        uSweep: { value: 0 },
        uOpacity: { value: 0.45 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ring2 = new THREE.Mesh(ringGeometry2, ringMaterial2);
    ring2.rotation.x = Math.PI / 2.5;
    ring2.rotation.y = -Math.PI / 4; // counter-tilted
    ring2Ref.current = ring2;
    scene.add(ring2);

    // ========================================================================
    // FLOATING SECURITY NODES - Ambient particle field
    // ========================================================================
    const nodeCount = 180;
    const nodesGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(nodeCount * 3);
    const sizes = new Float32Array(nodeCount);
    const phases = new Float32Array(nodeCount);

    for (let i = 0; i < nodeCount; i++) {
      // Spherical shell distribution
      const radius = 1.8 + Math.random() * 0.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      sizes[i] = 1.5 + Math.random() * 2.5;
      phases[i] = Math.random();
    }

    nodesGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    nodesGeometry.setAttribute("uSize", new THREE.BufferAttribute(sizes, 1));
    nodesGeometry.setAttribute("uPhase", new THREE.BufferAttribute(phases, 1));

    const nodesMaterial = new THREE.ShaderMaterial({
      vertexShader: nodeVertexShader,
      fragmentShader: nodeFragmentShader,
      uniforms: {
        uNodeColor: { value: new THREE.Color(STATE_COLORS.idle.nodes.color) },
        uEmissiveColor: { value: new THREE.Color(STATE_COLORS.idle.nodes.emissive) },
        uTime: { value: 0 },
        uPulse: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: false,
    });

    const nodes = new THREE.Points(nodesGeometry, nodesMaterial);
    nodesRef.current = nodes;
    scene.add(nodes);

    // ========================================================================
    // SUBTLE AMBIENT LIGHTING
    // ========================================================================
    const ambientLight = new THREE.AmbientLight(0x224466, 0.3);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.2);
    directionalLight.position.set(1, 2, 3);
    scene.add(directionalLight);

    // Start render loop
    animate();

    function animate() {
      if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;

      animationIdRef.current = requestAnimationFrame(animate);

      const deltaTime = prefersReducedMotion ? 0 : 1 / 60;
      timeRef.current += deltaTime;
      targetTimeRef.current = timeRef.current;

      // Smooth state transitions
      const colors = STATE_COLORS[status];

      // Core material uniforms
      if (coreRef.current?.material instanceof THREE.ShaderMaterial) {
        const mat = coreRef.current.material;
        mat.uniforms.uTime.value = timeRef.current;
        mat.uniforms.uCameraPosition.value.copy(camera.position);

        // Smooth color transitions
        const targetCoreColor = new THREE.Color(colors.core.color);
        const targetEmissiveColor = new THREE.Color(colors.core.emissive);
        mat.uniforms.uCoreColor.value.lerp(targetCoreColor, 0.05);
        mat.uniforms.uEmissiveColor.value.lerp(targetEmissiveColor, 0.05);
        mat.uniforms.uEmissiveIntensity.value = THREE.MathUtils.lerp(
          mat.uniforms.uEmissiveIntensity.value,
          colors.core.emissiveIntensity,
          0.05
        );
      }

      // Ring 1
      if (ring1Ref.current?.material instanceof THREE.ShaderMaterial) {
        const mat = ring1Ref.current.material;
        mat.uniforms.uTime.value = timeRef.current;
        const targetRingColor = new THREE.Color(colors.ring1.color);
        const targetEmissiveColor = new THREE.Color(colors.ring1.emissive);
        mat.uniforms.uRingColor.value.lerp(targetRingColor, 0.05);
        mat.uniforms.uEmissiveColor.value.lerp(targetEmissiveColor, 0.05);
      }

      // Ring 2
      if (ring2Ref.current?.material instanceof THREE.ShaderMaterial) {
        const mat = ring2Ref.current.material;
        mat.uniforms.uTime.value = timeRef.current;
        const targetRingColor = new THREE.Color(colors.ring2.color);
        const targetEmissiveColor = new THREE.Color(colors.ring2.emissive);
        mat.uniforms.uRingColor.value.lerp(targetRingColor, 0.05);
        mat.uniforms.uEmissiveColor.value.lerp(targetEmissiveColor, 0.05);
      }

      // Nodes
      if (nodesRef.current?.material instanceof THREE.ShaderMaterial) {
        const mat = nodesRef.current.material;
        mat.uniforms.uTime.value = timeRef.current;
        const targetNodeColor = new THREE.Color(colors.nodes.color);
        const targetEmissiveColor = new THREE.Color(colors.nodes.emissive);
        mat.uniforms.uNodeColor.value.lerp(targetNodeColor, 0.05);
        mat.uniforms.uEmissiveColor.value.lerp(targetEmissiveColor, 0.05);
      }

      // State-specific animations
      switch (status) {
        case "idle":
          pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 1, 0.02);
          sweepRef.current = THREE.MathUtils.lerp(sweepRef.current, 0, 0.02);
          if (ring1Ref.current) ring1Ref.current.rotation.y += 0.0003;
          if (ring2Ref.current) ring2Ref.current.rotation.y -= 0.0002;
          if (coreRef.current) {
            coreRef.current.rotation.x += 0.00015;
            coreRef.current.rotation.y += 0.0001;
          }
          if (nodesRef.current) nodesRef.current.rotation.y += 0.00005;
          break;

        case "analyzing":
          pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 1.8, 0.05);
          sweepRef.current = THREE.MathUtils.lerp(sweepRef.current, 1, 0.05);
          if (ring1Ref.current) ring1Ref.current.rotation.y += 0.008;
          if (ring2Ref.current) ring2Ref.current.rotation.y -= 0.006;
          if (coreRef.current) {
            coreRef.current.rotation.x += 0.001;
            coreRef.current.rotation.y += 0.0008;
          }
          if (nodesRef.current) nodesRef.current.rotation.y += 0.0005;
          break;

        case "SCAM_HOOK":
          pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 2.5, 0.08);
          sweepRef.current = THREE.MathUtils.lerp(sweepRef.current, 1, 0.05);
          // Tighter defensive ring lock
          if (ring1Ref.current) {
            ring1Ref.current.rotation.y += 0.002;
            ring1Ref.current.rotation.x = THREE.MathUtils.lerp(ring1Ref.current.rotation.x, 0, 0.02);
          }
          if (ring2Ref.current) {
            ring2Ref.current.rotation.y -= 0.0015;
            ring2Ref.current.rotation.x = THREE.MathUtils.lerp(ring2Ref.current.rotation.x, 0, 0.02);
          }
          // Subtle urgency vibration on core
          if (coreRef.current) {
            coreRef.current.rotation.x += 0.0005;
            coreRef.current.rotation.y += 0.0003;
            coreRef.current.position.x = Math.sin(timeRef.current * 15) * 0.008;
            coreRef.current.position.y = Math.cos(timeRef.current * 13) * 0.006;
          }
          if (nodesRef.current) nodesRef.current.rotation.y += 0.001;
          break;

        case "SUSPICIOUS":
          pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 1.4, 0.03);
          sweepRef.current = THREE.MathUtils.lerp(sweepRef.current, 0.5, 0.03);
          if (ring1Ref.current) ring1Ref.current.rotation.y += 0.0015;
          if (ring2Ref.current) ring2Ref.current.rotation.y -= 0.001;
          if (coreRef.current) {
            coreRef.current.rotation.x += 0.0003;
            coreRef.current.rotation.y += 0.0002;
          }
          if (nodesRef.current) nodesRef.current.rotation.y += 0.0001;
          break;

        case "SAFE":
          pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 1, 0.02);
          sweepRef.current = THREE.MathUtils.lerp(sweepRef.current, 0, 0.02);
          if (ring1Ref.current) ring1Ref.current.rotation.y += 0.0005;
          if (ring2Ref.current) ring2Ref.current.rotation.y -= 0.0003;
          if (coreRef.current) {
            coreRef.current.rotation.x += 0.0001;
            coreRef.current.rotation.y += 0.00005;
            coreRef.current.position.lerp(new THREE.Vector3(0, 0, 0), 0.1);
          }
          if (nodesRef.current) nodesRef.current.rotation.y += 0.00002;
          break;
      }

      // Update pulse and sweep uniforms
      if (coreRef.current?.material instanceof THREE.ShaderMaterial) {
        coreRef.current.material.uniforms.uPulse.value = pulseRef.current;
      }
      if (nodesRef.current?.material instanceof THREE.ShaderMaterial) {
        nodesRef.current.material.uniforms.uPulse.value = pulseRef.current;
      }
      if (ring1Ref.current?.material instanceof THREE.ShaderMaterial) {
        ring1Ref.current.material.uniforms.uSweep.value = sweepRef.current;
      }
      if (ring2Ref.current?.material instanceof THREE.ShaderMaterial) {
        ring2Ref.current.material.uniforms.uSweep.value = sweepRef.current;
      }

      // Camera parallax - smooth follow
      cameraOffsetRef.current.x = THREE.MathUtils.lerp(
        cameraOffsetRef.current.x,
        targetCameraOffsetRef.current.x,
        0.08
      );
      cameraOffsetRef.current.y = THREE.MathUtils.lerp(
        cameraOffsetRef.current.y,
        targetCameraOffsetRef.current.y,
        0.08
      );

      camera.position.x = cameraOffsetRef.current.x;
      camera.position.y = cameraOffsetRef.current.y;
      camera.lookAt(0, 0, 0);

      rendererRef.current.render(scene, camera);
    }
  }, [status, webglAvailable, prefersReducedMotion]);

  // Handle mouse/touch parallax - supports both native DOM and React events
  const handlePointerMove = useCallback((e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement> | MouseEvent | TouchEvent) => {
    if (!mountRef.current || prefersReducedMotion) return;

    const rect = mountRef.current.getBoundingClientRect();
    let clientX: number, clientY: number;

    // Handle both React synthetic events and native DOM events
    const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;

    if ("touches" in nativeEvent && nativeEvent.touches.length > 0) {
      clientX = nativeEvent.touches[0].clientX;
      clientY = nativeEvent.touches[0].clientY;
    } else if ("clientX" in nativeEvent) {
      clientX = nativeEvent.clientX;
      clientY = nativeEvent.clientY;
    } else {
      return;
    }

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Normalized -1 to 1
    const normX = (clientX - centerX) / (rect.width / 2);
    const normY = (clientY - centerY) / (rect.height / 2);

    // Subtle parallax offset
    targetCameraOffsetRef.current.x = normX * 0.15;
    targetCameraOffsetRef.current.y = -normY * 0.1;
  }, [prefersReducedMotion]);

  // Resize handler with ResizeObserver
  useEffect(() => {
    if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;

    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;

      const { width, height } = mountRef.current.getBoundingClientRect();
      if (width === 0 || height === 0) return;

      cameraRef.current.aspect = width / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(width, height, false);
    };

    resizeObserverRef.current = new ResizeObserver(handleResize);
    resizeObserverRef.current.observe(mountRef.current);

    // Initial resize
    handleResize();

    // Also listen to window resize as fallback
    window.addEventListener("resize", handleResize);

    return () => {
      resizeObserverRef.current?.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Pointer events for parallax
  useEffect(() => {
    if (!mountRef.current || prefersReducedMotion) return;

    mountRef.current.addEventListener("mousemove", handlePointerMove);
    mountRef.current.addEventListener("touchmove", handlePointerMove, { passive: true });

    // Reset on leave
    const handleLeave = () => {
      targetCameraOffsetRef.current = { x: 0, y: 0 };
    };
    mountRef.current.addEventListener("mouseleave", handleLeave);

    return () => {
      mountRef.current?.removeEventListener("mousemove", handlePointerMove);
      mountRef.current?.removeEventListener("touchmove", handlePointerMove);
      mountRef.current?.removeEventListener("mouseleave", handleLeave);
    };
  }, [handlePointerMove, prefersReducedMotion]);

  // Initialize and cleanup
  useEffect(() => {
    initScene();

    return () => {
      // Cancel animation frame
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }

      // Dispose Three.js resources
      if (coreRef.current) {
        coreRef.current.geometry.dispose();
        if (coreRef.current.material instanceof THREE.Material) {
          coreRef.current.material.dispose();
        }
      }
      if (ring1Ref.current) {
        ring1Ref.current.geometry.dispose();
        if (ring1Ref.current.material instanceof THREE.Material) {
          ring1Ref.current.material.dispose();
        }
      }
      if (ring2Ref.current) {
        ring2Ref.current.geometry.dispose();
        if (ring2Ref.current.material instanceof THREE.Material) {
          ring2Ref.current.material.dispose();
        }
      }
      if (nodesRef.current) {
        nodesRef.current.geometry.dispose();
        if (nodesRef.current.material instanceof THREE.Material) {
          nodesRef.current.material.dispose();
        }
      }

      // Dispose renderer
      if (rendererRef.current) {
        rendererRef.current.dispose();
        rendererRef.current.forceContextLoss();
        const canvas = rendererRef.current.domElement;
        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas);
        }
      }

      // Clear refs
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      coreRef.current = null;
      ring1Ref.current = null;
      ring2Ref.current = null;
      nodesRef.current = null;
      animationIdRef.current = null;
    };
  }, [initScene]);

  // CSS Gradient Fallback (when WebGL unavailable)
  if (!webglAvailable) {
    const colors = STATE_COLORS[status];
    const color1 = "#" + colors.bg.color1.toString(16).padStart(6, "0");
    const color2 = "#" + colors.bg.color2.toString(16).padStart(6, "0");

    return (
      <div
        ref={mountRef}
        className={`fixed inset-0 -z-10 ${className}`}
        style={{
          background: `radial-gradient(ellipse at center, ${color2} 0%, ${color1} 70%)`,
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className={`fixed inset-0 -z-10 ${className}`}
      style={{ touchAction: "none" }}
      aria-hidden="true"
      onMouseMove={handlePointerMove}
      onTouchMove={handlePointerMove}
      onMouseLeave={() => { targetCameraOffsetRef.current = { x: 0, y: 0 }; }}
    />
  );
}