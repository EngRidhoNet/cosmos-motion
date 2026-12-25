import React, { useLayoutEffect, useRef, useState } from "react";
import {
  cancelRender,
  continueRender,
  delayRender,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GLSL_COMMON } from "./glsl";
import { rand } from "./motion";

export type UniformValue = number | readonly number[];

/** Draws one 2D layer. Coordinates are already in composition pixels. */
export type Painter = (
  ctx: CanvasRenderingContext2D,
  view: { t: number; w: number; h: number },
) => void;

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const NOISE_SIZE = 32;
let noiseData: Float32Array | null = null;
const getNoise = () => {
  if (!noiseData) {
    noiseData = new Float32Array(NOISE_SIZE ** 3);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = rand(i, 7);
  }
  return noiseData;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`ShaderCanvas: cannot load ${src}`));
    img.src = src;
  });

const compile = (gl: WebGL2RenderingContext, type: number, src: string) => {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`ShaderCanvas: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
};

interface Engine {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  locations: Map<string, WebGLUniformLocation | null>;
  layers: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: WebGLTexture }[];
}

/**
 * A full-frame fragment shader, optionally composited with hand-painted
 * Canvas2D layers (`uPaint0`, `uPaint1`, premultiplied alpha).
 *
 * The shader body must define `vec3 shade(vec2 frag)`; tone mapping, film
 * grain and dithering are applied afterwards so every shot shares one grade.
 * Drawing is synchronous in a layout effect: the pixels on screen always
 * belong to the frame Remotion is about to capture.
 */
export const ShaderCanvas: React.FC<{
  shader: string;
  uniforms?: Record<string, UniformValue>;
  textures?: Record<string, string>;
  painters?: readonly Painter[];
  width?: number;
  height?: number;
  /** Exposure before tone mapping. */
  exposure?: number;
  grain?: number;
  transparent?: boolean;
  style?: React.CSSProperties;
}> = ({
  shader,
  uniforms = {},
  textures,
  painters = [],
  width,
  height,
  exposure = 1,
  grain = 1,
  transparent = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const config = useVideoConfig();
  const w = width ?? config.width;
  const h = height ?? config.height;
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const pendingRef = useRef<number | null>(null);
  const [ready, setReady] = useState(0);
  const textureKey = JSON.stringify(textures ?? {});
  const layerCount = painters.length;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Released by the draw effect below, i.e. only after real pixels exist.
    const handle = delayRender("ShaderCanvas: compiling");
    pendingRef.current = handle;
    let disposed = false;

    // The canvas is created here (not in JSX) so a re-mount always starts
    // from a fresh context after the previous one has been released.
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.style.cssText = "width:100%;height:100%;display:block";
    host.appendChild(canvas);
    const gl = canvas.getContext("webgl2", {
      alpha: transparent,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });

    const start = async () => {
      if (!gl) throw new Error("ShaderCanvas: WebGL2 is unavailable (render with --gl=angle)");
      const names = Object.entries(JSON.parse(textureKey) as Record<string, string>);
      const images = await Promise.all(names.map(([, src]) => loadImage(src)));
      if (disposed) return;

      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(
        program,
        compile(
          gl,
          gl.FRAGMENT_SHADER,
          `${GLSL_COMMON}\n${names.map(([n]) => `uniform sampler2D ${n};`).join("\n")}\n${shader}\n${
            transparent
              ? "void main(){ outColor = shadeAlpha(gl_FragCoord.xy); }"
              : "void main(){ outColor = vec4(finish(shade(gl_FragCoord.xy), gl_FragCoord.xy), 1.); }"
          }`,
        ),
      );
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`ShaderCanvas: ${gl.getProgramInfoLog(program)}`);
      }
      gl.useProgram(program);

      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      let unit = 0;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, 0, gl.RED, gl.FLOAT, getNoise());
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
        gl.texParameteri(gl.TEXTURE_3D, axis, gl.REPEAT);
      }
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(program, "uNoise"), unit++);

      const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      images.forEach((img, i) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        gl.uniform1i(gl.getUniformLocation(program, names[i][0]), unit++);
      });

      const layers: Engine["layers"] = [];
      for (let i = 0; i < layerCount; i++) {
        const layer = document.createElement("canvas");
        layer.width = w;
        layer.height = h;
        const tex = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        for (const [k, v] of [
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        ]) {
          gl.texParameteri(gl.TEXTURE_2D, k, v);
        }
        gl.uniform1i(gl.getUniformLocation(program, `uPaint${i}`), unit++);
        layers.push({ canvas: layer, ctx: layer.getContext("2d")!, tex });
      }

      engineRef.current = { gl, program, locations: new Map(), layers };
      setReady((r) => r + 1);
    };
    start().catch((err) => {
      if (!disposed) cancelRender(err);
    });

    return () => {
      disposed = true;
      engineRef.current = null;
      continueRender(handle);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [w, h, shader, textureKey, layerCount, transparent]);

  useLayoutEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const { gl, program, locations, layers } = engine;
    const t = frame / config.fps;

    layers.forEach((layer, i) => {
      layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
      layer.ctx.globalAlpha = 1;
      layer.ctx.globalCompositeOperation = "source-over";
      layer.ctx.filter = "none";
      layer.ctx.clearRect(0, 0, w, h);
      painters[i](layer.ctx, { t, w, h });
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.activeTexture(gl.TEXTURE1 + Object.keys(textures ?? {}).length + i);
      gl.bindTexture(gl.TEXTURE_2D, layer.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.canvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    });

    const set = (name: string, value: UniformValue) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      const loc = locations.get(name)!;
      if (loc === null) return;
      if (typeof value === "number") gl.uniform1f(loc, value);
      else if (value.length === 2) gl.uniform2fv(loc, value as number[]);
      else if (value.length === 3) gl.uniform3fv(loc, value as number[]);
      else gl.uniform4fv(loc, value as number[]);
    };
    gl.viewport(0, 0, w, h);
    set("uRes", [w, h]);
    set("uTime", t);
    set("uExposure", exposure);
    set("uGrain", grain);
    for (const [name, value] of Object.entries(uniforms)) set(name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    if (pendingRef.current !== null) {
      continueRender(pendingRef.current);
      pendingRef.current = null;
    }
  });

  // `ready` only exists to trigger the draw effect once the program is live.
  return (
    <div
      ref={hostRef}
      data-ready={ready}
      style={{ position: "absolute", left: 0, top: 0, width: w, height: h, ...style }}
    />
  );
};
