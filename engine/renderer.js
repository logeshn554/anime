import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BLOOM_LAYER, INK_COLOR_HEX } from './shaders.js';

/**
 * Studio Hybrid 2.5D Anime EffectComposer Pipeline
 * Strict Pass Chain:
 *   1. RenderPass (main scene)
 *   2. SobelCreasePass (Depth + Normal Sobel architecture/interior creases in #1b1d2e)
 *   3. Selective UnrealBloomPass (triggers ONLY on BLOOM_LAYER = 1: Alex's cyan veins/eyes,
 *      practical lamps, windows, lab containment chambers)
 *   4. ShallowBokehDOFPass (shallow Depth of Field auto-locked to subject focal distance)
 *   5. FilmicGradeVignettePass (anime filmic color grade + subtle vignette)
 */

export function detectSoftwareWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const SobelCreaseShader = {
  uniforms: {
    tDiffuse: { value: null },
    tNormal: { value: null },
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uCameraNear: { value: 0.1 },
    uCameraFar: { value: 120.0 },
    uInkColor: { value: new THREE.Color(INK_COLOR_HEX) },
    uEdgeStrength: { value: 0.62 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform sampler2D tNormal;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform vec3 uInkColor;
    uniform float uEdgeStrength;
    varying vec2 vUv;

    float linearizeDepth(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
    }

    void main() {
      vec4 baseColor = texture2D(tDiffuse, vUv);
      vec2 texel = 1.0 / uResolution;

      float dC = linearizeDepth(texture2D(tDepth, vUv).r);
      if (dC > uCameraFar * 0.85) {
        gl_FragColor = baseColor;
        return;
      }

      float dL = linearizeDepth(texture2D(tDepth, vUv + vec2(-texel.x, 0.0)).r);
      float dR = linearizeDepth(texture2D(tDepth, vUv + vec2(texel.x, 0.0)).r);
      float dT = linearizeDepth(texture2D(tDepth, vUv + vec2(0.0, texel.y)).r);
      float dB = linearizeDepth(texture2D(tDepth, vUv + vec2(0.0, -texel.y)).r);

      float depthDiff = (abs(dL - dR) + abs(dT - dB)) / max(dC * 0.14, 0.25);
      float depthEdge = smoothstep(0.32, 0.88, depthDiff);

      vec3 nL = texture2D(tNormal, vUv + vec2(-texel.x, 0.0)).rgb * 2.0 - 1.0;
      vec3 nR = texture2D(tNormal, vUv + vec2(texel.x, 0.0)).rgb * 2.0 - 1.0;
      vec3 nT = texture2D(tNormal, vUv + vec2(0.0, texel.y)).rgb * 2.0 - 1.0;
      vec3 nB = texture2D(tNormal, vUv + vec2(0.0, -texel.y)).rgb * 2.0 - 1.0;

      float normalDiff = length(nL - nR) + length(nT - nB);
      float normalEdge = smoothstep(0.55, 1.25, normalDiff);

      float distFade = 1.0 - smoothstep(14.0, 38.0, dC);
      float edge = clamp(max(depthEdge * 0.82, normalEdge * 0.68), 0.0, 1.0) * distFade * uEdgeStrength;

      vec3 inked = mix(baseColor.rgb, uInkColor, edge);
      gl_FragColor = vec4(inked, baseColor.a);
    }
  `,
};

const AdditiveBloomCompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    uBloomIntensity: { value: 1.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    uniform float uBloomIntensity;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec4 bloom = texture2D(tBloom, vUv);
      gl_FragColor = vec4(base.rgb + bloom.rgb * uBloomIntensity, base.a);
    }
  `,
};

const ShallowBokehDOFShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uCameraNear: { value: 0.1 },
    uCameraFar: { value: 140.0 },
    uFocus: { value: 1.6 },
    uFocusRange: { value: 0.75 },
    uMaxBlur: { value: 6.5 },
    uEnabled: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uFocus;
    uniform float uFocusRange;
    uniform float uMaxBlur;
    uniform float uEnabled;
    varying vec2 vUv;

    float linearizeDepth(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
    }

    void main() {
      vec4 center = texture2D(tDiffuse, vUv);
      if (uEnabled < 0.5) {
        gl_FragColor = center;
        return;
      }

      float d = linearizeDepth(texture2D(tDepth, vUv).r);
      float coc = clamp((abs(d - uFocus) - uFocusRange * 0.35) / max(uFocusRange * 2.2, 0.2), 0.0, 1.0);
      if (coc < 0.02) {
        gl_FragColor = center;
        return;
      }

      vec2 texel = 1.0 / uResolution;
      float rad = coc * uMaxBlur;

      // 12-tap Vogel-disk cinema bokeh kernel
      vec3 acc = center.rgb;
      float wSum = 1.0;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float angle = fi * 2.3999632;
        float r = sqrt((fi + 0.5) / 12.0) * rad;
        vec2 off = vec2(cos(angle), sin(angle)) * r * texel;
        vec2 sUv = clamp(vUv + off, vec2(0.001), vec2(0.999));
        float sd = linearizeDepth(texture2D(tDepth, sUv).r);
        // Prevent crisp foreground subject from bleeding into background blur
        float bgWeight = sd >= uFocus - 0.15 ? 1.0 : 0.25;
        vec3 sCol = texture2D(tDiffuse, sUv).rgb;
        acc += sCol * bgWeight;
        wSum += bgWeight;
      }

      gl_FragColor = vec4(acc / wSum, center.a);
    }
  `,
};

const FilmicGradeVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.06 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.08 },
    uVignetteDarkness: { value: 0.22 },
    uCoolShadowLift: { value: new THREE.Vector3(0.014, 0.020, 0.048) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignetteDarkness;
    uniform vec3 uCoolShadowLift;
    varying vec2 vUv;

    vec3 filmicCurve(vec3 x) {
      x = max(vec3(0.0), x);
      return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb * uExposure;

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += uCoolShadowLift * (1.0 - smoothstep(0.0, 0.35, luma));

      vec3 graded = mix(col, filmicCurve(col * 1.18), 0.32);
      graded = (graded - 0.5) * uContrast + 0.5;
      float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      graded = mix(vec3(gLuma), graded, uSaturation);

      vec2 centered = (vUv - 0.5) * 2.0;
      float vig = 1.0 - dot(centered, centered) * uVignetteDarkness * 0.45;
      graded *= clamp(vig, 0.65, 1.0);

      gl_FragColor = vec4(clamp(graded, 0.0, 1.0), tex.a);
    }
  `,
};

export class StudioRenderer {
  constructor(container, { width = 1280, height = 720, forceFullQuality = false } = {}) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.forceFullQuality = forceFullQuality;
    this.width = width;
    this.height = height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl || forceFullQuality,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: forceFullQuality,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(
      forceFullQuality ? 1 : this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl || forceFullQuality;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    if (container) {
      container.innerHTML = '';
      container.appendChild(canvas);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.normalOverrideMaterial = new THREE.MeshNormalMaterial();
    this.darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.bloomLayer = new THREE.Layers();
    this.bloomLayer.set(BLOOM_LAYER);
    this._savedMaterials = new Map();
    this._savedVisibility = new Map();

    this._createSobelTarget(width, height);

    this.scene = null;
    this.camera = null;
    this.composer = null;
    this.bloomComposer = null;
    this.sobelPass = null;
    this.bloomPass = null;
    this.bloomCompositePass = null;
    this.bokehPass = null;
    this.gradePass = null;
  }

  _createSobelTarget(w, h) {
    if (this.sobelTarget) this.sobelTarget.dispose();
    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = THREE.UnsignedIntType;
    this.sobelTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthTexture: depthTex,
      depthBuffer: true,
    });
  }

  attachScene(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    scene.environment = this.envTexture;

    const w = this.width;
    const h = this.height;

    const bloomTarget = new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w / 2)), Math.max(2, Math.floor(h / 2)));
    this.bloomComposer = new EffectComposer(this.renderer, bloomTarget);
    this.bloomComposer.renderToScreen = false;
    this.bloomRenderPass = new RenderPass(scene, camera);
    this.bloomComposer.addPass(this.bloomRenderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, Math.floor(w / 2)), Math.max(2, Math.floor(h / 2))),
      1.15,
      0.55,
      0.22
    );
    this.bloomComposer.addPass(this.bloomPass);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.sobelPass = new ShaderPass(SobelCreaseShader);
    this.sobelPass.uniforms.uResolution.value.set(w, h);
    this.composer.addPass(this.sobelPass);

    this.bloomCompositePass = new ShaderPass(AdditiveBloomCompositeShader);
    this.bloomCompositePass.uniforms.tBloom.value = this.bloomComposer.renderTarget2.texture;
    this.composer.addPass(this.bloomCompositePass);

    this.bokehPass = new ShaderPass(ShallowBokehDOFShader);
    this.bokehPass.uniforms.uResolution.value.set(w, h);
    this.composer.addPass(this.bokehPass);

    this.gradePass = new ShaderPass(FilmicGradeVignetteShader);
    this.composer.addPass(this.gradePass);
  }

  setSize(width, height) {
    this.width = Math.max(2, Math.floor(width));
    this.height = Math.max(2, Math.floor(height));
    this.renderer.setSize(this.width, this.height, false);
    this._createSobelTarget(this.width, this.height);

    if (this.composer) {
      this.composer.setSize(this.width, this.height);
      this.sobelPass.uniforms.uResolution.value.set(this.width, this.height);
      this.bokehPass.uniforms.uResolution.value.set(this.width, this.height);
    }
    if (this.bloomComposer) {
      const bw = Math.max(2, Math.floor(this.width / 2));
      const bh = Math.max(2, Math.floor(this.height / 2));
      this.bloomComposer.setSize(bw, bh);
      this.bloomPass.resolution.set(bw, bh);
    }
  }

  setDOF({ enabled = false, focus = 5.0, focusRange = 0.8, maxblur = 7.5 } = {}) {
    if (!this.bokehPass) return;
    this.bokehPass.uniforms.uEnabled.value = enabled ? 1.0 : 0.0;
    this.bokehPass.uniforms.uFocus.value = focus;
    this.bokehPass.uniforms.uFocusRange.value = focusRange;
    this.bokehPass.uniforms.uMaxBlur.value = maxblur;
  }

  setBloomIntensity(intensity = 1.05) {
    if (this.bloomCompositePass) {
      this.bloomCompositePass.uniforms.uBloomIntensity.value = intensity;
    }
  }

  setSobelStrength(strength = 0.62) {
    if (this.sobelPass) {
      this.sobelPass.uniforms.uEdgeStrength.value = strength;
    }
  }

  _prepareBloomPass() {
    this._savedMaterials.clear();
    this._savedVisibility.clear();
    this._savedBackground = this.scene.background;
    this.scene.background = new THREE.Color(0x000000);

    this.scene.traverse((obj) => {
      if (obj.userData.isReflector) {
        this._savedVisibility.set(obj.uuid, obj.visible);
        obj.visible = false;
        return;
      }
      if (obj.isMesh) {
        if (!this.bloomLayer.test(obj.layers)) {
          this._savedMaterials.set(obj.uuid, obj.material);
          obj.material = this.darkMaterial;
        } else if (obj.userData.bloomMaterial) {
          this._savedMaterials.set(obj.uuid, obj.material);
          obj.material = obj.userData.bloomMaterial;
        }
      }
    });
  }

  _restoreAfterBloomPass() {
    this.scene.background = this._savedBackground;
    this.scene.traverse((obj) => {
      if (this._savedVisibility.has(obj.uuid)) {
        obj.visible = this._savedVisibility.get(obj.uuid);
      }
      if (this._savedMaterials.has(obj.uuid)) {
        obj.material = this._savedMaterials.get(obj.uuid);
      }
    });
    this._savedMaterials.clear();
    this._savedVisibility.clear();
  }

  render() {
    if (!this.scene || !this.camera || !this.composer) return;

    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);

    // Pass A: Depth + Normal G-Buffer for Architecture/Interior Sobel Creases
    // Hide inverted-hull outlines & transparent VFX during normal/depth pass so lines stay ultra-clean
    const hiddenForSobel = [];
    this.scene.traverse((obj) => {
      if ((obj.userData.isOutline || obj.userData.isVfx || obj.userData.isReflector) && obj.visible) {
        obj.visible = false;
        hiddenForSobel.push(obj);
      }
    });
    const prevOverride = this.scene.overrideMaterial;
    const prevBg = this.scene.background;
    this.scene.overrideMaterial = this.normalOverrideMaterial;
    this.scene.background = new THREE.Color(0x000000);
    this.renderer.setRenderTarget(this.sobelTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.scene.overrideMaterial = prevOverride;
    this.scene.background = prevBg;
    for (const obj of hiddenForSobel) obj.visible = true;

    this.sobelPass.uniforms.tNormal.value = this.sobelTarget.texture;
    this.sobelPass.uniforms.tDepth.value = this.sobelTarget.depthTexture;
    this.sobelPass.uniforms.uCameraNear.value = this.camera.near;
    this.sobelPass.uniforms.uCameraFar.value = this.camera.far;

    this.bokehPass.uniforms.tDepth.value = this.sobelTarget.depthTexture;
    this.bokehPass.uniforms.uCameraNear.value = this.camera.near;
    this.bokehPass.uniforms.uCameraFar.value = this.camera.far;

    // Pass B: Selective Bloom (ONLY BLOOM_LAYER = 1 objects emit bloom)
    this._prepareBloomPass();
    this.bloomComposer.render();
    this._restoreAfterBloomPass();
    this.bloomCompositePass.uniforms.tBloom.value = this.bloomComposer.renderTarget2.texture;

    // Pass C: Main Composer Chain -> Screen
    this.composer.render();
  }

  afterDraw(cb) {
    const gl = this.renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      return window.setTimeout(cb, 40);
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let timerId = 0;
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 65);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return timerId;
  }

  dispose() {
    if (this.sobelTarget) this.sobelTarget.dispose();
    if (this.envTexture) this.envTexture.dispose();
    this.normalOverrideMaterial.dispose();
    this.darkMaterial.dispose();
    this.renderer.dispose();
  }
}
