import move from '@tabler/icons/outline/arrows-move-horizontal.svg?raw'
import zoom from '@tabler/icons/outline/zoom-in.svg?raw'
import visit from '@tabler/icons/outline/arrow-up-right.svg?raw'

const clamp = (n) => Math.min(1, Math.max(0, n))
const $ = (selector) => document.querySelector(selector)

export function setupScroll(motion) {
  const cover = { progress: 0 }
  const intro = $('#home')
  const progress = $('.progress')
  const paragraph = $('.bio p')
  const words = paragraph.textContent.split(' ').map((text) => {
    const span = document.createElement('span')
    span.textContent = text
    return span
  })
  paragraph.replaceChildren(...words.flatMap((word, i) => (i ? [' ', word] : [word])))

  // Only reset entrances after scrolling back above an entire block.
  const entrance = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting) target.classList.remove('waiting')
        else if (boundingClientRect.top > 0 && !target.matches(':focus-within'))
          target.classList.add('waiting')
      }
    },
    { rootMargin: '0px 0px -16px 0px' },
  )
  document.querySelectorAll('[data-show]').forEach((el) => {
    if (el.getBoundingClientRect().top >= innerHeight) el.classList.add('waiting')
    entrance.observe(el)
  })
  document.addEventListener('focusin', (e) =>
    e.target.closest('[data-show]')?.classList.remove('waiting'),
  )

  let frame,
    lastWord = -1
  const paths = [...document.querySelectorAll('h2 svg path')]
  function update() {
    frame = null
    if (motion.matches) {
      cover.progress = 0
      return
    }
    const height = innerHeight
    const distance = document.documentElement.scrollHeight - height
    const coverHeight = intro.offsetHeight
    const wordTop = paragraph.getBoundingClientRect().top
    const pathTop = paths.map((path) => path.closest('h2').getBoundingClientRect().top)
    const travel = clamp(scrollY / coverHeight)
    if (cover.progress !== travel) {
      cover.progress = travel
      intro.style.setProperty('--travel', travel)
    }
    progress.style.transform = 'scaleX(' + clamp(scrollY / Math.max(1, distance)) + ')'
    paths.forEach((path, i) => {
      const value = 1 - clamp((height * 0.92 - pathTop[i]) / (height * 0.42))
      if (path.style.strokeDashoffset !== String(value)) path.style.strokeDashoffset = value
    })
    const read = Math.ceil(clamp((height * 0.86 - wordTop) / (height * 0.36)) * words.length)
    if (read !== lastWord) {
      words.forEach((word, i) => word.classList.toggle('lit', i < read))
      lastWord = read
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update)
  }
  new ResizeObserver(schedule).observe(document.body)
  document.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  motion.addEventListener('change', schedule)
  update()
  return cover
}

export function setupPointer(motion) {
  const root = document.documentElement
  const pointer = $('.pointer')
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)')
  pointer.innerHTML = `
    <svg class="tail"><path/></svg>
    <svg class="nib" viewBox="-4 -4 36 40">
      <path d="M0 2Q-1 -2 3 0L26 13Q29 15 25 16L15 18L10 28Q8 31 7 27Z"/>
    </svg>
    <div class="badge"><div class="grab">${move}</div><div class="inspect">${zoom}</div>
    <div class="visit">Visit${visit}</div></div>`
  const nib = pointer.querySelector('.nib')
  const tail = pointer.querySelector('.tail path')
  let x = 0,
    y = 0,
    running,
    last,
    active = false,
    drag = false,
    lean = 0,
    magnet,
    lastSpark = 0
  const points = Array.from({ length: 10 }, () => ({ x: 0, y: 0 }))
  const paint = () => {
    if (!running) running = requestAnimationFrame(draw)
  }
  // A damped chain of points makes a tapered pen stroke that retracts on pause.
  function draw(time) {
    running = null
    const dt = Math.min(38, time - last || 16.7)
    last = time
    const follow = 1 - Math.exp(-dt / 16)
    const speed = Math.min(1, Math.hypot(x - points[1].x, y - points[1].y) / 30)
    lean += (Math.max(-18, Math.min(18, (x - points[1].x) * 0.66)) - lean) * (1 - Math.exp(-dt / 55))
    nib.style.rotate = lean + 'deg'
    points[0].x = x
    points[0].y = y
    let left = '',
      right = '',
      length = 0
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1],
        p = points[i]
      const dx = prev.x - p.x,
        dy = prev.y - p.y
      const distance = Math.hypot(dx, dy)
      p.x += dx * follow
      p.y += dy * follow
      length += distance
      const width = ((1 - i / points.length) * 4.2) / Math.max(distance, 1)
      const px = p.x - x,
        py = p.y - y
      left += ' L' + (px + dy * width) + ' ' + (py - dx * width)
      right = ' L' + (px - dy * width) + ' ' + (py + dx * width) + right
    }
    tail.setAttribute('d', length > 7 ? 'M0 0' + left + right + 'Z' : '')
    if (length > 165 && time - lastSpark > 95 && !drag && pointer.dataset.type === 'default') {
      const spark = $('.spark.a').cloneNode(true)
      spark.setAttribute('class', 'ink-spark')
      spark.style.left = points[7].x + 'px'
      spark.style.top = points[7].y + 'px'
      document.body.append(spark)
      setTimeout(() => spark.remove(), 450)
      lastSpark = time
    }
    if (length > 2 || speed > 0.03 || Math.abs(lean) > 0.1) paint()
  }
  function setTarget(el) {
    const type =
      drag || el?.closest('.model.ready')
        ? 'grab'
        : el?.closest('.shot')
          ? 'visit'
          : el?.closest('.preview')
            ? 'inspect'
            : el?.closest('a,button')
              ? 'link'
              : 'default'
    if (pointer.dataset.type !== type) pointer.dataset.type = type
    const next = el?.closest('.pill')
    if (magnet !== next) {
      magnet?.style.removeProperty('translate')
      magnet = next
    }
    if (magnet) {
      const rect = magnet.getBoundingClientRect()
      magnet.style.translate =
        (x - rect.left - rect.width / 2) * 0.075 + 'px ' + (y - rect.top - rect.height / 2) * 0.16 + 'px'
    }
  }
  function hide() {
    drag = false
    active = false
    root.classList.remove('custom-pointer')
    pointer.classList.remove('pressed')
    setTarget(null)
    tail.setAttribute('d', '')
    cancelAnimationFrame(running)
    running = null
  }
  function moveTo(e) {
    if (e.pointerType !== 'mouse' || !fine.matches || motion.matches || $('dialog[open]')) {
      if (active) hide()
      return
    }
    x = e.clientX
    y = e.clientY
    if (!active) {
      points.forEach((p) => {
        p.x = x
        p.y = y
      })
      active = true
      root.classList.add('custom-pointer')
    }
    // Position the actual click target immediately. Only the ink trails behind.
    pointer.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
    setTarget(e.target)
    paint()
  }
  document.addEventListener('pointermove', moveTo, { passive: true })
  // A revealing image can enter under a stationary pointer.
  document.addEventListener('pointerover', (e) => {
    if (active && !drag && e.pointerType === 'mouse') setTarget(e.target)
  })
  document.addEventListener('transitionend', (e) => {
    if (active && !drag && e.target.matches('.shot,.preview')) setTarget(document.elementFromPoint(x, y))
  })
  document.addEventListener(
    'scroll',
    () => {
      if (active && !drag) setTarget(document.elementFromPoint(x, y))
    },
    { passive: true },
  )
  document.addEventListener('pointerdown', (e) => {
    if (!active || e.pointerType !== 'mouse' || e.button !== 0) return
    drag = !!e.target.closest('.model.ready')
    pointer.classList.add('pressed')
    if (drag) return
    const burst = document.createElement('div')
    burst.className = 'ink-burst'
    burst.setAttribute('aria-hidden', 'true')
    burst.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    for (let i = 0; i < 6; i++) {
      const ray = document.createElement('i')
      ray.style.rotate = i * 60 + 12 + 'deg'
      burst.append(ray)
    }
    document.body.append(burst)
    setTimeout(() => burst.remove(), 490)
  })
  document.addEventListener('pointerup', (e) => {
    drag = false
    pointer.classList.remove('pressed')
    if (active) setTarget(document.elementFromPoint(e.clientX, e.clientY))
  })
  root.addEventListener('pointerleave', hide)
  document.addEventListener('pointercancel', hide)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') hide()
  })
  window.addEventListener('blur', hide)
  motion.addEventListener('change', hide)
  fine.addEventListener('change', hide)
  new MutationObserver(hide).observe($('dialog'), { attributes: true, attributeFilter: ['open'] })
}
