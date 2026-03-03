import * as THREE from "three"
import vertexShader from "./shaders/vertex.glsl"
import fragmentShader from "./shaders/fragment.glsl"
import { Size } from "./types/types"
import normalizeWheel from "normalize-wheel"
import { get30NewReleaseCovers, TrackData } from "./spotify"

interface Props {
  scene: THREE.Scene
  sizes: Size
}

interface ImageInfo {
  width: number
  height: number
  aspectRatio: number
  track: TrackData
  uvs: {
    xStart: number
    xEnd: number
    yStart: number
    yEnd: number
  }
}

export default class Planes {
  scene: THREE.Scene
  geometry: THREE.PlaneGeometry
  material: THREE.ShaderMaterial
  mesh: THREE.InstancedMesh
  meshCount: number = 400
  sizes: Size
  drag: {
    xCurrent: number
    xTarget: number
    yCurrent: number
    yTarget: number
    isDown: boolean
    startX: number
    startY: number
    lastX: number
    lastY: number
  } = {
      xCurrent: 0,
      xTarget: 0,
      yCurrent: 0,
      yTarget: 0,
      isDown: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
    }
  shaderParameters = {
    maxX: 0,
    maxY: 0,
  }
  scrollY: {
    target: number
    current: number
    direction: number
  } = {
      target: 0,
      current: 0,
      direction: 0,
    }
  dragSensitivity: number = 1
  dragDamping: number = 0.1
  dragElement?: HTMLElement
  imageInfos: ImageInfo[] = []
  atlasTexture: THREE.Texture | null = null
  blurryAtlasTexture: THREE.Texture | null = null

  constructor({ scene, sizes }: Props) {
    this.scene = scene
    this.sizes = sizes

    this.shaderParameters = {
      maxX: this.sizes.width * 2,
      maxY: this.sizes.height * 2,
    }

    this.createGeometry()
    this.createMaterial()
    this.createInstancedMesh()
    this.fetchCovers()

    window.addEventListener("wheel", this.onWheel.bind(this))
  }

  createGeometry() {
    // On mobile use slightly smaller cards to fit more on screen
    const isMobile = window.innerWidth < 768
    // Square geometry (1:1) to match Spotify square album art
    this.geometry = new THREE.PlaneGeometry(1, 1, 1, 1)
    this.geometry.scale(isMobile ? 2.5 : 3.5, isMobile ? 2.5 : 3.5, isMobile ? 2.5 : 3.5)
  }

  async fetchCovers() {
    let trackData: TrackData[] = await get30NewReleaseCovers();

    if (!trackData || trackData.length === 0) {
      console.warn("No top tracks found, falling back to static covers.");
      const urls = new Array(30).fill(0).map((_, i) => `/covers/image_${i}.jpg`);
      trackData = urls.map(url => ({
        coverUrl: url,
        externalUrl: "",
        previewUrl: null,
        trackName: `Track`,
        artistName: "Unknown Artist",
        uri: "",
      }));
    } else {
      trackData = trackData.slice(0, 30);
    }

    await this.loadTextureAtlas(trackData);
    this.createBlurryAtlas();
    this.fillMeshData();
  }

  async loadTextureAtlas(trackData: TrackData[]) {
    const urls = trackData.map(t => t.coverUrl);
    const imagePromises = urls.map(async (path, index) => {
      try {
        const res = await fetch(path, { mode: "cors" })
        if (!res.ok) throw new Error(`Failed to fetch image: ${path}`)
        const blob = await res.blob()
        const bitmap = await createImageBitmap(blob)
        return { bitmap: bitmap as CanvasImageSource, track: trackData[index] }
      } catch (err) {
        return await new Promise<any>((resolve, reject) => {
          const img = new Image()
          img.crossOrigin = "anonymous"
          img.onload = () => resolve({ bitmap: img, track: trackData[index] })
          img.onerror = (e) => reject(e)
          img.src = path
        })
      }
    })

    const loadedData = await Promise.all(imagePromises)
    const images = loadedData.map(d => d.bitmap);

    const atlasWidth = Math.max(...images.map((img: any) => img.width as number))
    let totalHeight = 0
    images.forEach((img: any) => { totalHeight += img.height as number })

    const canvas = document.createElement("canvas")
    canvas.width = atlasWidth
    canvas.height = totalHeight
    const ctx = canvas.getContext("2d")!

    let currentY = 0
    this.imageInfos = loadedData.map((data: any) => {
      const img = data.bitmap;
      const aspectRatio = (img.width as number) / (img.height as number)
      ctx.drawImage(img as any, 0, currentY)
      const info: ImageInfo = {
        width: img.width,
        height: img.height,
        aspectRatio,
        track: data.track,
        uvs: {
          xStart: 0,
          xEnd: (img.width as number) / atlasWidth,
          yStart: 1 - currentY / totalHeight,
          yEnd: 1 - (currentY + (img.height as number)) / totalHeight,
        },
      }
      currentY += img.height as number
      return info
    })

    this.atlasTexture = new THREE.Texture(canvas)
    this.atlasTexture.wrapS = THREE.ClampToEdgeWrapping
    this.atlasTexture.wrapT = THREE.ClampToEdgeWrapping
    this.atlasTexture.minFilter = THREE.LinearFilter
    this.atlasTexture.magFilter = THREE.LinearFilter
    this.atlasTexture.needsUpdate = true
    this.material.uniforms.uAtlas.value = this.atlasTexture
  }

  createBlurryAtlas() {
    if (!this.atlasTexture) return
    const blurryCanvas = document.createElement("canvas")
    blurryCanvas.width = this.atlasTexture.image.width
    blurryCanvas.height = this.atlasTexture.image.height
    const ctx = blurryCanvas.getContext("2d")!
    ctx.filter = "blur(100px)"
    ctx.drawImage(this.atlasTexture.image, 0, 0)
    this.blurryAtlasTexture = new THREE.Texture(blurryCanvas)
    this.blurryAtlasTexture.wrapS = THREE.ClampToEdgeWrapping
    this.blurryAtlasTexture.wrapT = THREE.ClampToEdgeWrapping
    this.blurryAtlasTexture.minFilter = THREE.LinearFilter
    this.blurryAtlasTexture.magFilter = THREE.LinearFilter
    this.blurryAtlasTexture.needsUpdate = true
    this.material.uniforms.uBlurryAtlas.value = this.blurryAtlasTexture
  }

  createMaterial() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uMaxXdisplacement: {
          value: new THREE.Vector2(this.shaderParameters.maxX, this.shaderParameters.maxY),
        },
        uWrapperTexture: {
          value: new THREE.TextureLoader().load("/spt-3.png", (tex) => {
            tex.minFilter = THREE.NearestFilter
            tex.magFilter = THREE.NearestFilter
            tex.generateMipmaps = false
            tex.needsUpdate = true
          }),
        },
        uAtlas: new THREE.Uniform(this.atlasTexture),
        uBlurryAtlas: new THREE.Uniform(this.blurryAtlasTexture),
        uScrollY: { value: 0 },
        uSpeedY: { value: 0 },
        uDrag: { value: new THREE.Vector2(0, 0) },
      },
    })
  }

  createInstancedMesh() {
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.meshCount)
    this.scene.add(this.mesh)
  }

  fillMeshData() {
    const initialPosition = new Float32Array(this.meshCount * 3)
    const meshSpeed = new Float32Array(this.meshCount)
    const aTextureCoords = new Float32Array(this.meshCount * 4)

    for (let i = 0; i < this.meshCount; i++) {
      initialPosition[i * 3 + 0] = (Math.random() - 0.5) * this.shaderParameters.maxX * 2
      initialPosition[i * 3 + 1] = (Math.random() - 0.5) * this.shaderParameters.maxY * 2
      initialPosition[i * 3 + 2] = Math.random() * (7 - -30) - 30
      meshSpeed[i] = Math.random() * 0.5 + 0.5
      const imageIndex = i % this.imageInfos.length
      aTextureCoords[i * 4 + 0] = this.imageInfos[imageIndex].uvs.xStart
      aTextureCoords[i * 4 + 1] = this.imageInfos[imageIndex].uvs.xEnd
      aTextureCoords[i * 4 + 2] = this.imageInfos[imageIndex].uvs.yStart
      aTextureCoords[i * 4 + 3] = this.imageInfos[imageIndex].uvs.yEnd
    }

    this.geometry.setAttribute("aInitialPosition", new THREE.InstancedBufferAttribute(initialPosition, 3))
    this.geometry.setAttribute("aMeshSpeed", new THREE.InstancedBufferAttribute(meshSpeed, 1))
    this.mesh.geometry.setAttribute("aTextureCoords", new THREE.InstancedBufferAttribute(aTextureCoords, 4))
  }

  bindDrag(element: HTMLElement) {
    this.dragElement = element

    const onPointerDown = (e: PointerEvent) => {
      this.drag.isDown = true
      this.drag.startX = e.clientX
      this.drag.startY = e.clientY
      this.drag.lastX = e.clientX
      this.drag.lastY = e.clientY
      element.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!this.drag.isDown) return
      const dx = e.clientX - this.drag.lastX
      const dy = e.clientY - this.drag.lastY
      this.drag.lastX = e.clientX
      this.drag.lastY = e.clientY
      const worldPerPixelX = (this.sizes.width / window.innerWidth) * this.dragSensitivity
      const worldPerPixelY = (this.sizes.height / window.innerHeight) * this.dragSensitivity
      this.drag.xTarget += -dx * worldPerPixelX
      this.drag.yTarget += dy * worldPerPixelY
    }

    const onPointerUp = (e: PointerEvent) => {
      this.drag.isDown = false
      try { element.releasePointerCapture(e.pointerId) } catch { }
    }

    element.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    element.addEventListener("click", this.onClick.bind(this))
  }

  onClick(e: MouseEvent) {
    const dragDistance = Math.sqrt(
      Math.pow(e.clientX - this.drag.startX, 2) +
      Math.pow(e.clientY - this.drag.startY, 2)
    )
    if (dragDistance > 5) return

    const event = new CustomEvent("planeClick", {
      detail: { x: e.clientX, y: e.clientY }
    })
    this.dragElement?.dispatchEvent(event)
  }

  /** Called to raycast against instances manually since their positions are handled in vertex shaders */
  getClickedInstance(raycaster: THREE.Raycaster): number | null {
    const maxX = this.shaderParameters.maxX;
    const maxY = this.shaderParameters.maxY;
    const uTime = this.material.uniforms.uTime.value;
    const uDragX = this.drag.xCurrent;
    const uDragY = this.drag.yCurrent;
    const uScrollY = this.scrollY.current;

    // We get attributes from the original geometry
    const initPos = this.geometry.attributes.aInitialPosition.array;
    const meshSpeed = this.geometry.attributes.aMeshSpeed.array;

    let closestDistance = Infinity;
    let closestIndex = null;

    const tempPlane = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial());

    // GLSL mod behavior
    const mod = (n: number, m: number) => ((n % m) + m) % m;

    for (let i = 0; i < this.meshCount; i++) {
      const ax = initPos[i * 3 + 0];
      const ay = initPos[i * 3 + 1];
      const az = initPos[i * 3 + 2];
      const speed = meshSpeed[i];

      const maxYoffset = Math.abs(ay - maxY);
      const minYoffset = Math.abs(ay - (-maxY));

      const maxXoffset = Math.abs(ax - maxX);
      const minXoffset = Math.abs(ax - (-maxX));

      const xDisplacement = mod(minXoffset - uDragX + uTime * speed, maxXoffset + minXoffset) - minXoffset;
      const yDisplacement = mod(minYoffset - uDragY, maxYoffset + minYoffset) - minYoffset;

      const maxZ = 12.0;
      const minZ = -30.0;

      const maxZoffset = Math.abs(az - maxZ);
      const minZoffset = Math.abs(az - minZ);

      const zDisplacement = mod(uScrollY + minZoffset, maxZoffset + minZoffset) - minZoffset;

      const finalX = ax + xDisplacement;
      const finalY = ay + yDisplacement;
      const finalZ = az + zDisplacement;

      tempPlane.position.set(finalX, finalY, finalZ);
      tempPlane.updateMatrix();
      tempPlane.updateMatrixWorld(true);

      const intersects = raycaster.intersectObject(tempPlane);
      if (intersects.length > 0) {
        if (intersects[0].distance < closestDistance) {
          closestDistance = intersects[0].distance;
          closestIndex = i;
        }
      }
    }

    return closestIndex;
  }

  /** Called by Canvas after raycasting — fires a trackSelected event with full track info */
  handleIntersection(instanceId: number) {
    const imageIndex = instanceId % this.imageInfos.length
    const info = this.imageInfos[imageIndex]
    if (!info) return

    const event = new CustomEvent("trackSelected", {
      detail: { track: info.track }
    })
    window.dispatchEvent(event)
  }

  onWheel(event: MouseEvent) {
    const normalizedWheel = normalizeWheel(event)
    let scrollY = (normalizedWheel.pixelY * this.sizes.height) / window.innerHeight
    this.scrollY.target += scrollY
    this.material.uniforms.uSpeedY.value += scrollY
  }

  render(delta: number) {
    this.material.uniforms.uTime.value += delta * 0.015
    this.drag.xCurrent += (this.drag.xTarget - this.drag.xCurrent) * this.dragDamping
    this.drag.yCurrent += (this.drag.yTarget - this.drag.yCurrent) * this.dragDamping
    this.material.uniforms.uDrag.value.set(this.drag.xCurrent, this.drag.yCurrent)
    this.scrollY.current = interpolate(this.scrollY.current, this.scrollY.target, 0.12)
    this.material.uniforms.uScrollY.value = this.scrollY.current
    this.material.uniforms.uSpeedY.value *= 0.835
  }
}

const interpolate = (current: number, target: number, ease: number) => {
  return current + (target - current) * ease
}
