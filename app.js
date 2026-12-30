'use strict'
const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const stage = $('.viewport'), intro = $('.intro'), story = $('.story')
const sections = all('.chapter'), dots = all('.progress a'), stops = all('.stops > div')
const dialog = $('dialog[aria-labelledby="title"]')
const comparison = $('#comparison'), footer = $('#footer')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mobile = matchMedia('(max-aspect-ratio:11/10)')
const plate = $('.plate'), shade = $('.shade'), seam = $('.seam')
const studio = $('.studio'), shadow = $('.shadow')
const models = [
  {name:'UMC-750', type:'5-axis CNC mill', node:$('.machine'), width:837, feet:.43, hint:'Part, material, dimensions and monthly volume'},
  {name:'ST-20', type:'CNC turning centre', node:$('.lathe'), width:648, feet:.33, hint:'Part, bar diameter, length and batch size'},
  {name:'GM-2', type:'Gantry mill', node:$('.gantry'), width:743, feet:.207, hint:'Part dimensions, weight, material and workshop space'}
]
const clamp = t => Math.max(0, Math.min(1,t))
const mix = (a,b,t) => a + (b-a)*t
const ease = t => t*t*(3-2*t)
const ramp = (x,a,b) => ease(clamp((x-a)/(b-a)))
const pose = (x,y,s) => 'translate3d('+x+'px,'+y+'px,0) scale('+s+')'
const group = i => i < 0 ? 0 : 1 + Math.floor(i / dots.length)
const pad = i => String(i).padStart(2,'0')
let poses, offsets, h, desired = -1, displayed = -1, position = 0, frame = 0, previous = 0
let quoteModel = models[0]

// One continuous coordinate for the whole sequence. Integer positions
// are resting places. The fractional part is shared by models and lighting.
function paint(p){
  const i = Math.min(Math.floor(p), models.length-1)
  const u = p-i, a = poses[i], b = poses[i+1]
  const travel = ease(ease(u))
  const hero = i===0
  const start = Math.max(0,i-1), finish = i
  const x = mix(a.x,b.x,travel)
  const y = mix(a.y,b.y,travel) - (hero ? .032*h*Math.sin(Math.PI*u) : 0)
  const swell = 1 + .045*Math.sin(Math.PI*u)**2
  const width = mix(a.w,b.w,travel)*swell
  // The endpoints are symmetric around the centre. At x = (A + B)/2
  // both silhouettes have equal weight, even on a reversed crossing.
  const distance = (x-a.x)/(b.x-a.x)
  const blend = hero ? 0 : ramp(distance,.34,.66)
  // Pull both models out of focus together, then resolve the incoming one.
  // Compensate for their different scales so their edges soften equally.
  const softness = hero || reduced.matches ? 0 : 1-ramp(Math.abs(distance-.5),.035,.34)
  const blur = Math.min(width*.015,10)*softness
  for (let n=0;n<models.length;n++) {
    const m = models[n]
    const amount = n===start ? 1-blend : n===finish ? blend : 0
    const scale = width/m.width
    m.node.style.opacity = amount
    m.node.style.filter = amount && blur ? 'blur('+(blur/scale).toFixed(2)+'px)' : ''
    if (amount) m.node.style.transform = pose(x,y,scale)
  }
  const opening = clamp(p)
  intro.style.opacity = 1-ramp(opening,0,.26)
  intro.style.transform = 'translate3d(0,'+(-66*ramp(opening,0,.31))+'px,0)'
  plate.style.opacity = 1-ramp(opening,0,.24)
  shade.style.opacity = 1-ramp(opening,.15,.76)
  const foot = mix(models[start].feet,models[finish].feet,travel)
  const lift = Math.sin(Math.PI*u)**2
  shadow.style.transform = 'translate3d('+(x-width*.49)+'px,'+(y+(foot-.06)*width)+'px,0) scale('+(width*1.07/500)+','+(width*(.12+.043*lift)/500)+')'
  shadow.style.opacity = ramp(opening,.45,.96)*(1-.6*lift)*(1-ramp(p,2.4,2.6))
  // Both ends of the long gradient are transparent. Reset it offscreen
  // between sweeps, leaving identical pixels on either side of the join.
  const yScreens = (i%2===0 ? -1 : 1)-2*ease(u)
  seam.style.transform = 'translate3d(0,'+(yScreens*100/3)+'%,0)'
  studio.style.opacity = ramp(1-Math.abs(p-2),.25,.95)
}

function show(index){
  displayed = index
  const m = group(index)-1
  const chapter = index%dots.length
  story.inert = false
  story.classList.toggle('night',m%2===1)
  sections.forEach((s,n)=>{
    s.classList.toggle('past',n<index)
    s.classList.toggle('active',n===index)
    s.inert = n!==index
  })
  models.forEach((model,n)=>model.node.setAttribute('aria-hidden',n!==m))
  $('.caption').innerHTML = models[m].name+' <span>/</span> '+models[m].type
  $('.count b').textContent = pad(chapter+1)
  dots.forEach((dot,n)=>{
    dot.href = '#'+stops[m*dots.length+n].id
    if (n===chapter) dot.setAttribute('aria-current','step')
    else dot.removeAttribute('aria-current')
  })
  $('#prev').href = index ? '#'+stops[index-1].id : '#home'
  $('#prev').setAttribute('aria-label',!index?'Back to the hero':chapter===0?'Previous machine':'Previous chapter')
  const last = index===sections.length-1
  $('#next').href = last ? '#footer' : '#'+stops[index+1].id
  $('#next').setAttribute('aria-label',last?'Go to footer':chapter===dots.length-1?'Next machine':'Next chapter')
  stage.classList.add('arrived')
}
function hide(){
  stage.classList.remove('arrived')
  story.inert = true
  displayed = -1
  for(const section of sections) section.classList.remove('active')
}
function tick(time){
  frame = 0
  const target = group(desired)
  const distance = Math.abs(target-position)
  const dt = previous ? Math.min(time-previous,65) : 0
  previous = time
  const speed = distance>1 ? 1/580 : 1/1220
  const step = dt*speed
  if(reduced.matches || distance<=step) position = target
  else position += Math.sign(target-position)*step
  paint(position)
  if(target && Math.abs(target-position)<.20 && displayed!==desired) show(desired)
  if(position!==target) frame = requestAnimationFrame(tick)
  else {
    previous = 0
    if(!target) {
      intro.inert = false
      models.forEach((m,n)=>m.node.setAttribute('aria-hidden',n!==0))
    }
  }
}
function requestPosition(){
  let next = -1
  for(let i=0;i<offsets.length;i++) if(scrollY>=offsets[i]) next=i
  if(next===desired) return
  desired = next
  if (group(desired)!==group(displayed)) hide()
  if (next>=0) intro.inert = true
  if(!frame) frame=requestAnimationFrame(tick)
}
function layout(){
  const w = stage.clientWidth
  h = stage.clientHeight
  const phone = mobile.matches, short = phone && h<=735
  const row = h*(phone ? short ? .23:.26 : .488)
  const left = w*(phone ? .405 : .252)
  const width = phone ? Math.min(w*.719,h*(short ? .277:.347)) : Math.min(w*.425,h*.755)
  const turn = phone ? Math.min(w*.725,h*(short ? .34:.41)) : Math.min(w*.44,h*.90)
  const bridge = phone ? Math.min(w*.755,h*(short ? .48:.59)) : Math.min(w*.449,h*1.14)
  poses = [
    {x:w*(phone ? .515:.744), y:h*(phone ? .393:.462), w:phone?Math.min(w*.954,h*.635):Math.min(w*.464,h*.891)},
    {x:left, y:row, w:width},
    {x:w-left, y:row, w:turn},
    {x:left, y:row, w:bridge}
  ]
  plate.style.transform = pose(poses[0].x,poses[0].y,poses[0].w/models[0].width)
  const spacing = stops[1].getBoundingClientRect().height
  offsets = stops.map((el,i) => i ? el.getBoundingClientRect().top+scrollY-.39*spacing : 10)
  paint(position)
  requestPosition()
}
addEventListener('scroll',requestPosition,{passive:true})
addEventListener('resize',layout)
function revealFooter(){
  footer.focus({preventScroll:true})
  footer.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'})
}
$('#next').addEventListener('click',event=>{
  if(event.currentTarget.hash!=='#footer') return
  event.preventDefault()
  revealFooter()
})
addEventListener('keydown',e=>{
  if(dialog.open || comparison.open || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return
  if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','PageDown','PageUp'].includes(e.key)){
    if(desired===stops.length-1 && stage.getBoundingClientRect().top < -1) return
    e.preventDefault()
    if(e.repeat) return
    const target = desired+(['ArrowDown','ArrowRight','PageDown'].includes(e.key)?1:-1)
    if(target===stops.length) return revealFooter()
    if(target>=-1 && target<stops.length) (stops[target]||document.body).scrollIntoView()
  }
})
layout()

$('#compare-models').onclick=()=>comparison.showModal()
$('#close-comparison').onclick=()=>comparison.close()
comparison.onclick=e=>{
  if(e.target.closest('a') || (e.target===comparison && e.clientX<comparison.getBoundingClientRect().left)) comparison.close()
}

// Preview only. The active machine is carried through review and copy.
const form = $('form')
const drafts = new Map()
function review(show) {
  form.hidden=show
  $('#review').hidden=!show
  $('#title').textContent=show?'Your enquiry':'Request a quote'
  dialog.scrollTop=0
}
function chooseModel(model){
  drafts.set(quoteModel,form.elements.details.value)
  quoteModel = model
  form.elements.machine.value=String(models.indexOf(model))
  form.elements.details.value = drafts.get(quoteModel)||''
  form.elements.details.placeholder=quoteModel.hint
  dialog.querySelector('.panelhead .eyebrow').textContent='Haas '+quoteModel.name
}
form.elements.machine.onchange=()=>chooseModel(models[Number(form.elements.machine.value)])
all('[data-enquire]').forEach(el=>el.onclick=()=>{
  const general = el.hasAttribute('data-select-machine')
  if(!general && displayed<0) return
  form.elements.machine.parentElement.hidden = !general
  chooseModel(general ? quoteModel : models[group(displayed)-1])
  review(false)
  dialog.showModal()
})
$('#dismiss').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
$('.edit').onclick=()=>{review(false);form.elements.details.focus()}
form.onsubmit=e=>{
  e.preventDefault()
  const data = new FormData(form)
  $('pre').textContent=['Quote request for the Haas '+quoteModel.name,data.get('company'),data.get('email'),'',data.get('details')].join('\n')
  $('#copy').textContent='Copy enquiry'
  review(true)
  $('#copy').focus({preventScroll:true})
}
$('#copy').onclick=async()=>{
  try {await navigator.clipboard.writeText($('pre').textContent);$('#copy').textContent='Enquiry copied'}
  catch {window.getSelection().selectAllChildren($('pre'));$('#copy').textContent='Text selected - copy to clipboard'}
}
