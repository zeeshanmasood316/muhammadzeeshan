import { readFileSync, writeFileSync } from 'node:fs'

const file = path => new URL(path,import.meta.url)
const read = path => readFileSync(file(path),'utf8').replace(/^\uFEFF/, '')
const write = (path,content) => writeFileSync(file(path), content + '\n')
const sample = process.argv.includes('--sample')
const config = JSON.parse(read('identity.json'))
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
const origin = sample ? 'https://portfolio.example' : config.origin?.trim() || (productionHost && 'https://' + productionHost)
const noIndex = sample || process.env.VERCEL_ENV === 'preview'
if (!origin) throw Error('Set origin to your public HTTPS address in identity.json. Use npm run sample to test locally.')
const host = new URL(origin)
if (host.protocol !== 'https:' || host.href !== host.origin+'/' || host.username || host.password ||
    (!sample && (!host.hostname.includes('.') || /(^|\.)(example|localhost|local|test|invalid|example\.com|example\.org|example\.net)$/.test(host.hostname) || /^[\d.]+$/.test(host.hostname)))) {
  throw Error('Use a real HTTPS site origin, without a path, query or fragment.')
}
const base=host.origin+'/'
const profiles=[...new Set(config.sameAs.map(raw=>{
  const url=new URL(raw)
  if(url.protocol!=='https:'||url.origin===host.origin||url.username||url.password||url.pathname==='/'||
    ['cinefest-app.vercel.app','guddico.vercel.app','aspirepk.org','coursera.org','www.coursera.org'].includes(url.hostname))
    throw Error('Only HTTPS identity profiles belong in sameAs. Remove '+raw)
  return url.href
}))]
const name='Muhammad Zeeshan'
const alternateNames=['Zeeshan Masood','Zeeshan']
const siteName=name
const person={
  '@type':'Person','@id':base+'#person',name,url:base,
  alternateName:alternateNames,image:base+'portrait.webp',
  description:'Muhammad Zeeshan (Zeeshan Masood) is a frontend developer and UI/UX designer in Lahore, Pakistan, and an electrical engineering student at UET Lahore, New Campus.',
  jobTitle:'Frontend Developer and UI/UX Designer',
  homeLocation:{'@type':'City',name:'Lahore',containedInPlace:{'@type':'Country',name:'Pakistan'}},
  affiliation:{'@type':'CollegeOrUniversity',name:'University of Engineering and Technology, Lahore',url:'https://uet.edu.pk/'},
  knowsAbout:['Frontend development','UI/UX design','E-commerce','Python','Generative AI','Agentic AI'],
  ...(profiles.length ? {sameAs:profiles} : {})
}
const ref={'@id':person['@id']}
const website={
  '@type':'WebSite','@id':base+'#website',url:base,
  name:siteName,alternateName:['Muhammad Zeeshan Portfolio','Zeeshan Masood'],inLanguage:'en',publisher:ref
}
const projects=[
  ['cinefest','CineFest','https://cinefest-app.vercel.app/',
    'Cinema booking app with interactive seat selection, dynamic pricing and reservation management.'],
  ['guddico','guddico','https://guddico.vercel.app/',
    'Basant storefront for kite and dor sellers with order tracking and inventory management.']
].map(([slug,title,url,description])=>({
  '@type':'CreativeWork','@id':base+'#'+slug,name:title,url,description,
  image:base+slug+'.webp',contributor:ref,mainEntityOfPage:{'@id':base+'work/'+slug+'/#page'}
}))
const urls=[base,base+'work/cinefest/',base+'work/guddico/']
const meta=[
  {title:'Muhammad Zeeshan (Zeeshan Masood) | Web Developer & UI/UX Designer',description:'Muhammad Zeeshan (Zeeshan Masood) is a frontend developer, UI/UX designer and UET Lahore electrical engineering student. Explore his CineFest and GuddiCo work.',image:'share-profile.jpg',alt:'Muhammad Zeeshan portfolio portrait'},
  {title:'CineFest Cinema Booking Case Study | Muhammad Zeeshan',description:'Muhammad Zeeshan’s CineFest internship contribution at Phoenux.Design: cinema booking, seat selection, ticket pricing and screening management.',image:'share-cinefest.jpg',alt:'CineFest cinema booking interface'},
  {title:'GuddiCo E-commerce Design Case Study | Muhammad Zeeshan',description:'Muhammad Zeeshan’s GuddiCo case study: mobile storefront, booking and order tracking, and a Supabase shop dashboard for Lahore sellers.',image:'share-guddico.jpg',alt:'GuddiCo e-commerce storefront'}
]
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const profileLinks=profiles.map(url=>'<a href="'+escape(url)+'" rel="me">'+escape(new URL(url).hostname.replace(/^www\./,''))+'</a>').join(' · ')
urls.forEach((url,i)=>{
  const project=projects[i-1]
  const m=meta[i]
  const page={
    '@type':project?'WebPage':'ProfilePage','@id':url+'#page',url,
    name:m.title,description:m.description,
    primaryImageOfPage:{'@type':'ImageObject',url:base+m.image,width:1200,height:630},
    isPartOf:{'@id':website['@id']},
    mainEntity:project?{'@id':project['@id']}:ref,
    ...(project?{author:ref}:{mentions:projects.map(item=>({'@id':item['@id']}))})
  }
  const graph={'@context':'https://schema.org','@graph':[page,person,website,...(project?[project]:projects)]}
  const json=JSON.stringify(graph,null,2).replaceAll('<','\\u003c')
  const tag=(attr,key,value)=>'<meta '+attr+'="'+key+'" content="'+escape(String(value))+'">'
  const head=[
    '<link rel="canonical" href="'+url+'">',
    tag('property','og:site_name',siteName),
    tag('property','og:type',project?'article':'profile'),
    tag('property','og:title',m.title),
    tag('property','og:description',m.description),
    tag('property','og:url',url),
    tag('property','og:image',base+m.image),
    tag('property','og:image:width',1200),
    tag('property','og:image:height',630),
    tag('property','og:image:type','image/jpeg'),
    tag('property','og:image:alt',m.alt),
    tag('name','twitter:card','summary_large_image'),
    tag('name','twitter:title',m.title),
    tag('name','twitter:description',m.description),
    tag('name','twitter:image',base+m.image),
    tag('name','twitter:image:alt',m.alt),
    '<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">',
    '<script type="application/ld+json">\n'+json+'\n</script>'
  ].join('\n')
  if(!i)write('homepage-head.html',head)
  const path='site/'+url.slice(base.length)+'index.html'
  let source=read(path)
    .replace(/<link\b[^>]*rel=["']icon["'][^>]*>/gi,'')
    .replace(/<meta\b[^>]*property=["']og:site_name["'][^>]*>/gi,'')
    .replace(/(<meta\b[^>]*name=["'](?:application-name|apple-mobile-web-app-title)["']\s+content=)["'][^"']*["']/gi,(_,prefix)=>prefix+'"'+escape(siteName)+'"')
  source=source.replace(/<title>[\s\S]*?<\/title>/i,'<title>'+escape(m.title)+'</title>')
    .replace(/<meta\b[^>]*name=["']description["'][^>]*>/i,tag('name','description',m.description))
  if(!source.includes('<!-- seo:start -->'))throw Error('Missing SEO slot in '+path)
  source=source.replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/,()=>[
    '<!-- seo:start -->',noIndex?'<meta name="robots" content="noindex">':'',head,'<!-- seo:end -->'
  ].filter(Boolean).join('\n'))
  if(!i)source=source.replace(/<!-- profiles:start -->[\s\S]*?<!-- profiles:end -->/,()=>[
    '<!-- profiles:start -->',profiles.length?'<p class="networks">'+profileLinks+'</p>':'','<!-- profiles:end -->'
  ].join('\n'))
  write(path,source.replace(/^[ \t]+$/gm,'').trimEnd())
})
write('site/public/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>')
write('site/public/robots.txt',[
  'User-agent: Googlebot','User-agent: Bingbot','User-agent: OAI-SearchBot','User-agent: PerplexityBot',
  'User-agent: Claude-SearchBot','Allow: /','','User-agent: *','Allow: /','','Sitemap: '+base+'sitemap.xml'
].join('\n'))
console.log(sample?'Local example only. Pages have noindex.':'Configured '+base+' with '+profiles.length+' profile links.')
