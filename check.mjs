import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const sample=process.argv.includes('--sample')
const {origin,sameAs}=JSON.parse(readFileSync('identity.json','utf8').replace(/^\uFEFF/,''))
const base=sample?'https://portfolio.example':new URL(origin.trim() || 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL).origin
const dir=sample?'sample-dist':'dist'
const read=path=>readFileSync(dir+'/'+path,'utf8')
const sitemap=read('sitemap.xml')
const logo=read('mark.svg')
assert.ok(/<svg\b/i.test(logo),'Missing or invalid mark.svg')
const png=readFileSync(dir+'/favicon.png')
assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
assert.equal(png.readUInt32BE(16),96)
assert.equal(png.readUInt32BE(20),96)
const ico=readFileSync(dir+'/favicon.ico')
assert.equal(ico.subarray(0,4).toString('hex'),'00000100')
assert.ok(ico.readUInt16LE(4)>=3)
const robots=read('robots.txt')
assert.ok(robots.includes('Sitemap: '+base+'/sitemap.xml'))
for(const token of ['Googlebot','Bingbot','OAI-SearchBot','PerplexityBot','Claude-SearchBot']){
  assert.ok(robots.includes('User-agent: '+token+'\n'))
}
for(const slug of ['','work/guddico/','work/cinefest/']){
  const html=read(slug+'index.html')
  assert.equal(/noindex/i.test(html),sample || process.env.VERCEL_ENV === 'preview')
  if(!sample) assert.ok(!html.includes('portfolio.example'))
  const url=base+'/'+slug
  assert.ok(sitemap.includes('<loc>'+url+'</loc>'))
  assert.ok(html.includes('rel="canonical" href="'+url+'"'))
  const imageName=slug ? 'share-'+slug.split('/')[1]+'.jpg':'share-profile.jpg'
  for (const [key,value] of [['og:url',url],['og:image',base+'/'+imageName],['og:image:width','1200'],['og:image:height','630'],['og:image:type','image/jpeg']]) {
    assert.ok(html.includes('property="'+key+'" content="'+value+'"'),key+' missing on '+url)
  }
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'))
  assert.ok(html.includes('href="/favicon.png"'))
  assert.ok(readFileSync(dir+'/'+imageName).subarray(0,2).equals(Buffer.from([255,216])))
  const nodes=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph']
  const website=nodes.find(n=>n['@type']==='WebSite')
  assert.equal(website?.name,'Muhammad Zeeshan')
  assert.ok(website.alternateName.includes('Muhammad Zeeshan Portfolio'))
  assert.equal(website?.url,base+'/')
  assert.equal(website?.['@id'],base+'/#website')
  assert.equal(nodes[0].isPartOf?.['@id'],website['@id'])
  assert.ok(html.includes('property="og:site_name" content="Muhammad Zeeshan"'))
  assert.equal((html.match(/<link\b[^>]*rel="icon"[^>]*>/gi)||[]).length,1,'Use one unambiguous favicon')
  assert.equal((html.match(/property="og:site_name"/g)||[]).length,1)
  const person=nodes.find(n=>n['@type']==='Person')
  assert.equal(person['@id'],base+'/#person')
  assert.equal(person.image,base+'/portrait.webp')
  assert.ok(person.alternateName.includes('Zeeshan Masood'))
  if(!slug) assert.ok(html.split('<body>')[1].includes('Zeeshan Masood'))
  assert.deepEqual(person.sameAs||[],[...new Set(sameAs.map(s=>new URL(s).href))])
  assert.equal(nodes[0]['@type'],slug?'WebPage':'ProfilePage')
  assert.ok(nodes.find(n=>n['@id']===nodes[0].mainEntity['@id']))
  assert.equal(nodes.filter(n=>n['@type']==='CreativeWork').length,slug?1:2)
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1)
  const body=html.split('<body>')[1]
  assert.ok(body.includes('Muhammad')&&body.includes('Zeeshan'))
  console.log('OK',url)
}
