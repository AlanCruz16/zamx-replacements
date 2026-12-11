'use client';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { cappedPixelRatio, frameIsDue } from '@/lib/decorative-motion';

export type DottedSurfaceProps = Omit<React.ComponentProps<'div'>, 'ref'>;

/**
 * El lienzo del fondo de puntos del chat.
 *
 * Separado de `dotted-surface.tsx` por el peso, igual que el shader de las
 * pantallas de acceso y por la misma razón (ticket 15 de «usable-on-a-phone»):
 * `import * as THREE` es estático, así que mientras la regla y el lienzo
 * vivieron juntos, un teléfono se bajaba la biblioteca entera para que el
 * componente contestara que no se monta.
 *
 * Aquí no se decide nada. Quien decide es el envoltorio, y sólo pide este
 * módulo cuando la respuesta ya es que sí.
 */
export default function DottedSurfaceCanvas({ className, ...props }: DottedSurfaceProps) {
  const { resolvedTheme } = useTheme();

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const SEPARATION = 150;
    const AMOUNTX = 40;
    const AMOUNTY = 60;

    // Scene setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xffffff, 2000, 10000);

    const camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      1,
      10000
    );
    camera.position.set(0, 355, 1220);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
    });
    renderer.setPixelRatio(cappedPixelRatio(window.devicePixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(scene.fog.color, 0);

    if (containerRef.current) {
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(renderer.domElement);
    }

    // Create particles
    const positions: number[] = [];
    const colors: number[] = [];

    // Create geometry for all particles
    const geometry = new THREE.BufferGeometry();

    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        const x = ix * SEPARATION - (AMOUNTX * SEPARATION) / 2;
        const y = 0; // Will be animated
        const z = iy * SEPARATION - (AMOUNTY * SEPARATION) / 2;

        positions.push(x, y, z);
        if (resolvedTheme === 'dark') {
          colors.push(0.7, 0.7, 0.7);
        } else {
          colors.push(0.3, 0.3, 0.3);
        }
      }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    // Create material
    const material = new THREE.PointsMaterial({
      size: 8,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true,
    });

    // Create points object
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    camera.lookAt(scene.position);

    let animationFrameId: number;
    let lastPainted = -Infinity;

    // Animation function
    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      if (!frameIsDue(now, lastPainted)) return;
      lastPainted = now;

      const time = Date.now() * 0.001; // Convert to seconds

      const positionAttribute = geometry.attributes.position;
      const positions = positionAttribute.array as Float32Array;

      let i = 0;
      for (let ix = 0; ix < AMOUNTX; ix++) {
        for (let iy = 0; iy < AMOUNTY; iy++) {
          const index = i * 3;

          // Animate Y position with sine waves
          positions[index + 1] =
            Math.sin((ix + time * 0.3) * 0.3) * 75 + Math.sin((iy + time * 0.4) * 0.5) * 75;

          i++;
        }
      }

      positionAttribute.needsUpdate = true;

      renderer.render(scene, camera);
    };

    // Handle window resize
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);

    // Start animation
    animate(performance.now());

    // Cleanup function
    const currentContainer = containerRef.current;
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);

      if (currentContainer && renderer.domElement) {
        if (currentContainer.contains(renderer.domElement)) {
          currentContainer.removeChild(renderer.domElement);
        }
      }

      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
    // Sólo el tema: este módulo se pide cuando ya toca montar, así que si
    // tocaba o no dejó de ser una pregunta que este efecto pueda contestar
    // tarde.
  }, [resolvedTheme]);

  return (
    <div
      ref={containerRef}
      className={cn('pointer-events-none fixed inset-0 z-[-1]', className)}
      {...props}
    />
  );
}
