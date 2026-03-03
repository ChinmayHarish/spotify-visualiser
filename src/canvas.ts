import * as THREE from "three"
import { Dimensions, Size } from "./types/types"
import GUI from "lil-gui"
import Planes from "./planes"
import { Player } from "./player"

export default class Canvas {
  element: HTMLCanvasElement
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  sizes: Size
  dimensions: Dimensions
  time: number
  clock: THREE.Clock
  raycaster: THREE.Raycaster
  mouse: THREE.Vector2 = new THREE.Vector2()
  debug: GUI
  planes: Planes
  material: THREE.ShaderMaterial
  player: Player

  constructor(player: Player) {
    this.element = document.getElementById("webgl") as HTMLCanvasElement
    this.player = player
    this.time = 0
    this.createClock()
    this.createScene()
    this.createCamera()
    this.createRenderer()
    this.setSizes()
    this.addEventListeners()
    this.createDebug()
    this.createPlanes()

    this.debug.hide()

    this.render()
  }

  createScene() {
    this.scene = new THREE.Scene()
  }

  createCamera() {
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100)
    this.scene.add(this.camera)
    this.camera.position.z = 10
  }

  createPlanes() {
    this.planes = new Planes({ scene: this.scene, sizes: this.sizes })
    this.planes.bindDrag(this.renderer.domElement)
  }

  createRenderer() {
    this.dimensions = {
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: Math.min(2, window.devicePixelRatio),
    }

    this.renderer = new THREE.WebGLRenderer({ canvas: this.element, alpha: true })
    this.renderer.setSize(this.dimensions.width, this.dimensions.height)
    this.renderer.render(this.scene, this.camera)
    this.renderer.setPixelRatio(this.dimensions.pixelRatio)
  }

  createDebug() {
    this.debug = new GUI()
  }

  setSizes() {
    let fov = this.camera.fov * (Math.PI / 180)
    let height = this.camera.position.z * Math.tan(fov / 2) * 2
    let width = height * this.camera.aspect
    this.sizes = { width, height }
  }

  createClock() {
    this.clock = new THREE.Clock()
  }

  onMouseMove(event: MouseEvent) {
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1
  }

  addEventListeners() {
    window.addEventListener("mousemove", this.onMouseMove.bind(this))
    window.addEventListener("resize", this.onResize.bind(this))

    // Click/tap raycasting
    this.element.addEventListener("planeClick", ((e: CustomEvent) => {
      this.mouse.x = (e.detail.x / window.innerWidth) * 2 - 1
      this.mouse.y = -(e.detail.y / window.innerHeight) * 2 + 1
      this.checkIntersection()
    }) as EventListener)

    // When a track is selected, hand it to the player
    window.addEventListener("trackSelected", ((e: CustomEvent) => {
      this.player.play(e.detail.track)
    }) as EventListener)
  }

  checkIntersection() {
    if (!this.planes || !this.planes.mesh) return
    if (!this.raycaster) this.raycaster = new THREE.Raycaster()
    this.raycaster.setFromCamera(this.mouse, this.camera)

    // Use manual intersection method to account for vertex shader displacement
    if (typeof this.planes.getClickedInstance === 'function') {
      const clickedInstanceId = this.planes.getClickedInstance(this.raycaster); console.log("clickedInstanceId:", clickedInstanceId)
      if (clickedInstanceId !== null) {
        this.planes.handleIntersection(clickedInstanceId)
      }
    }
  }

  onResize() {
    this.dimensions = {
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: Math.min(2, window.devicePixelRatio),
    }
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    this.setSizes()
    this.renderer.setPixelRatio(this.dimensions.pixelRatio)
    this.renderer.setSize(this.dimensions.width, this.dimensions.height)
  }

  render() {
    const now = this.clock.getElapsedTime()
    const delta = now - this.time
    this.time = now
    const normalizedDelta = delta / (1 / 60)
    this.planes?.render(normalizedDelta)
    this.renderer.render(this.scene, this.camera)
  }
}
