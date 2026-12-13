import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const root = process.env.PORTFOLIO_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
async function open(width, height, mobile = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.setDefaultTimeout(8000)
  await page.goto(root)
  await page.evaluate(() => document.fonts.ready)
  return page
}
try {
  const p = await open(1440, 900)
  const model = p.locator('.model.ready')
  await model.waitFor()
  await model.focus()
  await p.keyboard.press('ArrowLeft')
  await p.keyboard.press('Home')
  await p.mouse.move(1040, 438)
  const cursor = p.locator('.pointer')
  assert.equal(await cursor.getAttribute('data-type'), 'grab')
  await p.mouse.down()
  assert.ok(await cursor.evaluate((el) => el.classList.contains('pressed')))
  await p.mouse.move(1290, 432, { steps: 5 })
  await p.mouse.up()
  await p.locator('.sound').click()
  assert.equal(await p.locator('.sound').getAttribute('aria-pressed'), 'true')
  await p.locator('.sound').click()
  await p.locator('.sunny').click()
  await p.waitForSelector('a[href="#work"][aria-current]')
  await p.locator('.kite').hover()
  assert.equal(await cursor.getAttribute('data-type'), 'visit')
  assert.ok(await p.locator('.progress').evaluate((el) => el.style.transform !== 'scaleX(0)'))
  assert.equal(await p.locator('.loop path').evaluate((el) => el.style.strokeDashoffset), '0')
  assert.equal(await p.locator('.project').count(), 2)
  const external = await p
    .locator('main a[target="_blank"]')
    .evaluateAll((links) => [...new Set(links.map((a) => a.href))])
  assert.equal(external.length, 6)
  console.log(external)
  await p.locator('nav a[href="#credentials"]').click()
  await p.waitForSelector('a[href="#credentials"][aria-current]')
  const previews = await p.locator('.preview').all()
  assert.equal(previews.length, 4)
  for (const btn of previews) {
    await btn.hover()
    assert.equal(await cursor.getAttribute('data-type'), 'inspect')
    await btn.click()
    await p.locator('dialog[open]').waitFor()
    assert.equal(await cursor.isVisible(), false)
    assert.equal(
      await p.locator('dialog a').getAttribute('href'),
      await btn.locator('..').locator('a').getAttribute('href'),
    )
    await p.locator('dialog img').evaluate((img) => img.decode())
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('dialog').isVisible(), false)
  }
  await p.locator('.ink').click()
  await p.waitForTimeout(1100)
  await p.locator('.email button').click()
  await p.getByText('Copied!').waitFor()
  await p.locator('.end a').click()
  await p.waitForSelector('a[href="#home"][aria-current]')
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.mouse.move(280, 210)
  assert.equal(await p.locator('html.custom-pointer').count(), 0)
  assert.equal(await p.locator('.progress').isVisible(), false)
  await p.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('main img')].map((img) => {
        img.loading = 'eager'
        return img.decode()
      }),
    ),
  )
  await p.close()
  const m = await open(390, 844, true)
  await m.locator('.model.ready').waitFor()
  assert.equal(await m.locator('.pointer').evaluate((el) => getComputedStyle(el).display), 'none')
  await m.locator('.menu').tap()
  await m.keyboard.press('Escape')
  assert.equal(await m.locator('nav').isVisible(), false)
  await m.locator('.menu').tap()
  await m.locator('nav a[href="#about"]').tap()
  await m.locator('nav a[href="#about"][aria-current]').waitFor({ state: 'attached' })
  assert.equal(await m.locator('nav').isVisible(), false)
  await m.emulateMedia({ reducedMotion: 'reduce' })
  await m.reload()
  assert.equal(await m.locator('canvas').count(), 0)
  for (const width of [320, 375, 390, 428, 710, 768, 1024, 1280, 1440, 1920]) {
    await m.setViewportSize({ width, height: 835 })
    assert.equal(
      await m.evaluate(() => document.documentElement.scrollWidth),
      width,
      'overflow at ' + width,
    )
  }
  await m.close()
  assert.deepEqual(errors, [])
  console.log(
    'Passed desktop, mobile, keyboard, credentials, copy, sound, navigation, reduced motion and width checks.',
  )
} finally {
  await browser.close()
}

const fallback = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl'] })
try {
  const page = await fallback.newPage()
  await page.goto(root)
  await page.waitForTimeout(800)
  assert.equal(await page.locator('.model img').isVisible(), true)
  assert.equal(await page.locator('.hint').isVisible(), false)
  console.log('Passed fallback without WebGL.')
} finally {
  await fallback.close()
}
