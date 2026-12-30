import {
  AmbientLight, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GcodeModel, STRIDE } from '../../core/utils/gcode-model';

/** Draws a GcodeModel. Renders only when something changes, so an open page costs no battery. */
export class ModelScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(35, 1, 1, 5000);
  private readonly controls: OrbitControls;
  private readonly material = new MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  private readonly ghostMaterial = new MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.14 });
  private readonly bead: BufferGeometry;
  private readonly part: InstancedMesh;
  private readonly ghost: InstancedMesh;
  private readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
  private readonly nozzle: Mesh<ConeGeometry, MeshStandardMaterial>;
  private readonly radius: number;
  private frame = 0;

  /** Throws when the browser has no WebGL. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly model: GcodeModel) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    const { x, y, z } = model.size;
    this.radius = Math.max(5, Math.hypot(x, y, z) / 2);

    // Eight sides with smooth normals look round and stay cheap. The axis lies along X.
    this.bead = new CylinderGeometry(0.5, 0.5, 1, 8, 1).rotateZ(Math.PI / 2);
    this.part = this.beads(this.material);
    this.part.castShadow = this.part.receiveShadow = true;
    this.ghost = this.beads(this.ghostMaterial);
    this.ghost.instanceMatrix = this.part.instanceMatrix;
    this.ghost.visible = false;
    this.fill();

    this.floor = new Mesh(new PlaneGeometry(this.radius * 12, this.radius * 12), new ShadowMaterial({ opacity: 0.22 }));
    this.floor.receiveShadow = true; // one-sided, so it does not hide the part when seen from below
    // The tip points down and lies in the origin of the cone
    const height = Math.min(16, this.radius * 0.3);
    this.nozzle = new Mesh(new ConeGeometry(height * 0.4, height, 24).rotateX(-Math.PI / 2).translate(0, 0, height / 2), new MeshStandardMaterial({ color: 0xe0861a, roughness: 0.35 }));
    this.nozzle.visible = false;
    this.scene.add(this.part, this.ghost, this.nozzle, this.floor, new AmbientLight(0xffffff, 1.1), this.sun(), this.fillLight());

    this.camera.up.set(0, 0, 1); // Z is up, as on the printer
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = this.radius * 0.6;
    this.controls.maxDistance = this.radius * 12;
    this.controls.addEventListener('change', this.invalidate);
    this.resetView();
  }

  setColor(css: string) {
    this.material.color = new Color(css);
    this.ghostMaterial.color = new Color(css);
    this.invalidate();
  }

  /** Shows the first segments. Following a print, the nozzle is there too and the rest stays visible as a shadow of what is to come. */
  show(segments: number, following: boolean) {
    this.part.count = segments;
    this.ghost.visible = following && segments < this.model.count;
    this.nozzle.visible = following && segments > 0;
    if (segments > 0) {
      const { segments: s, center } = this.model;
      const k = (segments - 1) * STRIDE;
      this.nozzle.position.set(s[k + 2] - center.x, s[k + 3] - center.y, s[k + 4]);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }

  resetView() {
    const height = this.model.size.z / 2;
    const distance = (this.radius * 0.9) / Math.sin((this.camera.fov / 2) * (Math.PI / 180)) / Math.min(1, this.camera.aspect);
    this.controls.target.set(0, 0, height);
    this.camera.position.set(-0.45 * distance, -0.8 * distance, height + 0.42 * distance);
    this.controls.update();
    this.invalidate();
  }

  /** For the arrow keys. Angles in radians. */
  rotate(around: number, up: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const flat = Math.hypot(offset.x, offset.y);
    const length = offset.length();
    const azimuth = Math.atan2(offset.y, offset.x) + around;
    const elevation = Math.min(1.5, Math.max(-1.5, Math.atan2(offset.z, flat) + up));
    offset.set(Math.cos(azimuth) * Math.cos(elevation), Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation)).multiplyScalar(length);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.invalidate();
  }

  resize(width: number, height: number) {
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.invalidate();
  }

  /** Picture of the part as a data URL. Drawn and read in one go, because the browser clears the canvas afterwards. */
  snapshot(): string {
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/webp', 0.85);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.controls.dispose();
    this.part.dispose();
    this.ghost.dispose();
    this.bead.dispose();
    this.nozzle.geometry.dispose();
    this.nozzle.material.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.material.dispose();
    this.ghostMaterial.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // browsers allow only a few contexts at a time
  }

  private readonly invalidate = () => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.controls.update(); // fires "change" while the movement glides out, which asks for the next frame
      this.renderer.render(this.scene, this.camera);
    });
  };

  private beads(material: MeshStandardMaterial): InstancedMesh {
    const mesh = new InstancedMesh(this.bead, material, this.model.count);
    mesh.frustumCulled = false;
    return mesh;
  }

  private fill() {
    const { segments: s, count, center } = this.model;
    const m = new Matrix4();
    for (let i = 0, k = 0; i < count; i++, k += STRIDE) {
      const [dx, dy] = [s[k + 2] - s[k], s[k + 3] - s[k + 1]];
      const length = Math.hypot(dx, dy);
      const [cos, sin] = [dx / length, dy / length];
      const [width, height] = [s[k + 5], s[k + 6]];
      const long = length + width * 0.5; // overlaps at corners, where beads would leave a notch
      m.set(
        cos * long, -sin * width, 0, (s[k] + s[k + 2]) / 2 - center.x,
        sin * long, cos * width, 0, (s[k + 1] + s[k + 3]) / 2 - center.y,
        0, 0, height * 1.15, s[k + 4] - height / 2, // slightly taller, so layers touch
        0, 0, 0, 1
      );
      this.part.setMatrixAt(i, m);
    }
  }

  private sun(): DirectionalLight {
    const r = this.radius;
    const light = new DirectionalLight(0xffffff, 2.2);
    light.position.set(-r * 1.2, -r * 1.4, r * 3);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 4;
    light.shadow.bias = -0.0005;
    light.shadow.normalBias = 0.3;
    Object.assign(light.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: r * 0.5, far: r * 7 });
    return light;
  }

  private fillLight(): DirectionalLight {
    const light = new DirectionalLight(0xffffff, 0.7);
    light.position.set(this.radius * 2, this.radius, this.radius);
    return light;
  }
}
