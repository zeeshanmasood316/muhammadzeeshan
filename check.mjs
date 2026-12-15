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
  const nodes=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph']
  const website=nodes.find(n=>n['@type']==='WebSite')
  assert.equal(website?.name,'Muhammad Zeeshan Portfolio')
  assert.equal(website?.url,base+'/')
  assert.equal(website?.['@id'],base+'/#website')
  assert.equal(nodes[0].isPartOf?.['@id'],website['@id'])
  assert.ok(html.includes('property="og:site_name" content="Muhammad Zeeshan Portfolio"'))
  if(!slug) assert.ok(/<link\b[^>]*rel="icon"[^>]*href="\/mark\.svg"[^>]*>/i.test(html),'Homepage must reference original mark.svg')
  const person=nodes.find(n=>n['@type']==='Person')
  assert.equal(person['@id'],base+'/#person')
  assert.deepEqual(person.sameAs||[],[...new Set(sameAs.map(s=>new URL(s).href))])
  assert.equal(nodes[0]['@type'],slug?'WebPage':'ProfilePage')
  assert.ok(nodes.find(n=>n['@id']===nodes[0].mainEntity['@id']))
  assert.equal(nodes.filter(n=>n['@type']==='CreativeWork').length,slug?1:2)
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1)
  const body=html.split('<body>')[1]
  assert.ok(body.includes('Muhammad')&&body.includes('Zeeshan'))
  console.log('OK',url)
}
