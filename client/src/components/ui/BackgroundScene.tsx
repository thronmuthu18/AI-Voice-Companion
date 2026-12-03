import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function BackgroundScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.set(0, 0, 12);

    const targets = {
      clearColor: new THREE.Color(),
      nebulaColor1: new THREE.Color(),
      nebulaColor2: new THREE.Color(),
      midStarColor: new THREE.Color(),
      dustColor: new THREE.Color(),
    };

    const updateTargets = (dark: boolean) => {
      if (dark) {
        targets.clearColor.setHex(0x020612);
        targets.nebulaColor1.setHex(0x1e1b4b);
        targets.nebulaColor2.setHex(0x312e81);
        targets.midStarColor.setHex(0x93c5fd);
        targets.dustColor.setHex(0xa78bfa);
      } else {
        targets.clearColor.setHex(0xe2e8f0);
        targets.nebulaColor1.setHex(0xc7d2fe);
        targets.nebulaColor2.setHex(0xbae6fd);
        targets.midStarColor.setHex(0x3b82f6);
        targets.dustColor.setHex(0x6366f1);
      }
    };

    updateTargets(document.documentElement.classList.contains("dark"));

    const active = {
      clearColor: targets.clearColor.clone(),
      nebulaColor1: targets.nebulaColor1.clone(),
      nebulaColor2: targets.nebulaColor2.clone(),
      midStarColor: targets.midStarColor.clone(),
      dustColor: targets.dustColor.clone(),
    };

    // 1. Foreground Stars (restrained count for crisp depth drift)
    const foreCount = 120;
    const foreGeometry = new THREE.BufferGeometry();
    const forePositions = new Float32Array(foreCount * 3);
    const foreSpeeds = new Float32Array(foreCount);

    for (let i = 0; i < foreCount; i++) {
      forePositions[i * 3] = (Math.random() - 0.5) * 36;
      forePositions[i * 3 + 1] = (Math.random() - 0.5) * 22;
      forePositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      foreSpeeds[i] = 0.008 + Math.random() * 0.01;
    }
    foreGeometry.setAttribute("position", new THREE.BufferAttribute(forePositions, 3));
    const foreMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const foreStars = new THREE.Points(foreGeometry, foreMaterial);
    scene.add(foreStars);

    // 2. Middle Star Layer (GPU group rotation - zero per-frame buffer uploads)
    const midCount = 650;
    const midGeometry = new THREE.BufferGeometry();
    const midPositions = new Float32Array(midCount * 3);
    for (let i = 0; i < midCount; i++) {
      midPositions[i * 3] = (Math.random() - 0.5) * 48;
      midPositions[i * 3 + 1] = (Math.random() - 0.5) * 34;
      midPositions[i * 3 + 2] = -Math.random() * 14 - 3;
    }
    midGeometry.setAttribute("position", new THREE.BufferAttribute(midPositions, 3));
    const midMaterial = new THREE.PointsMaterial({
      color: active.midStarColor,
      size: 0.075,
      transparent: true,
      opacity: 0.72,
    });
    const midStars = new THREE.Points(midGeometry, midMaterial);
    scene.add(midStars);

    // 3. Distant Galaxy Starfield Layer (GPU group rotation)
    const distCount = 1800;
    const distGeometry = new THREE.BufferGeometry();
    const distPositions = new Float32Array(distCount * 3);
    for (let i = 0; i < distCount; i++) {
      distPositions[i * 3] = (Math.random() - 0.5) * 65;
      distPositions[i * 3 + 1] = (Math.random() - 0.5) * 45;
      distPositions[i * 3 + 2] = -Math.random() * 22 - 14;
    }
    distGeometry.setAttribute("position", new THREE.BufferAttribute(distPositions, 3));
    const distMaterial = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.038,
      transparent: true,
      opacity: 0.58,
    });
    const distStars = new THREE.Points(distGeometry, distMaterial);
    scene.add(distStars);

    // 4. Cosmic Dust Halo (GPU group rotation)
    const dustCount = 160;
    const dustGeometry = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 40;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 26;
      dustPositions[i * 3 + 2] = -Math.random() * 14 - 2;
    }
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: active.dustColor,
      size: 0.11,
      transparent: true,
      opacity: 0.42,
    });
    const dustParticles = new THREE.Points(dustGeometry, dustMaterial);
    scene.add(dustParticles);

    // 5. Volumetric Nebula Clouds
    const nebulaGroup = new THREE.Group();
    scene.add(nebulaGroup);
    const nebulaCount = 4;
    const nebulae: THREE.Mesh[] = [];
    const nebulaGeom = new THREE.SphereGeometry(6, 14, 14);
    const nebulaMaterials = Array.from({ length: nebulaCount }).map((_, i) => {
      return new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? active.nebulaColor1 : active.nebulaColor2,
        transparent: true,
        opacity: i % 2 === 0 ? 0.12 : 0.08,
        depthWrite: false,
      });
    });

    for (let i = 0; i < nebulaCount; i++) {
      const mesh = new THREE.Mesh(nebulaGeom, nebulaMaterials[i]);
      mesh.position.set(
        (Math.random() - 0.5) * 28,
        (Math.random() - 0.5) * 14,
        -Math.random() * 14 - 14
      );
      mesh.scale.set(2.6 + i * 0.4, 1.6 + i * 0.3, 2.0 + i * 0.3);
      mesh.rotation.z = Math.random() * Math.PI;
      nebulaGroup.add(mesh);
      nebulae.push(mesh);
    }

    let mouseX = 0;
    let mouseY = 0;
    const handleMouseMove = (event: MouseEvent) => {
      mouseX = event.clientX / window.innerWidth - 0.5;
      mouseY = event.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    window.addEventListener("resize", handleResize);

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let shouldAnimate = !reducedMotionQuery.matches;
    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      shouldAnimate = !e.matches;
    };
    reducedMotionQuery.addEventListener("change", handleReducedMotionChange);

    let animationFrameId = 0;
    const clock = new THREE.Clock();

    const render = () => {
      if (!document.hidden) {
        animationFrameId = requestAnimationFrame(render);
      }

      const delta = Math.min(clock.getDelta(), 0.05);
      const time = clock.elapsedTime;
      const isDark = document.documentElement.classList.contains("dark");
      updateTargets(isDark);

      const lerpFactor = 0.06;
      active.clearColor.lerp(targets.clearColor, lerpFactor);
      active.nebulaColor1.lerp(targets.nebulaColor1, lerpFactor);
      active.nebulaColor2.lerp(targets.nebulaColor2, lerpFactor);
      active.midStarColor.lerp(targets.midStarColor, lerpFactor);
      active.dustColor.lerp(targets.dustColor, lerpFactor);

      renderer.setClearColor(active.clearColor, 1);
      midMaterial.color.copy(active.midStarColor);
      dustMaterial.color.copy(active.dustColor);
      foreMaterial.opacity = isDark ? 0.88 : 0.45;
      distMaterial.opacity = isDark ? 0.6 : 0.35;

      if (shouldAnimate) {
        const foreArr = foreGeometry.attributes.position.array as Float32Array;
        for (let i = 0; i < foreCount; i++) {
          foreArr[i * 3 + 2] += foreSpeeds[i] * (delta * 60);
          if (foreArr[i * 3 + 2] > 7) {
            foreArr[i * 3 + 2] = -6;
          }
        }
        foreGeometry.attributes.position.needsUpdate = true;

        midStars.rotation.y += 0.004 * delta;
        midStars.rotation.x += 0.002 * delta;
        distStars.rotation.y -= 0.0025 * delta;
        dustParticles.rotation.z += 0.006 * delta;

        nebulae.forEach((neb, index) => {
          neb.rotation.z += 0.015 * delta * (index + 1);
          const mat = neb.material as THREE.MeshBasicMaterial;
          mat.color.copy(index % 2 === 0 ? active.nebulaColor1 : active.nebulaColor2);
        });

        scene.rotation.y = Math.sin(time * 0.07) * 0.018;
        scene.rotation.x = Math.cos(time * 0.05) * 0.012;
      }

      camera.position.x += (mouseX * 1.8 - camera.position.x) * 0.035;
      camera.position.y += (-mouseY * 1.8 - camera.position.y) * 0.035;
      camera.lookAt(scene.position);

      renderer.render(scene, camera);
    };

    render();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(animationFrameId);
      } else {
        clock.getDelta();
        render();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);
      reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      cancelAnimationFrame(animationFrameId);

      foreGeometry.dispose();
      foreMaterial.dispose();
      midGeometry.dispose();
      midMaterial.dispose();
      distGeometry.dispose();
      distMaterial.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
      nebulaGeom.dispose();
      nebulaMaterials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ backfaceVisibility: "hidden" }}
      />
      {/* Soft cosmic ambient lighting overlay (GPU-composited, static gradients) */}
      <div
        className="absolute inset-0 opacity-90 dark:opacity-100 transition-opacity duration-500"
        style={{
          background:
            "radial-gradient(62% 48% at 18% 12%, rgba(59, 130, 246, 0.14) 0%, transparent 70%), " +
            "radial-gradient(54% 46% at 84% 22%, rgba(124, 58, 237, 0.14) 0%, transparent 70%), " +
            "radial-gradient(58% 44% at 50% 94%, rgba(30, 64, 175, 0.16) 0%, transparent 72%)",
        }}
      />
    </div>
  );
}
