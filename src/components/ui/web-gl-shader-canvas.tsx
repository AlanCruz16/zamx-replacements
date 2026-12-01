'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { cappedPixelRatio } from '@/lib/decorative-motion';

/**
 * El lienzo del fondo de las pantallas de acceso, y la única puerta por la que
 * `three` entra en esta app.
 *
 * Está separado de `web-gl-shader.tsx` por el peso y no por el diseño (ticket
 * 15 de «usable-on-a-phone»). `import * as THREE` es estático, así que la
 * biblioteca viaja en el trozo que carga quien renderice el módulo, y eso pasa
 * antes de que nadie haya podido mirar el ancho de la pantalla. Mientras la
 * regla y el lienzo vivieron en el mismo archivo, un teléfono se bajaba medio
 * megabyte de 3D para que la primera línea del componente dijera que no se
 * monta.
 *
 * Por eso aquí no se decide nada: quien decide es el envoltorio, y sólo pide
 * este módulo cuando la respuesta ya es que sí. Lo que queda es el lienzo tal
 * cual estaba.
 */
export default function WebGLShaderCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene | null;
    camera: THREE.OrthographicCamera | null;
    renderer: THREE.WebGLRenderer | null;
    mesh: THREE.Mesh | null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    uniforms: any;
    animationId: number | null;
  }>({
    scene: null,
    camera: null,
    renderer: null,
    mesh: null,
    uniforms: null,
    animationId: null,
  });

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const { current: refs } = sceneRef;

    const vertexShader = `
      attribute vec3 position;
      void main() {
        gl_Position = vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      precision highp float;
      uniform vec2 resolution;
      uniform float time;
      uniform float xScale;
      uniform float yScale;
      uniform float distortion;

      void main() {
        vec2 p = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
        
        float d = length(p) * distortion;
        
        float rx = p.x * (1.0 + d);
        float gx = p.x;
        float bx = p.x * (1.0 - d);

        float r = 0.05 / abs(p.y + sin((rx + time) * xScale) * yScale);
        float g = 0.05 / abs(p.y + sin((gx + time) * xScale) * yScale);
        float b = 0.05 / abs(p.y + sin((bx + time) * xScale) * yScale);
        
        gl_FragColor = vec4(r, g, b, 1.0);
      }
    `;

    const initScene = () => {
      refs.scene = new THREE.Scene();
      refs.renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
      refs.renderer.setPixelRatio(cappedPixelRatio(window.devicePixelRatio));
      refs.renderer.setClearColor(new THREE.Color(0x000000));

      refs.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, -1);

      refs.uniforms = {
        resolution: { value: [window.innerWidth, window.innerHeight] },
        time: { value: 0.0 },
        xScale: { value: 1.0 },
        yScale: { value: 0.5 },
        distortion: { value: 0.05 },
      };

      const position = [
        -1.0, -1.0, 0.0, 1.0, -1.0, 0.0, -1.0, 1.0, 0.0, 1.0, -1.0, 0.0, -1.0, 1.0, 0.0, 1.0, 1.0,
        0.0,
      ];

      const positions = new THREE.BufferAttribute(new Float32Array(position), 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', positions);

      const material = new THREE.RawShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: refs.uniforms,
        side: THREE.DoubleSide,
      });

      refs.mesh = new THREE.Mesh(geometry, material);
      refs.scene.add(refs.mesh);

      handleResize();
    };

    const animate = () => {
      if (refs.uniforms) refs.uniforms.time.value += 0.01;
      if (refs.renderer && refs.scene && refs.camera) {
        refs.renderer.render(refs.scene, refs.camera);
      }
      refs.animationId = requestAnimationFrame(animate);
    };

    const handleResize = () => {
      if (!refs.renderer || !refs.uniforms) return;
      const width = window.innerWidth;
      const height = window.innerHeight;
      refs.renderer.setSize(width, height, false);
      refs.uniforms.resolution.value = [width, height];
    };

    initScene();
    animate();
    window.addEventListener('resize', handleResize);

    return () => {
      if (refs.animationId) cancelAnimationFrame(refs.animationId);
      window.removeEventListener('resize', handleResize);
      if (refs.mesh) {
        refs.scene?.remove(refs.mesh);
        refs.mesh.geometry.dispose();
        if (refs.mesh.material instanceof THREE.Material) {
          refs.mesh.material.dispose();
        }
      }
      refs.renderer?.dispose();
    };
    // Sin dependencias: este módulo sólo se pide cuando ya toca montar, y el
    // lienzo existe desde el primer render. Lo que antes entraba aquí —si
    // tocaba o no— lo contesta el envoltorio, que para eso no lo monta.
  }, []);

  /*
    Esto es adorno, no fondo: el negro sobre el que se lee la pantalla de acceso
    lo pinta la pantalla misma y no este lienzo (ticket 11). Todo lo que va
    encima da por hecho que ahí abajo hay oscuro —el wordmark en blanco, la
    letra blanca de la tarjeta de Clerk—, y desde que esto no se monta en un
    teléfono, dejarle el fondo a él era servir un alta en blanco sobre blanco a
    todo el que entre desde uno.

    De ahí el `z-0`: por detrás de todo quedaría también por detrás de ese
    negro, que es quien lo taparía. Queda entre el fondo y el contenido.
  */
  return <canvas ref={canvasRef} className="fixed top-0 left-0 w-full h-full block z-0" />;
}
