// The lights of a goal: a soft glow in the air around each piece, and lamps in the trees of entries that have no place.
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AdditiveBlending, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, type Group, type Material } from "three";
import { air } from "./air";
import { Pieces } from "./Buildings";
import { shining } from "./built";
import { aloft, type Lit } from "./lit";
import { pieceShapes } from "./places";

const softly = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uLit: shining, uThick: air.uThick, uEach: { value: 1 } },
  // Always turned to you, and never smaller than a few dots of the screen. Close up it fades, so that the piece itself is seen
  vertexShader: `varying vec2 vAt; varying float vFar; uniform float uLit;
    void main(){ vec4 c = viewMatrix * modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float far = -c.z, r = max(length(instanceMatrix[0].xyz), far * .0075);
      vAt = position.xy; vFar = far; c.z += min(.8, far * .1); c.xy += position.xy * r * (.6 + .4 * uLit); gl_Position = projectionMatrix * c; }`,
  fragmentShader: `varying vec2 vAt; varying float vFar; uniform float uLit, uThick, uEach;
    void main(){ float r = length(vAt), k = max(0., 1. - r); k = k * k * (.35 + 1.6 * exp(-r * r * 26.));
      gl_FragColor = vec4(vec3(1.5, .78, .3) * k * uLit * uEach * smoothstep(9., 45., vFar) * exp(-uThick * vFar * .02), 1.); }`,
});

export function Shining({ lit, lamp, still }: { lit: Lit; lamp: Material; still: boolean }) {
  const shapes = useMemo(() => pieceShapes(), []);
  const mesh = useMemo(() => {
    const light = softly(), m = new InstancedMesh(new PlaneGeometry(2, 2), light, Math.max(1, lit.glows.length)), at = new Matrix4();
    lit.glows.forEach((g, i) => m.setMatrixAt(i, at.makeScale(g.size, g.size, g.size).setPosition(...g.p)));
    m.count = lit.glows.length; m.frustumCulled = false; m.renderOrder = 5;
    // Many lights close together add up, so each of them is a little weaker
    light.uniforms.uEach.value = 0.9 / (1 + lit.glows.length / 90);
    return m;
  }, [lit]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); mesh.dispose(); }, [mesh]);
  const up = useRef(0);
  useLayoutEffect(() => { up.current = still ? 1 : 0; shining.value = up.current; air.uHall.value = lit.hall ? up.current : 0; return () => { shining.value = 1; air.uHall.value = 0; }; }, [lit, still]);
  useFrame((_, dt) => {
    if (up.current === 1) return;
    up.current = Math.min(1, up.current + Math.min(dt, 0.1) / 1.8);
    shining.value = up.current * up.current * (3 - 2 * up.current); air.uHall.value = lit.hall ? shining.value : 0;
  });
  const lamps = useMemo(() => lit.lamps.map((part) => ({ part, tint: 1 })), [lit]);
  // No light where a piece has flown away
  const glows = useRef<Group>(null);
  useFrame(() => { if (glows.current) glows.current.visible = !aloft.value; });
  return <><group ref={glows}><primitive object={mesh} /></group>{lamps.length ? <Pieces parts={lamps} geometry={shapes.lamp} material={lamp} shadow={false} /> : null}</>;
}
