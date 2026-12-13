import {
  Scene,
  WebGLRenderer,
  OrthographicCamera,
  Mesh,
  Group,
  BufferGeometry,
  Float32BufferAttribute,
  TextureLoader,
  SRGBColorSpace,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ExtrudeGeometry,
  Shape,
  HemisphereLight,
  DirectionalLight,
  MathUtils,
} from 'three'

// Horizontal sections of the bust in texture pixels, from crown to shoulders.
// Columns: height, centre, half-width, front depth, rear depth.
const profile = [
  [0, 625, 20, 10, 10],
  [38, 610, 145, 115, 140],
  [120, 608, 235, 222, 200],
  [205, 605, 270, 257, 240],
  [265, 602, 265, 243, 250],
  [335, 609, 239, 226, 245],
  [390, 614, 209, 222, 231],
  [470, 618, 194, 235, 220],
  [530, 621, 179, 220, 204],
  [580, 624, 161, 205, 188],
  [630, 627, 155, 191, 176],
  [677, 627, 156, 133, 170],
  [735, 627, 162, 155, 163],
  [815, 627, 285, 206, 195],
  [902, 627, 367, 218, 207],
  [970, 627, 493, 243, 220],
  [1040, 627, 520, 260, 216],
  [1110, 627, 452, 239, 204],
  [1190, 627, 325, 196, 165],
  [1235, 627, 200, 130, 100],
  [1254, 627, 55, 15, 15],
]
function crossSection(y) {
  let i = 1
  while (i < profile.length - 1 && profile[i][0] < y) i++
  const a = profile[i - 1],
    b = profile[i],
    t = (y - a[0]) / (b[0] - a[0])
  return a.map((v, k) => MathUtils.lerp(v, b[k], t))
}
function sculpt(image) {
  const scan = document.createElement('canvas')
  scan.width = scan.height = 1254
  const ctx = scan.getContext('2d')
  ctx.drawImage(image, 0, 0)
  const alpha = ctx.getImageData(0, 0, 1254, 1254).data
  const pos = [],
    uv = [],
    index = []
  const small = innerWidth < 730
  const rings = small ? 160 : 280,
    segments = small ? 144 : 256
  for (let j = 0; j <= rings; j++) {
    const y = (1254 * j) / rings
    const [, cx, r, front, back] = crossSection(y)
    let left = 0,
      right = 1253
    const row = Math.min(1253, Math.round(y)) * 1254
    while (left < 1253 && alpha[(row + left) * 4 + 3] < 115) left++
    while (right > 0 && alpha[(row + right) * 4 + 3] < 115) right--
    if (left > right) {
      left = cx - r
      right = cx + r
    }
    left += 1
    right -= 1
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments - 0.25) * Math.PI * 2
      const x = (left + right + (right - left) * Math.sin(angle)) / 2
      const side = Math.cos(angle)
      const falloff = (mx, my, w, h) => Math.exp(-(((x - mx) / w) ** 2 + ((y - my) / h) ** 2))
      const contour = Math.sqrt(Math.max(0, 1 - ((x - cx) / r) ** 2))
      let z = side < 0 ? back * side : front * (0.72 * contour + 0.28 * side)
      if (side > 0) {
        // Brow ridge, eye sockets, nose, cheeks, chin, curls and ear rims.
        z +=
          26 * falloff(608, 400, 36, 92) +
          45 * falloff(608, 459, 49, 32) +
          19 * falloff(622, 549, 89, 47) +
          24 * falloff(623, 615, 83, 43)
        for (const sign of [-1, 1]) {
          z +=
            13 * falloff(608 + sign * 81, 317, 75, 24) -
            13 * falloff(608 + sign * 81, 367, 48, 25) +
            20 * falloff(610 + sign * 112, 438, 65, 51) +
            42 * falloff(621 + sign * 232, 445, 30, 73) +
            22 * falloff(603 + sign * 122, 160, 106, 72)
          // Rounded earcups and folded hood sit in front of the neck.
          z +=
            136 * falloff(628 + sign * 153, 844, 103, 130) +
            82 * falloff(628 + sign * 260, 819, 110, 122) +
            23 * falloff(627 + sign * 91, 1090, 17, 142)
        }
      }
      if (side >= 0) z = MathUtils.lerp(front * side, z, MathUtils.smoothstep(side, 0, 0.46))
      pos.push(x - 627, 627 - y, z - 76)
      const sample =
        side < 0
          ? MathUtils.lerp(x, cx, 0.12)
          : MathUtils.lerp(x, cx, 0.052 * Math.max(0, 1 - side * 2.5))
      uv.push(MathUtils.clamp(sample / 1254, 0, 1), 1 - y / 1254)
      if (j && i) {
        const k = j * (segments + 1) + i
        index.push(k - segments - 2, k - 1, k, k - segments - 2, k, k - segments - 1)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  return geo
}

function solid(points, material, depth, bevel) {
  const shape = new Shape()
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 8,
  })
  geo.translate(0, 0, -depth / 2)
  return new Mesh(geo, material)
}
function symbols(scene) {
  const charcoal = new MeshStandardMaterial({ color: 0x262626, roughness: 0.37, metalness: 0.17 })
  const amber = new MeshStandardMaterial({ color: 0xffb300, roughness: 0.34, metalness: 0.21 })
  const code = new Group()
  for (const side of [-1, 1]) {
    const bracket = solid(
      [
        [-34, 0],
        [25, 48],
        [37, 33],
        [-4, 0],
        [37, -33],
        [25, -48],
      ],
      charcoal,
      24,
      6,
    )
    bracket.position.x = side * 100
    bracket.rotation.y = side === 1 ? Math.PI : 0
    code.add(bracket)
  }
  code.add(
    solid(
      [
        [-32, -76],
        [-12, -76],
        [32, 76],
        [12, 76],
      ],
      charcoal,
      24,
      6,
    ),
  )
  const bolt = solid(
    [
      [48, 137],
      [-95, -6],
      [-21, -6],
      [-57, -131],
      [95, 27],
      [15, 27],
    ],
    amber,
    38,
    10,
  )
  scene.add(code, bolt, new HemisphereLight(0xffffff, 0xffe2b9, 1.52))
  for (const [x, y, z, intensity] of [
    [-3, 6, 4, 2.1],
    [4, 1, -1, 2.8],
    [0, 2, 5, 0.68],
  ]) {
    const light = new DirectionalLight(0xffffff, intensity)
    light.position.set(x, y, z)
    scene.add(light)
  }
  return { code, bolt }
}

export async function mount(el, motion, cover) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene(),
    camera = new OrthographicCamera(-825, 825, 825, -825, 1, 4000)
  camera.position.z = 2000
  const texture = await new TextureLoader().loadAsync(el.querySelector('img').src)
  texture.colorSpace = SRGBColorSpace
  const bust = new Mesh(
    sculpt(texture.image),
    new MeshBasicMaterial({ map: texture, alphaTest: 0.1, transparent: true }),
  )
  scene.add(bust)
  bust.position.y = 34
  const { code, bolt } = symbols(scene)
  const resize = () => {
    const n = Math.min(innerWidth < 730 ? 860 : 1500, Math.round(el.clientWidth * devicePixelRatio))
    renderer.setSize(n, n, false)
  }
  resize()
  new ResizeObserver(resize).observe(el)
  el.append(renderer.domElement)
  el.tabIndex = 0
  let yaw = 0,
    pitch = 0,
    start,
    frame,
    visible = true,
    last = 0
  const limit = (v, max) => MathUtils.clamp(v, -max, max)
  window.addEventListener(
    'pointermove',
    (e) => {
      if (start) {
        yaw = limit(start.yaw + ((e.clientX - start.x) / el.clientWidth) * 1.6, 0.33)
        pitch = limit(start.pitch + (e.clientY - start.y) / el.clientHeight, 0.16)
      } else if (e.pointerType === 'mouse') {
        const rect = el.getBoundingClientRect()
        yaw = limit((e.clientX - rect.x) / rect.width - 0.5, 0.8) * 0.19
        pitch = limit((e.clientY - rect.y) / rect.height - 0.5, 0.7) * 0.16
      }
    },
    { passive: true },
  )
  el.onpointerdown = (e) => {
    start = { x: e.clientX, y: e.clientY, yaw, pitch }
    el.setPointerCapture(e.pointerId)
  }
  el.onlostpointercapture = () => {
    start = null
    yaw = pitch = 0
  }
  el.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'Home') yaw = pitch = 0
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      yaw = limit(yaw + (e.key === 'ArrowLeft' ? -0.1 : 0.1), 0.33)
    else if (e.key !== 'Home') pitch = limit(pitch + (e.key === 'ArrowUp' ? -0.08 : 0.08), 0.16)
  }
  el.onblur = () => {
    yaw = pitch = 0
  }
  function draw(ms) {
    if (!visible || motion.matches) return
    frame = requestAnimationFrame(draw)
    if (ms - last < 1000 / 50 && !start) return
    const t = ms * 0.001,
      step = 1 - Math.exp(-Math.min(ms - last, 80) * (start ? 0.021 : 0.009))
    last = ms
    const travel = cover.progress
    const turn = start ? yaw : yaw - travel * 0.18
    bust.rotation.y += step * (turn + 0.033 * Math.sin(t * 0.87) - bust.rotation.y)
    bust.rotation.x += step * (pitch + 0.014 * Math.sin(t * 1.3) - bust.rotation.x)
    bust.rotation.z = -bust.rotation.y * 0.09
    bust.position.y = 34 + Math.sin(t * 1.5) * 10
    code.position.set(-493 + 18 * yaw, 225 + 16 * Math.sin(t * 1.3), 110)
    code.rotation.set(-0.15 + pitch, 0.35 + yaw, -0.24 + 0.07 * Math.sin(t * 1.1))
    bolt.position.set(477 - yaw * 42, 367 + 20 * Math.cos(t * 1.65), 155)
    bolt.rotation.set(0.1 - pitch, -0.38 + yaw, -0.13 + 0.1 * Math.sin(t))
    // The two symbols peel away from the shoulders as the cover leaves the screen.
    bolt.position.y += 165 * travel
    bolt.rotation.y += travel * Math.PI * 2
    code.position.y -= 235 * travel
    code.rotation.z -= travel * 1.8
    code.rotation.y -= travel * Math.PI * 2
    renderer.render(scene, camera)
    if (!el.classList.contains('ready')) el.classList.add('ready')
  }
  function refresh() {
    cancelAnimationFrame(frame)
    if (visible && !motion.matches) frame = requestAnimationFrame(draw)
    if (motion.matches) el.classList.remove('ready')
    renderer.domElement.hidden = motion.matches
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  }).observe(el)
  motion.addEventListener('change', refresh)
  renderer.domElement.addEventListener('webglcontextlost', () => {
    el.classList.remove('ready')
    visible = false
    refresh()
  })
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    visible = true
    refresh()
  })
}
