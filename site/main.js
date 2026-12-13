import { setupScroll, setupPointer } from './motion.js'
import down from '@tabler/icons/outline/arrow-down.svg?raw'
import up from '@tabler/icons/outline/arrow-up.svg?raw'
import out from '@tabler/icons/outline/arrow-up-right.svg?raw'
import menu from '@tabler/icons/outline/menu-2.svg?raw'
import close from '@tabler/icons/outline/x.svg?raw'
import world from '@tabler/icons/outline/world.svg?raw'
import copy from '@tabler/icons/outline/copy.svg?raw'
import zoom from '@tabler/icons/outline/zoom-in.svg?raw'
import bolt from '@tabler/icons/outline/bolt.svg?raw'

const icons = {
  'arrow-down': down,
  'arrow-up': up,
  'arrow-up-right': out,
  'menu-2': menu,
  x: close,
  world,
  copy,
  'zoom-in': zoom,
  bolt,
}
const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
all('[data-icon]').forEach(
  (el) => (el.outerHTML = icons[el.dataset.icon].replace('<svg', '<svg aria-hidden="true"')),
)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const links = all('nav a'),
  sections = links.map((a) => $(a.hash))
const toggle = $('.menu')
function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open))
  $('nav').classList.toggle('open', open)
}
toggle.onclick = () => {
  const open = !$('.open')
  setMenu(open)
  if (open) links[0].focus({ preventScroll: true })
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu')) setMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('.open')) {
    setMenu(false)
    toggle.focus()
  }
})
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('header')) setMenu(false)
})
function locationUpdate() {
  $('header').classList.toggle('pinned', scrollY > 20)
  const current = sections.findLastIndex((s) => s.getBoundingClientRect().top <= innerHeight * 0.34)
  links.forEach((a, i) => {
    if (i === current && $('#contact').getBoundingClientRect().top > innerHeight * 0.5)
      a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  })
}
document.addEventListener('scroll', locationUpdate, { passive: true })
locationUpdate()
const cover = setupScroll(motion)
setupPointer(motion)
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Karachi',
  hour: 'numeric',
  minute: '2-digit',
})
function tick() {
  $('.local time').textContent = clock.format(new Date())
}
tick()
setInterval(tick, 10000)

const dialog = $('dialog')
all('.preview').forEach((btn) => {
  btn.onclick = () => {
    const img = btn.querySelector('img')
    $('dialog img').src = img.src
    $('dialog img').alt = img.alt
    $('dialog a').href = btn.parentNode.querySelector('a').href
    dialog.showModal()
  }
})
$('dialog button').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
let notice
$('.email button').onclick = async () => {
  const a = $('.email a')
  try {
    await navigator.clipboard.writeText(a.textContent)
    $('.email span').textContent = 'Copied!'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(a)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    $('.email span').textContent = 'Email selected for copying'
  }
  clearTimeout(notice)
  notice = setTimeout(() => ($('.email span').textContent = ''), 2500)
}

// Original, quiet ambient chord. No audio is started before a user gesture.
let audio, volume
const sound = $('.sound')
sound.onclick = async () => {
  if (!audio) {
    audio = new AudioContext()
    volume = audio.createGain()
    volume.gain.value = 0
    volume.connect(audio.destination)
    ;[146.83, 220, 293.66, 369.99, 440.35, 554.37].forEach((hz, i) => {
      const tone = audio.createOscillator(),
        slow = audio.createOscillator()
      const voice = audio.createGain(),
        depth = audio.createGain()
      tone.frequency.value = hz
      slow.frequency.value = 0.041 + i * 0.013
      voice.gain.value = 0.13
      depth.gain.value = 0.115
      slow.connect(depth).connect(voice.gain)
      tone.connect(voice).connect(volume)
      slow.start()
      tone.start()
    })
  }
  const on = sound.getAttribute('aria-pressed') === 'false'
  await audio.resume()
  volume.gain.setTargetAtTime(on ? 0.085 : 0, audio.currentTime, on ? 0.48 : 0.065)
  sound.setAttribute('aria-pressed', String(on))
  sound.lastElementChild.textContent = on ? 'on' : 'off'
}
document.addEventListener('visibilitychange', () => {
  if (!audio) return
  if (document.hidden) audio.suspend()
  else if (sound.getAttribute('aria-pressed') === 'true') audio.resume()
})

let loadingPortrait = false
function loadPortrait() {
  if (motion.matches || loadingPortrait) return
  loadingPortrait = true
  import('./portrait.js')
    .then(({ mount }) => mount($('.model'), motion, cover))
    .catch(() => {
      $('.hint').hidden = true
    })
}
const coverImage = $('.model img')
const afterImage = () => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(loadPortrait, {timeout: 1000})
  else setTimeout(loadPortrait, 80)
}
if (coverImage.complete) afterImage()
else {
  coverImage.addEventListener('load', afterImage, {once:true})
  coverImage.addEventListener('error', afterImage, {once:true})
}
motion.addEventListener('change', loadPortrait)
