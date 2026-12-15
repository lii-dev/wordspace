
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const KEY='wordspace_cet_v1', SAMPLE=`Part III Reading Comprehension\nSection C\nPassage One\nUrban green spaces\nHow can we address the needs of residents? A new park is only the tip of the iceberg.
As cities continue to grow, public parks and community gardens have become essential parts of urban life. Researchers have found that access to green spaces can improve both physical and mental health. Even a short walk beneath trees may reduce stress and help people concentrate.
However, the benefits of urban nature are not shared equally. In many cities, low-income neighborhoods have fewer parks and less tree cover. This disparity can affect residents' health and quality of life. City planners should therefore consider accessibility when designing new green spaces.
A successful park is more than a collection of plants. It should be safe, welcoming, and easy to reach by public transport. When local residents participate in planning, the space is more likely to reflect their needs. Community involvement can also strengthen social connections and encourage people to care for their neighborhood.
Green spaces cannot solve every challenge a city faces, but thoughtful investment in parks can make urban communities healthier and more resilient.\n\n1. What can improve access to parks?\nA) Public transport.   B) Higher prices.\n\n参考答案与解析\n1. A　公共交通能让居民更方便地到达公园。`
let data={words:[],reviews:[],streak:0,lastDay:''}
try { Object.assign(data,JSON.parse(localStorage.getItem(KEY)||'{}')) } catch {}
let textContent='',pendingWord='',reviewQueue=[],reviewIndex=0,reviewMode='flash',revealed=false,readerParts={question:'',answer:''},activeReaderPart='question'
let currentPaper=null,saveTimer
let scope='due',wrongThisRound=new Set(),initialCount=0
function migrate(){
  data.papers??=[]
  data.goal??=20
  const last=new Map(data.reviews.map(r=>[normalize(r.word),r.known]))
  for(const w of data.words){
    w.missed??=last.get(normalize(w.word))===false
    w.sources??=[]
  }
}
function persist(){
  clearTimeout(saveTimer)
  try{
    localStorage.setItem(KEY,JSON.stringify(data))
    $('#storageWarning').hidden=true
    return true
  }catch{
    $('#storageWarning').hidden=false
    return false
  }
}
function save(){persist();update()}
function day(time=Date.now()){return new Date(time).toLocaleDateString('sv-SE')}
function due(w){return !w.next||Date.parse(w.next)<=Date.now()}
function register(text,title){
  const found=data.papers.find(p=>p.text===text)
  if(found)return found
  const name=title==='粘贴的文章'?text.split('\n')[0].trim().slice(0,52)||title:title
  const entry={id:crypto.randomUUID(),text,name,progress:0,offsets:{}}
  data.papers.unshift(entry)
  return entry
}
function remember(){
  if(!currentPaper||reader.hidden)return
  currentPaper.part=activeReaderPart
  currentPaper.split=readerParts.answer?textContent.length-readerParts.answer.length:0
  offsets[activeReaderPart]=scrollPane.scrollTop
  currentPaper.offsets=offsets
  const height=scrollPane.scrollHeight-scrollPane.clientHeight
  if(activeReaderPart==='question')currentPaper.progress=height>0?Math.round(100*scrollPane.scrollTop/height):100
  clearTimeout(saveTimer)
  saveTimer=setTimeout(persist,400)
}
function flush(){if(!reader.hidden){remember();persist()}}
window.addEventListener('pagehide',flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else update()})
function listPapers(host,items,manage){
  host.replaceChildren()
  if(!items.length){
    host.innerHTML='<div class="card empty">还没有试卷。导入文件或打开示例，阅读位置会自动保存在这里。<button class="text-button" onclick="go(\'import\')">去导入 →</button></div>'
    return
  }
  for(const p of items){
    const row=document.createElement('div')
    const count=data.words.filter(w=>w.sources.includes(p.id)).length
    row.className='card paperRow'
    row.innerHTML='<div class="paperMeta"><strong>'+esc(p.name)+'</strong><div class="notice">'+(p.part==='answer'?'上次看至答案':'正文进度 '+p.progress+'%')+' · '+count+' 个词 · '+new Date(p.opened).toLocaleDateString()+'</div><div class="bar"><i></i></div></div><div class="toolbar"></div>'
    row.querySelector('i').style.width=p.progress+'%'
    function action(label,callback,style='text-button'){
      const btn=document.createElement('button')
      btn.className=style
      btn.textContent=label
      btn.onclick=callback
      row.lastChild.append(btn)
    }
    action('继续阅读',()=>showText(p.text,p.name),'secondary resumePaper')
    if(count)action('复习本卷',()=>practice('all',p.id))
    if(manage){
      action('改名',()=>{
        const name=prompt('试卷名称',p.name)?.trim()
        if(name){p.name=name;save()}
      })
      action('删除',()=>{
        if(!confirm('删除《'+p.name+'》及阅读位置？已收藏的词和原句会保留。'))return
        data.papers=data.papers.filter(item=>item!==p)
        for(const w of data.words)w.sources=w.sources.filter(id=>id!==p.id)
        if(currentPaper===p){currentPaper=null;textContent='';$('#resume').hidden=true}
        save()
      })
    }
    host.append(row)
  }
}
function update(){
  showWallet()
  const pending=data.words.filter(due).length
  const missed=data.words.filter(w=>w.missed).length
  const dates=new Map()
  for(const r of data.reviews){
    const key=day(r.time)
    if(!dates.has(key))dates.set(key,new Set())
    dates.get(key).add(normalize(r.word))
  }
  const d=new Date()
  let streak=0
  if(!dates.has(day()))d.setDate(d.getDate()-1)
  while(dates.has(day(d))){streak++;d.setDate(d.getDate()-1)}
  $('#statStreak').textContent=streak+' 天'
  $('#statKnown').textContent=missed
  $('#statWords').textContent=data.words.length
  $('#statDue').textContent=pending
  const first=!data.words.length
  $('.hero h2').textContent=first?'从一份试卷开始':pending?'今天有 '+pending+' 个词待复习':'今天的复习已完成'
  $('#heroText').textContent=first?'点选生词，收藏时一起保存原句。':missed?'还有 '+missed+' 个错词需要巩固。':'练练真题填空，看看能否在原句里写出这个词。'
  const button=$('.hero button')
  button.textContent=first?'导入试卷 →':pending?'开始今日复习 →':missed?'错词强化 →':'自由复习 →'
  button.onclick=()=>first?go('import'):practice(pending?'due':missed?'miss':'all')
  const goal=data.goal
  const done=dates.get(day())?.size||0
  $('#weekLabel').textContent=done+' / '+goal
  $('#weekBar').style.width=Math.min(100,100*done/goal)+'%'
  const pct=Math.round(100*data.words.filter(w=>w.level>=4&&!w.missed).length/Math.max(data.words.length,1))
  $('#masterLabel').textContent=pct+'%'
  $('#masterBar').style.width=pct+'%'
  const bars=[]
  for(let i=6;i>=0;i--){
    const date=new Date()
    date.setDate(date.getDate()-i)
    const count=dates.get(day(date))?.size||0
    bars.push('<div><b>'+count+'</b><span><i style="height:'+Math.min(100,100*count/goal)+'%"></i></span>'+(i?date.getMonth()+1+'/'+date.getDate():'今天')+'</div>')
  }
  $('#recentWords').innerHTML=bars.join('')
  data.papers.sort((a,b)=>b.opened-a.opened)
  listPapers($('#latest'),data.papers.slice(0,2),false)
  listPapers($('#libraryList'),data.papers,true)
  const select=$('#paperScope'),prev=select.value
  select.replaceChildren(new Option('全部试卷',''))
  for(const p of data.papers)select.add(new Option(p.name,p.id))
  if(data.papers.some(p=>p.id===prev))select.value=prev
  renderWords()
  refreshPractice()
}
function setGoal(){
  const n=prompt('每天练习多少个不同的词？',data.goal)
  if(n===null)return
  if(!Number.isInteger(+n)||+n<1||+n>10000)return alert('请输入 1 至 10000 的整数。')
  data.goal=+n
  save()
}
function download(name,body,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function backup(){
  flush()
  download('词间-'+day()+'.json',JSON.stringify({format:'wordspace-2',data}),'application/json')
}
$('#restore').onchange=async e=>{
  const f=e.target.files[0]
  e.target.value=''
  if(!f)return
  const status=$('#backupStatus')
  try{
    const parsed=JSON.parse(await f.text()),next=parsed.data
    const str=x=>typeof x==='string'
    if(parsed.format!=='wordspace-2'||!Array.isArray(next.words)||!Array.isArray(next.reviews)||!Array.isArray(next.papers)||
      next.words.some(w=>!str(w.word)||!w.word.trim()||!Number.isInteger(w.level)||w.level<0||w.level>5||!Array.isArray(w.sources)||!str(w.meaning??'')||!str(w.example??''))||
      next.papers.some(p=>!str(p.text)||!str(p.name)||!str(p.id)||!Number.isFinite(p.opened)||!Number.isFinite(p.progress)||!p.offsets||typeof p.offsets!=='object')||
      next.reviews.some(r=>!str(r.word)||!Number.isFinite(r.time)||typeof r.known!=='boolean')||!Number.isInteger(next.goal)||next.goal<1)throw Error()
    if(!confirm('恢复 '+next.papers.length+' 份试卷、'+next.words.length+' 个词、'+next.reviews.length+' 条复习记录？这会替换当前学习数据。'))return
    const previous=data
    data=next
    if(!persist()){data=previous;status.textContent='空间不足，原数据已保留。';return}
    currentPaper=null
    textContent=''
    $('#resume').hidden=true
    $('#pasteText').value=''
    update()
    status.textContent='已恢复 '+data.papers.length+' 份试卷和 '+data.words.length+' 个词。'
  }catch{status.textContent='备份格式有误，请选择词间导出的完整 JSON 备份。'}
}
function exportList(anki){
  const csv=v=>'"'+(/^\s*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'
  const lines=data.words.map(w=>{
    const cells=[w.word,w.meaning||'',w.example||'']
    return anki?[cells[0],cells.slice(1).join(' / ')].map(v=>v.replace(/\s+/g,' ')).join('\t'):cells.map(csv).join(',')
  })
  if(anki)download('词间-Anki.txt','#separator:tab\n#html:false\n'+lines.join('\n'),'text/plain')
  else download('词间-词本.csv','\uFEFF单词,释义,原句\r\n'+lines.join('\r\n'),'text/csv;charset=utf-8')
}
function practice(group,id=''){
  scope=group
  $('#paperScope').value=id
  go('review')
}
function selectedWords(){
  const id=$('#paperScope').value
  return data.words.filter(w=>(!id||w.sources.includes(id))&&(scope==='all'||(scope==='due'?due(w):w.missed)))
}
function refreshPractice(){
  const list=selectedWords()
  for(const b of $$('#scopes button'))b.setAttribute('aria-pressed',String(b.dataset.scope===scope))
  $('#reviewCount').textContent=list.length?'本次可练 '+list.length+' 个词，选择练习方式。':scope==='due'?'当前没有到期词，可切换到自由复习。':scope==='miss'?'当前没有需要巩固的错词。':'先在试卷里收藏一些词。'
  for(const b of $$('#reviewStart .review-actions button'))b.disabled=!list.length
}
$('#paperScope').onchange=refreshPractice
for(const b of $$('#scopes button'))b.onclick=()=>{scope=b.dataset.scope;refreshPractice()}
function clozeFor(w){
  const safe=w.word.trim().replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/['’]/g,"['’]").replace(/\s+/g,'\\s+')
  const pattern=new RegExp('(?<![a-z])'+safe+'(?![a-z])','gi')
  const source=w.example?.replace(pattern,'________')
  if(source&&source!==w.example&&/[a-z]{2}/i.test(source))return {text:source,label:'收藏原句'}
  for(const id of recentFor(w.word)){
    const [label,text]=recentRows[id]
    const result=text.replace(pattern,'________')
    if(result!==text)return {text:result,label}
  }
}
function speak(term){
  if(!window.speechSynthesis)return alert('当前浏览器不支持英语朗读。')
  speechSynthesis.cancel()
  const utterance=new SpeechSynthesisUtterance(term)
  utterance.lang='en-US'
  utterance.rate=.86
  utterance.onerror=e=>{
    if(!['interrupted','canceled'].includes(e.error))alert('朗读失败，请检查设备的英语语音包。')
  }
  speechSynthesis.speak(utterance)
}
function startReview(mode){
  let list=selectedWords()
  if(mode==='cloze')list=list.filter(clozeFor)
  if(mode==='quiz'&&new Set(data.words.map(w=>w.meaning||lookup(w.word).meaning).filter(Boolean)).size<2)return alert('选择练习需要至少两个不同的释义。')
  if(['write','quiz'].includes(mode))list=list.filter(w=>w.meaning||lookup(w.word).meaning)
  if(!list.length){$('#reviewCount').textContent=mode==='cloze'?'当前词条没有匹配的原句，请选择其他练习。':'请在词本补充释义。';return}
  reviewMode=mode
  reviewQueue=list.slice()
  initialCount=list.length
  wrongThisRound.clear()
  reviewIndex=0
  revealed=false
  $('#reviewStart').style.display='none'
  $('#reviewCard').style.display='block'
  renderCard()
}
function grade(known,confidence='normal'){
  const w=reviewQueue[reviewIndex]
  if(!w)return
  const now=Date.now()
  const wasMissed=w.missed
  if(!known){
    wrongThisRound.add(w.word)
    w.missed=true
    w.correctRun=0
    w.level=Math.max(0,w.level-1)
  }else if(w.missed){
    w.correctRun=(w.correctRun||0)+1
    w.missed=w.correctRun<2
  }
  if(w.missed){
    w.next=new Date(now+(confidence==='uncertain'?30:5)*60000).toISOString()
    reviewQueue.splice(Math.min(reviewIndex+3,reviewQueue.length),0,w)
  }else if(due(w)||wasMissed){
    w.level=Math.min(5,w.level+(confidence==='easy'?2:1))
    w.next=new Date(now+[1,1,4,7,14,30][w.level]*86400000).toISOString()
  }
  data.reviews.push({word:w.word,time:now,known,mode:reviewMode})
  reviewRewards(w,wasMissed)
  reviewIndex++
  revealed=false
  save()
  renderCard()
  window.scrollTo(0,0)
}
function endReview(){
  window.speechSynthesis?.cancel()
  $('#reviewCard').style.display='none'
  $('#reviewStart').style.display='block'
  update()
}

function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function go(id){if(id==='archive')renderArchive();closeDict();endReview();$$('.page').forEach(p=>p.classList.toggle('active',p.id===id));$$('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===id));$('#crumb').textContent=({home:'首页',library:'试卷库',archive:'真题例句',import:'导入试卷',words:'我的词本',review:'记忆训练'})[id];if(id==='words')renderWords();if(id==='review')update();window.scrollTo(0,0)}
$$('.nav button').forEach(b=>b.onclick=()=>go(b.dataset.page))
function usePasted(){const t=$('#pasteText').value.trim();if(!t)return alert('请先粘贴文章内容。');importId++;showText(t,'粘贴的文章')}
function loadSample(){$('#pasteText').value=SAMPLE;usePasted()}
function splitAnswer(t){const lines=t.split(/\r?\n/);const heading=/^\s*(?:(?:参考|试题|标准|正确)?答案(?:与解析|及解析|解析)?|答案解析|answer\s*key|answers|answers?\s*(?:and\s*)?explanations?|key\s+to\s+(?:the\s+)?(?:test|questions))\s*[:：]?\s*$/i;const i=lines.findIndex((line,i)=>i>0 && heading.test(line.replace(/[【】#*]/g,"").replace(/(?<=[一-龥])\s+(?=[一-龥])/g,"")));if(i<0)return{question:t,answer:''};return{question:lines.slice(0,i).join('\n').trim(),answer:lines.slice(i).join('\n').trim()}}
const examLists=window.senseDataStore
const names={n:'名词',v:'动词',vt:'及物动词',vi:'不及物动词',adj:'形容词',a:'形容词',adv:'副词',ad:'副词',prep:'介词',conj:'连词',num:'数词',art:'冠词',pron:'代词',int:'感叹词',aux:'助动词',abbr:'缩写'}
function senseGroups(term){
  const key=normalize(term)
  const base=own(forms,key)||key.replace(/'s$/,'')
  const result=[]
  for(const k of new Set([key,base])){
    const groups=own(examLists,k)
    if(!groups)continue
    for(const [pos,rows] of Object.entries(groups)){
      if(!rows.length)continue
      result.push({pos,rows,lemma:k===key?'':k})
    }
  }
  return result
}
function fullGloss(term){
  return senseGroups(term).map(({pos,rows,lemma})=>(lemma?lemma+' ':'')+pos+'. '+rows.map(row=>row[1]).join('；')).join('\n')
}
function sensePanel(term,gloss,existing){
  const groups=senseGroups(term)
  if(!groups.length)return esc(gloss||'本地词库暂无释义')
  const html=groups.map(({pos,rows,lemma})=>{
    const label=pos.split('&').map(p=>own(names,p)||p).join(' / ')
    const entries=rows.map(([level,senses])=>'<small>'+esc(level)+'词库</small>'+esc(senses)).join('')
    return '<div class="senseRow"><b>'+esc(pos)+'.<br>'+esc(label)+'</b><div>'+(lemma?'<strong>原形 '+esc(lemma)+'</strong>':'')+entries+'</div></div>'
  }).join('')
  const saved=existing?.meaning&&existing.meaning!==fullGloss(term)?'<div class="kicker">词本释义</div>'+esc(existing.meaning):''
  return html+saved
}

const [vocab,forms,phrases]=window.lexStore
const reader=$('#reader'),paper=$('#paper'),scrollPane=$('#readingScroll')
const normalize=s=>s.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim()
const own=(obj,k)=>Object.hasOwn(obj,k)?obj[k]:undefined
Object.assign(phrases,{
 'the tip of the iceberg':'冰山一角，问题显露出来的一小部分',
 'break the ice':'打破僵局，活跃气氛','a piece of cake':'轻而易举的事',
 'under the weather':'身体不适','on the same page':'意见一致，理解相同',
 'once in a blue moon':'极少，难得一次','hit the nail on the head':'一针见血',
 'spill the beans':'泄露秘密','cost an arm and a leg':'贵得离谱',
 'beat around the bush':'拐弯抹角','when pigs fly':'根本不可能',
 'take part in':'参加，参与','take into account':'考虑到，把……纳入考虑',
 'take for granted':'认为……理所当然','by and large':'总的来说',
 'in the light of':'鉴于，根据','in light of':'鉴于，根据','address a problem':'处理问题',
 'where there is a will there is a way':'有志者事竟成','better late than never':'迟做总比不做好',
 'actions speak louder than words':'行动胜于言辞','every cloud has a silver lining':'黑暗中总有一线希望',
 'practice makes perfect':'熟能生巧','a blessing in disguise':'因祸得福',
 'out of the blue':'出乎意料地','in the long run':'从长远来看','public transport':'公共交通',
 'green spaces':'绿地','access to':'使用或接触……的机会或权利'
})
vocab.address[1]='n. 地址；演讲\nv. 处理，应对；向……讲话；在信封上写地址'
vocab.resilient[1]='adj. 适应力强的；有韧性的；能迅速恢复的'
const exam={
  address:[2006,'v. 设法满足需求，处理问题','address the many needs of the homeless'],
  figure:[2006,'n. 数字，数值','the figure may vary'],
  drive:[2006,'v. 迫使离开，赶走','drive away the young people'],
  cover:[2006,'v. 支付，足以抵付','cover the spending'],
  hold:[2006,'v. 认为，主张','other researchers hold that'],
  suit:[2006,'n. 诉讼，官司','suit charges that the casino'],
  charge:[2006,'v. 委以任务，责成','charged with the task'],
  present:[2006,'v. 提交，出示','present medical/psychological information'],
  account:[2006,'n. 重要性，价值','of no account'],
  'take into account':[2006,'考虑到','efforts must take into account'],
  'in the light of':[2006,'根据，鉴于','in the light of the factual and moral information'],
  conduct:[1980,'v. 传导','Wood does not conduct electricity'],
  plant:[1980,'n. 工厂','chemical plant'],
  sound:[1980,'adj. 可靠的，有根据的','a sound conclusion'],
  raise:[2004,'n. 加薪','negotiating for a raise'],
  school:[1994,'n. 学派，流派','the new school of scientists'],
  'in the long run':[1994,'从长远来看','prove easier in the long run'],
  light:[1981,'adj. 轻松的，轻柔的','light music']
}
const recentRows=window.recentDataStore
const examNames=['四级','六级','英语一','英语二']
const years=Array.from({length:10},(_,i)=>String(2026-i))
const sources=['cet-words-data.js','words-data.js']
const byToken=new Map()
const contexts=[
 ['address','needs to be addressed','v. 需要处理、解决'],
 ['address','address inequity','v. 应对，着手解决'],
 ['address','problems had not been addressed','v. 处理问题'],
 ['address','mail addressed','v. 写明收件地址，寄往'],
 ['cover','forest cover','n. 森林覆盖'],
 ['cover','covering the use','v. 涉及，涵盖'],
 ['cover','cover their costs','v. 支付，抵偿'],
 ['cover','cover multiple domains','v. 涵盖多个领域'],
 ['issue','moral issues','n. 议题，问题'],
 ['issue','issue heat warnings','v. 发布预警'],
 ['issue','flood of issues','n. 问题'],
 ['plant','plants and animals','n. 植物'],
 ['plant','planting trees','v. 种植'],
 ['figure','in figures','n. 数字，数据'],
 ['figure','figure out','v. 弄清楚'],
 ['figure out','figure out','动词短语 · 弄清楚'],
 ['sound','sound surprising','系动词 · 听起来'],
 ['sound','sounding monotonous','系动词 · 听起来'],
 ['sound','string sounds','n. 声音'],
 ['charge','discrimination charge','n. 指控'],
 ['charge','outstanding charges','n. 尚未付清的费用'],
 ['raise','raise awareness','v. 提高意识'],
 ['raise','raise as much money','v. 筹集'],
 ['raise','raise immense challenges','v. 带来，引发'],
 ['present','presents a delicate balance','v. 呈现'],
 ['present','fully present','adj. 全神贯注的'],
 ['hold','hold different views','v. 持有观点'],
 ['hold','taken hold','动词短语 · 扎根，开始产生影响'],
 ['suit','good suit','n. 西装，套装'],
 ['drive','drive foot traffic','v. 带动客流'],
 ['drive','drive defensively','v. 驾驶'],
 ['conduct','conduct an independent review','v. 开展，进行'],
 ['conduct','criminal conducts','n. 行为'],
 ['account','into account','短语 · 把……考虑在内'],
 ['take into account','take into account','动词短语 · 将……考虑在内'],
 ['object','object identification','n. 物体，目标'],
 ['question','question their abilities','v. 对……产生怀疑'],
 ['book','business book','n. 书籍'],
 ['large','by and large','短语 · 总体而言'],
 ['by and large','by and large','副词短语 · 总体而言'],
 ['take','take aging research as','v. 把……视作']
]
const examTokens=s=>normalize(s).match(/[a-z]+(?:['-][a-z]+)*/g)||[]
function examRoot(token){
  if(token.endsWith('ed')&&own(vocab,token.slice(0,-2)))return token.slice(0,-2)
  return own(forms,token)||token
}
let indexed=0
function buildIndex(limit){
  const end=Math.min(recentRows.length,indexed+limit)
  while(indexed<end){
    const keys=new Set()
    for(const token of examTokens(recentRows[indexed][1])){
      const clean=token.replace(/'s$/,'')
      keys.add(clean)
      keys.add(examRoot(clean))
      if(own(forms,clean))keys.add(forms[clean])
    }
    for(const key of keys){
      if(!byToken.has(key))byToken.set(key,[])
      byToken.get(key).push(indexed)
    }
    indexed++
  }
}
function warmup(){
  buildIndex(240)
  if(indexed<recentRows.length)setTimeout(warmup,12)
}
setTimeout(warmup,300)
function recentFor(term){
  buildIndex(recentRows.length)
  const tokens=examTokens(term)
  if(!tokens.length)return []
  const stem=examRoot(tokens[0])
  const possible=[...new Set([...(byToken.get(tokens[0])||[]),...(byToken.get(stem)||[])])].sort((a,b)=>a-b)
  if(tokens.length===1)return possible
  return possible.filter(i=>{
    const text=examTokens(recentRows[i][1])
    return text.some((token,j)=>(token===tokens[0]||own(forms,token)===stem)&&tokens.slice(1).every((part,n)=>part===text[j+1+n]))
  })
}
function recentPanel(term,all=false){
  if(!all&&indexed<recentRows.length)return '<div class="recentPanel pending" data-term="'+esc(term)+'"></div>'
  const ids=all?recentRows.map((_,i)=>i):recentFor(term)
  if(!ids.length)return '<p class="notice">近十年例句库暂无匹配片段。</p>'
  const labels=ids.map(i=>recentRows[i][0])
  const options=items=>items.map(x=>'<option>'+esc(x)+'</option>').join('')
  const exams=examNames.filter(x=>labels.some(y=>y.startsWith(x+' ')))
  const dates=years.filter(x=>labels.some(y=>y.includes(x)))
  return '<section class="recentPanel" data-term="'+esc(term)+'"><div class="recentBar"><b>近十年真题</b><select aria-label="考试类别"><option value="">全部考试</option>'+options(exams)+'</select><select aria-label="考试年份"><option value="">全部年份</option>'+options(dates)+'</select></div><div class="recentList"></div><button type="button" class="text-button nextExamples">查看更多 ↓</button></section>'
}
function meaningBlock(term,meaning,specific){
  const lines=meaning.split('\n').map(line=>line.trim()).filter(Boolean)
  const render=line=>'<span class="meaningText">'+esc(line)+'</span>'
  const label=specific?'本句义':'词典参考义'
  const more=lines.length>2?'<details><summary>其余义项</summary>'+lines.slice(2).map(render).join('')+'</details>':''
  return '<div class="meaningBlock'+(specific?' contextual':'')+'"><div class="meaningHead"><span>'+label+'</span><b>'+esc(term)+'</b></div>'+lines.slice(0,2).map(render).join('')+more+'</div>'
}
function markedText(text,term){
  const wanted=examTokens(term)
  const words=[...text.matchAll(/[a-z]+(?:['’-][a-z]+)*/gi)]
  let html='',offset=0
  if(!wanted.length)return esc(text)
  for(let j=0;j<words.length;j++){
    const start=words[j].index
    const first=normalize(words[j][0]).replace(/'s$/,'')
    if(first!==wanted[0]&&examRoot(first)!==examRoot(wanted[0])&&own(forms,first)!==wanted[0])continue
    if(!wanted.slice(1).every((part,n)=>words[j+1+n]&&normalize(words[j+1+n][0])===part))continue
    j+=wanted.length-1
    const end=words[j].index+words[j][0].length
    html+=esc(text.slice(offset,start))+'<mark>'+esc(text.slice(start,end))+'</mark>'
    offset=end
  }
  return html+esc(text.slice(offset))
}
function exampleCard(index,query){
  const [label,snippet,source,headword,line,original,definition]=recentRows[index]
  const lower=normalize(snippet)
  const key=normalize(query||headword)
  const root=examRoot(key)
  const sense=contexts.find(([word,part])=>(word===key||word===root)&&lower.includes(part))
  const meaning=sense?.[2]||lookup(key).meaning||(key===headword?definition:'')||lookup(root).meaning||'本地词典暂无该表达的中文释义'
  const [exam,date]=label.split(' ')
  const [year,month]=date.split('.')
  const title=year+' 年'+(month?' '+Number(month)+' 月':'')+' · '+exam.replace('英语','考研英语')
  const link='https://github.com/xiangjiawei1234-prog/kaoyan-english/blob/main/js/'+sources[source]+'#L'+line
  const details=(original?'<div class="originalQuote">'+markedText(original,key)+'</div>':'')+
    '<div class="sourceInfo">真题词书 · '+esc(title)+' · 收录词条 '+esc(headword)+'</div>'+
    '<a target="_blank" rel="noopener noreferrer" href="'+link+'">在 GitHub 查看词库记录（第 '+line+' 行）↗</a>'
  return '<article><div class="examStamp">'+esc(title)+'</div><p>'+markedText(snippet,key)+'</p>'+
    meaningBlock(sense?.[0]||key,meaning,!!sense)+
    '<details class="exampleSource"><summary>'+(original?'展开原句与出处':'查看出处')+'</summary>'+details+'</details></article>'
}

function fillRecent(panel,append=false){
  const term=panel.dataset.term
  const [type,year]=[...panel.querySelectorAll('select')].map(x=>x.value)
  const list=panel.querySelector('.recentList')
  const examples=term?recentFor(term):recentRows.map((_,i)=>i)
  const matched=examples.filter(i=>{
    const [name,date]=recentRows[i][0].split(' ')
    return (!type||type===name)&&(!year||date.startsWith(year))
  })
  if(!append){
    list.innerHTML='<small>'+matched.length+' 条匹配片段</small>'
  }
  const from=list.querySelectorAll('article').length
  const pageSize=term?3:8
  for(const i of matched.slice(from,from+pageSize)){
    list.insertAdjacentHTML('beforeend',exampleCard(i,term))
  }
  panel.querySelector('.nextExamples').hidden=from+pageSize>=matched.length
}
function bindRecent(node){
  for(const p of node.querySelectorAll('.recentPanel.pending')){
    buildIndex(recentRows.length)
    p.outerHTML=recentPanel(p.dataset.term)
  }
  for(const panel of node.querySelectorAll('.recentPanel')){
    panel.onchange=()=>fillRecent(panel)
    panel.querySelector('.nextExamples').onclick=()=>fillRecent(panel,true)
    fillRecent(panel)
  }
}
function renderArchive(){
  const term=$('#archiveSearch').value.trim()
  $('#archiveBody').innerHTML=recentPanel(term,!term)
  bindRecent($('#archiveBody'))
}
$('#archiveSearch').oninput=renderArchive


function lookup(term){
  const key=normalize(term).replace(/[,，]/g,'')
  const base=own(forms,key)||key.replace(/'s$/,'')
  const entry=own(vocab,key)||own(vocab,base)
  const phrase=own(phrases,key)
  return {base,meaning:phrase||fullGloss(key)||entry?.[1]||'',phonetic:entry?.[0]||''}
}
function evidence(term){return '<details><summary>查看真题例句</summary>'+recentPanel(term)+olderExample(term)+'</details>'}
function olderExample(term){
  const info=own(exam,normalize(term))||own(exam,lookup(term).base)
  if(!info)return ''
  const [year,meaning,snippet]=info
  return '<div class="evidence pastExample"><b>'+year+' 年考研英语 · 早期例句</b><q>'+esc(snippet)+'</q>'+meaningBlock(term,meaning,true)+'<details class="exampleSource"><summary>查看出处</summary><a href="https://github.com/YSMull/words-statistics/blob/master/data/'+(year-1980)+'.txt" target="_blank" rel="noopener noreferrer">在 GitHub 查看 '+year+' 年试卷文本 ↗</a></details></div>'
}
let visibleTerms=[],docTitle='',offsets={},selectedText='',translateObserver
function continueCurrent(){if(currentPaper)showText(currentPaper.text,currentPaper.name)}
function enterReader(){
  reader.hidden=false
  document.body.classList.add('reading')
  $('#resume').hidden=false
  $('#total').textContent=data.words.length
  updateProgress()
}
function exitReader(){
  flush();update()
  closeDict()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  reader.hidden=true
  document.body.classList.remove('reading')
  stopTranslations()
  reader.classList.remove('bilingual')
  syncTranslate()
}
async function toggleFull(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await reader.requestFullscreen()
  }catch{$('#readerTip').textContent='当前浏览器仅支持窗口阅读，可按 F11 进入全屏。'}
}
document.onfullscreenchange=()=>$('#full').textContent=document.fullscreenElement?'退出全屏':'全屏'
if(!document.fullscreenEnabled)$('#full').hidden=true
function showText(t,title){
  closeDict()
  setContents(!narrow.matches)
  textContent=t.replace(/\r\n?/g,'\n')
  currentPaper=register(textContent,title)
  currentPaper.opened=Date.now()
  $('#finishReading').textContent=currentPaper.finished?'已完成阅读 ✓':'标记为已读完'
  $('#finishReading').disabled=!!currentPaper.finished
  const split=currentPaper.split
  readerParts=split===undefined?splitAnswer(textContent):{question:split?textContent.slice(0,split):textContent,answer:split?textContent.slice(split):''}
  docTitle=currentPaper.name
  $('#docTitle').textContent=docTitle
  $('#fileStatus').classList.remove('error')
  $('#fileStatus').textContent='已载入 '+docTitle+' · '+t.length+' 字符'
  offsets=currentPaper.offsets
  activeReaderPart=currentPaper.part==='answer'&&readerParts.answer?'answer':'question'
  const previous={...offsets}
  enterReader()
  offsets=previous
  renderPart()
  save()
}
function manualSplit(){
  const marker=prompt('输入答案部分开头的一小段文字，将以最后一次出现的位置为界。')
  if(!marker?.trim())return
  const i=textContent.toLowerCase().lastIndexOf(marker.trim().toLowerCase())
  if(i<=0)return alert('找不到有效分界，请改用更完整的答案标题。')
  readerParts={question:textContent.slice(0,i),answer:textContent.slice(i)}
  offsets={}
  activeReaderPart='question'
  renderPart()
}
function mergeParts(){
  readerParts={question:textContent,answer:''}
  activeReaderPart='question'
  offsets={}
  renderPart()
}
function showReaderPart(part){
  offsets[activeReaderPart]=scrollPane.scrollTop
  activeReaderPart=part
  renderPart()
}
function renderPart(){
  closeDict()
  stopTranslations()
  const split=!!readerParts.answer
  $('#readerTabs').hidden=$('#merge').hidden=!split
  $$('#readerTabs button').forEach((btn,i)=>btn.classList.toggle('selected',i===Number(activeReaderPart==='answer')))
  $('#answerNotice').textContent=split?'试题和答案已分开':'当前展示全文'
  visibleTerms=[]
  const saved=new Set(data.words.map(w=>normalize(w.word)))
  const lines=readingLines(readerParts[activeReaderPart])
  paper.innerHTML=lines.map((line,i)=>{
    const tokens=[...line.matchAll(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g)]
    const keys=tokens.map(t=>normalize(t[0]))
    let end=0,html=''
    for(let j=0;j<tokens.length;j++){
      const token=tokens[j],start=token.index
      let chunk=''
      for(let k=j;k<Math.min(j+11,tokens.length);k++){
        if(k>j&&!/^[\s,，]+$/.test(line.slice(tokens[k-1].index+tokens[k-1][0].length,tokens[k].index)))break
        chunk+=(k===j?'':' ')+keys[k]
        if(saved.has(chunk))for(let n=j;n<=k;n++)tokens[n].saved=true
        if(k===j)continue
        const canonical=own(forms,keys[j])
        const variant=canonical&&canonical+chunk.slice(keys[j].length)
        const found=own(phrases,chunk)?chunk:variant&&own(phrases,variant)?variant:null
        if(found)for(let n=j;n<=k;n++){
          if(!tokens[n].phrase||found.length>tokens[n].phrase.length)tokens[n].phrase=found
        }
      }
      const id=visibleTerms.push({term:token[0],phrase:token.phrase,line:i,start})-1
      html+=esc(line.slice(end,start))+'<span class="word'+(token.phrase?' match':'')+(token.saved?' saved':'')+'" data-id="'+id+'">'+esc(token[0])+'</span>'
      end=start+token[0].length
    }
    return '<div class="pair"><div class="en">'+html+esc(line.slice(end))+'</div><div class="zh" data-line="'+i+'"></div></div>'
  }).join('')
  const statuses=new Map(data.words.map(w=>[normalize(w.word),w.missed?'mistake':w.level>=4?'mastered':'']))
  for(const el of paper.querySelectorAll('.saved')){
    const status=statuses.get(normalize(el.textContent))
    if(status)el.classList.add(status)
  }
  arrangeReading(lines)
  scrollPane.scrollTop=offsets[activeReaderPart]||0
  updateProgress()
  if(reader.classList.contains('bilingual'))startTranslations()
}
function updateProgress(){
  trackContents()
  remember()
  $('#readProgress').style.width=100*(scrollPane.scrollTop+scrollPane.clientHeight)/Math.max(1,scrollPane.scrollHeight)+'%'
}
scrollPane.onscroll=updateProgress
function readSelection(){
  const sel=getSelection()
  if(!sel.rangeCount||sel.isCollapsed||!paper.contains(sel.anchorNode)||!paper.contains(sel.focusNode))return ''
  if(!sel.anchorNode.parentElement?.closest('.en')||!sel.focusNode.parentElement?.closest('.en'))return ''
  const phrase=sel.toString().trim().replace(/\s+/g,' ').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g,'')
  return phrase.length<=220&&phrase.includes(' ')?phrase:''
}
document.onselectionchange=()=>{
  selectedText=readSelection()
  $('#selectionButton').hidden=!selectedText||!!$('.dict')
}
$('#selectionButton').onpointerdown=e=>e.preventDefault()
$('#selectionButton').onclick=()=>{if(selectedText)openDict(selectedText,$('#selectionButton'),selectedText)}
paper.onmouseup=e=>{
  const phrase=readSelection()
  if(phrase)openDict(phrase,e.target,phrase)
}
paper.onclick=e=>{
  if(readSelection())return
  const target=e.target.closest('.word')
  if(!target)return
  const {term,phrase,start}=visibleTerms[target.dataset.id]
  const line=target.closest('.en').textContent
  const left=Math.max(line.lastIndexOf('.',start),line.lastIndexOf('?',start),line.lastIndexOf('!',start))+1
  const example=(line.slice(left).match(/^[^.!?]*[.!?]?/)?.[0]||line).trim()
  openDict(term,target,example,phrase)
}
function closeDict(){
  $('#readerOverlay').replaceChildren()
  $('#overlay').replaceChildren()
  $('.chosen')?.classList.remove('chosen')
  $('#selectionButton').hidden=true
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.dict,.word,#selectionButton'))closeDict()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('.dict'))closeDict()
    else if(!reader.hidden&&!document.fullscreenElement)exitReader()
  }
})
function refreshHighlights(term){
  const terms=new Set(data.words.map(w=>normalize(w.word)))
  const byLine=new Set(visibleTerms.filter(t=>normalize(term).split(' ').includes(normalize(t.term))).map(t=>t.line))
  const rows=paper.querySelectorAll('.en')
  for(const index of byLine){
    const nodes=[...rows[index].querySelectorAll('.word')]
    for(const node of nodes)node.classList.remove('saved','mistake','mastered')
    for(let i=0;i<nodes.length;i++){
      let chunk=''
      for(let j=i;j<Math.min(nodes.length,i+11);j++){
        chunk+=(j===i?'':' ')+normalize(nodes[j].textContent)
        if(!terms.has(chunk))continue
        const w=data.words.find(v=>normalize(v.word)===chunk)
        for(let n=i;n<=j;n++)nodes[n].classList.add('saved',w.missed?'mistake':w.level>=4?'mastered':'saved')
      }
    }
  }
}
function openDict(term,target,example='',phrase=''){
  closeDict()
  const host=reader.hidden?$('#overlay'):$('#readerOverlay')
  const existing=data.words.find(w=>normalize(w.word)===normalize(term))
  const {meaning,phonetic,base}=lookup(term)
  const gloss=existing?.meaning||meaning
  const card=document.createElement('div')
  card.className='dict'
  card.innerHTML='<button class="plain close" aria-label="关闭">×</button><div class="kicker">'+(term.includes(' ')?'短语与表达':'单词释义')+'</div><div class="term">'+esc(term)+'</div>'+
    '<div class="kicker">'+(base!==normalize(term)?esc(base)+'　':'')+(phonetic?'/'+esc(phonetic)+'/':'')+'</div>'+
    (phrase?'<button class="switchTerm">搭配 · '+esc(phrase)+' →</button>':'')+
    '<button class="text-button say">▷ 发音</button><div class="shortGloss">'+esc(gloss.split('；').slice(0,3).join('；'))+'</div>'+
    (example?'<p class="snippet">'+esc(example)+'</p>':'')+
    '<details '+(!gloss?'open':'')+'><summary>完整词性与释义</summary><div class="senses">'+sensePanel(term,gloss,existing)+'</div></details><details><summary>近十年真题与熟词生义</summary>'+recentPanel(term)+olderExample(term)+'</details>'+
    (!gloss?'<button class="text-button online">用 MyMemory 联网查询此词条</button>':'')+
    '<details><summary>编辑释义和原句</summary><textarea aria-label="释义">'+esc(gloss)+'</textarea><textarea aria-label="原句">'+esc(existing?.example||example)+'</textarea></details>'+
    '<div class="dict-actions keepBar">'+(existing?'<button class="secondary remove">移出词本</button>':'')+'<button class="primary keep">'+(existing?'保存修改':'＋ 加入词本')+'</button></div>'
  card.querySelector('.say').onclick=()=>speak(term)
  host.append(card)
  if(!reader.hidden&&innerWidth<=900&&target.closest('.en'))target.scrollIntoView({block:'start'})
  const evidencePanel=card.querySelector('.recentPanel')
  if(evidencePanel)evidencePanel.closest('details').addEventListener('toggle',()=>bindRecent(card),{once:true})
  const rect=target.getBoundingClientRect()
  target.classList.add('chosen')
  function position(){
    if(!reader.hidden)return
    card.style.left=Math.max(6,Math.min(innerWidth-card.offsetWidth-9,rect.left))+'px'
    card.style.top=Math.max(8,Math.min(innerHeight-card.offsetHeight-10,rect.bottom+8))+'px'
  }
  position()
  card.querySelector('details').ontoggle=position
  card.querySelector('.close').onclick=closeDict
  if(phrase)card.querySelector('.switchTerm').onclick=()=>openDict(phrase,target,example,term)
  const [definition,sentence]=card.querySelectorAll('textarea')
  const online=card.querySelector('.online')
  if(online)online.onclick=async()=>{
    online.disabled=true
    online.textContent='查询中…'
    try{
      const result=await translateText(term)
      if(!definition.value)definition.value=result
      card.querySelector('.senses').textContent=result
      online.hidden=true
    }catch{online.disabled=false;online.textContent='查询失败，点击重试'}
    position()
  }
  function commit(){
    save()
    closeDict()
    $('#total').textContent=data.words.length
    if(!reader.hidden)refreshHighlights(term)
    if(!$('#verifyText').hidden)buildChips()
    toast(data.words.some(w=>normalize(w.word)===normalize(term))?'已保存到词本':'已移出词本')
  }
  if(existing)card.querySelector('.remove').onclick=()=>{
    data.words=data.words.filter(x=>x!==existing)
    commit()
  }
  card.querySelector('.keep').onclick=()=>{
    const entry=existing||{word:term,level:0,next:null,added:Date.now()}
    entry.meaning=definition.value.trim()
    entry.example=sentence.value.trim()
    entry.sources??=[]
    if(!reader.hidden&&currentPaper&&!entry.sources.includes(currentPaper.id))entry.sources.push(currentPaper.id)
    if(!existing)data.words.push(entry)
    commit()
  }
}
$('#wordRows').onclick=e=>{
  const target=e.target.closest('b')
  if(target)openDict(target.textContent,target)
}
const translationCache=new Map()
let translationSession
async function translateText(text,signal){
  if(translationCache.has(text))return translationCache.get(text)
  const chunks=text.match(/[\s\S]{1,360}(?:\s+|$)|[\s\S]{1,360}/g)||[]
  const parts=[]
  for(const chunk of chunks){
    if(!/[a-z]{2}/i.test(chunk)){parts.push(chunk);continue}
    const url='https://api.mymemory.translated.net/get?langpair=en%7Czh-CN&q='+encodeURIComponent(chunk)
    const controller=new AbortController()
    const cancel=()=>controller.abort()
    if(signal?.aborted)throw Error()
    signal?.addEventListener('abort',cancel)
    const timer=setTimeout(cancel,12000)
    try{
      const res=await fetch(url,{signal:controller.signal})
      const json=await res.json()
      const result=json.responseData?.translatedText
      if(!res.ok||Number(json.responseStatus)!==200||!result||json.quotaFinished)throw Error()
      parts.push(result)
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
  }
  const result=parts.join('')
  translationCache.set(text,result)
  return result
}
function stopTranslations(){
  translateObserver?.disconnect()
  translationSession?.abort()
}
function startTranslations(){
  stopTranslations()
  translationSession=new AbortController()
  const signal=translationSession.signal
  const queue=new Set()
  let running=0
  async function next(){
    if(signal.aborted||running>=2||!queue.size)return
    const node=queue.values().next().value
    queue.delete(node)
    translateObserver.unobserve(node)
    running++
    node.textContent='正在翻译…'
    try{
      const result=await translateText(node.previousElementSibling.textContent,signal)
      if(!signal.aborted)node.textContent=result
    }catch{
      if(!signal.aborted){
        node.innerHTML='<button class="text-button">翻译服务暂不可用，点此重试</button>'
        node.firstChild.onclick=()=>{queue.add(node);next()}
      }
    }finally{running--;next()}
  }
  translateObserver=new IntersectionObserver(entries=>{
    for(const item of entries){
      if(item.isIntersecting)queue.add(item.target)
      else queue.delete(item.target)
    }
    next();next()
  },{root:scrollPane})
  for(const node of $$('.pair .zh'))translateObserver.observe(node)
}
function syncTranslate(){
  const on=reader.classList.contains('bilingual')
  $('#translate').setAttribute('aria-pressed',String(on))
  $('#translate').textContent=on?'隐藏译文':'显示译文'
}
$('#translate').onclick=()=>{
  const anchor=$$('.pair').find(el=>el.getBoundingClientRect().bottom>scrollPane.getBoundingClientRect().top)
  const y=anchor?.getBoundingClientRect().top
  if(reader.classList.toggle('bilingual'))startTranslations()
  else stopTranslations()
  syncTranslate()
  if(anchor)scrollPane.scrollTop+=anchor.getBoundingClientRect().top-y
  updateProgress()
}

const outline=$('#outline')
const tocToggle=$('#tocToggle')
const narrow=matchMedia('(max-width: 960px)')
function setContents(open){
  reader.classList.toggle('withContents',open)
  tocToggle.setAttribute('aria-expanded',String(open))
  tocToggle.textContent=open?'收起目录':'目录'
}
tocToggle.onclick=()=>setContents(!reader.classList.contains('withContents'))
narrow.onchange=()=>setContents(!narrow.matches)
$('#dismissContents').onclick=()=>setContents(false)
function classify(line){
  if(/^(?:part\s*(?:[ivxⅠ-Ⅹ]+|\d+)(?=[\s.：:]|$)|第[一二三四五六七八九十\d]+部分|(?:[一二三四五六七八九十]+、)|(?:reading comprehension|listening comprehension|writing|translation|参考答案(?:与解析)?|答案解析|answer key)$)/i.test(line))return 'major'
  if(/^(?:section\s*[a-f\d](?=[\s.：:]|$)|第[一二三四五六七八九十\d]+节|选词填空|长篇阅读|仔细阅读|段落匹配)/i.test(line))return 'section'
  if(/^(?:(?:passage|text|conversation|news report|lecture|recording|talk)\s*(?:one|two|three|four|five|six|seven|eight|[ivx]+|\d+)(?=[\s.:：]|$)|第[一二三四五六七八九十\d]+篇)/i.test(line))return 'passage'
  if(/^(?:directions?\s*[:：]|questions?\s+\d+\s+(?:to|through|[-–])|说明[:：])/i.test(line))return 'directions'
  if(/^(?:\d{1,3}\s*[.．、)）:：](?!\d)|[（(]\d{1,3}[)）]|(?:question|q)\s*\d+\b|第\d+题)/i.test(line))return 'question'
  if(/^(?:[（(\[]?[A-H][.．、)）\]])/.test(line))return 'option'
  return 'body'
}
function readingLines(raw){
  const lines=[]
  for(const row of raw.split(/\n+/)){
    const trimmed=row.trim().replace(/^#{1,5}\s+/,'')
    if(!trimmed)continue
    const rows=trimmed.split(/\s+(?=(?:[（(]?[A-D][)）]|\[[A-D]\])\s*[\p{L}])/u)
    for(const line of rows){
      if(line.length<740){lines.push(line);continue}
      let p=''
      for(const sentence of line.split(/(?<=[.!?。！？])\s+(?=[“"A-Z])/)){
        if(p.length>360){lines.push(p);p=''}
        p+=(p?' ':'')+sentence
      }
      if(p)lines.push(p)
    }
  }
  return lines
}
let tocTargets=[],currentTarget
function arrangeReading(lines){
  const rows=[...paper.children]
  const sections=document.createDocumentFragment()
  const nav=document.createDocumentFragment()
  tocTargets=[]
  currentTarget=null
  let group,paragraphs=0,bodyCount=0,groupKind=''
  for(const [index,line] of lines.entries()){
    const row=rows[index]
    let kind=classify(line)
    if(index===0&&kind==='body'&&line.length<88&&!/[.!?。？！]$/.test(line))kind='title'
    const heading=['major','section','passage','title'].includes(kind)
    const chunk=kind==='body'&&paragraphs>=5
    const newSection=!group||heading||chunk||kind==='question'||
      (kind==='body'&&groupKind==='question')||(kind==='directions'&&paragraphs>0)
    if(newSection){
      group=document.createElement('section')
      group.className='readingBlock '+kind+'Block'
      groupKind=kind
      sections.append(group)
      paragraphs=0
      let label=line
      if(kind==='question')label='第 '+line.match(/\d+/)[0]+' 题'
      if(kind==='body')label='正文 · 第 '+(bodyCount+1)+' 段'
      if(kind==='directions')label='答题说明'
      const link=document.createElement('button')
      link.className='tocItem '+kind
      link.textContent=label.length>55?label.slice(0,54)+'…':label
      link.title=label
      const dest=group
      link.onclick=()=>{
        if(narrow.matches)setContents(false)
        scrollPane.scrollTop+=dest.getBoundingClientRect().top-scrollPane.getBoundingClientRect().top-16
        updateProgress()
      }
      nav.append(link)
      tocTargets.push({link,group})
    }
    row.classList.add(kind)
    if(heading){
      row.setAttribute('role','heading')
      row.setAttribute('aria-level',String(kind==='section'?2:kind==='passage'?3:1))
    }
    if(kind==='body'){
      paragraphs++
      bodyCount++
      row.dataset.paragraph=bodyCount
    }
    group.append(row)
  }
  paper.replaceChildren(sections)
  outline.replaceChildren(nav)
}
function trackContents(){
  if(!tocTargets.length)return
  const top=scrollPane.getBoundingClientRect().top+42
  let lo=0,hi=tocTargets.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(tocTargets[mid].group.getBoundingClientRect().top<=top)lo=mid+1
    else hi=mid
  }
  const active=tocTargets[Math.max(0,lo-1)].link
  if(active===currentTarget)return
  currentTarget?.removeAttribute('aria-current')
  active.setAttribute('aria-current','location')
  currentTarget=active
  if(active.offsetTop<outline.scrollTop||active.offsetTop+active.offsetHeight>outline.scrollTop+outline.clientHeight){
    outline.scrollTop=active.offsetTop-outline.clientHeight/3
  }
}

function renderWords(){if(!$('#wordRows'))return;const q=($('#wordSearch')?.value||'').toLowerCase();const rows=data.words.filter(w=>(w.word+' '+w.meaning).toLowerCase().includes(q));$('#wordEmpty').style.display=rows.length?'none':'block';$('#wordRows').innerHTML=rows.map(w=>'<div class="table-row"><b>'+esc(w.word)+'</b><span>'+esc(w.meaning||lookup(w.word).meaning||'—')+'</span><span class="pill">'+(w.missed?'待巩固':w.level>=4?'已掌握':w.level?'学习中':'新词')+'</span><span class="date" style="font-size:12px;color:#879083">'+(w.next?new Date(w.next).toLocaleDateString():'待复习')+'</span></div>').join('')}
// Word 97–2003 stores text runs in WordDocument and indexes them in a separate table.
function binaryWord(bytes){
  const invalid='文档结构不完整或版本过早。请在 Word 或 WPS 中另存为 DOCX 后重试。'
  let container
  try{container=CFB.read(bytes,{type:'array'})}catch{throw Error(invalid)}
  function stream(name){
    const content=CFB.find(container,'/'+name)?.content
    return content && new Uint8Array(content)
  }
  const main=stream('WordDocument')
  const locked='文档已加密，请在 Word 或 WPS 中取消密码保护后重试。'
  if(stream('EncryptedPackage'))throw Error(locked)
  if(!main||main.length<80)throw Error(invalid)
  const view=buf=>new DataView(buf.buffer,buf.byteOffset,buf.byteLength)
  const fib=view(main)
  const flags=fib.getUint16(10,true)
  if(flags&0x8100)throw Error(locked)
  const legacy=fib.getUint16(2,true)<0xc1
  const wide=new TextDecoder('utf-16le')
  const ansi=new TextDecoder('windows-1252')
  const count=fib.getUint32(legacy?52:76,true)
  if(!count)return ''
  const first=fib.getUint32(24,true)
  const last=fib.getUint32(28,true)
  const pieces=[]
  if(legacy||!(flags&4)){
    if(first>=last||last>main.length)throw Error(invalid)
    const doubleByte=!legacy&&last-first>=count*2
    const decoder=doubleByte?wide:legacy&&fib.getUint16(6,true)===0x804?new TextDecoder('gb18030'):ansi
    pieces.push(decoder.decode(main.subarray(first,last)).slice(0,count))
  }else{
    const table=stream(flags&0x200?'1Table':'0Table')
    if(!table||main.length<426)throw Error(invalid)
    const index=view(table)
    let pos=fib.getUint32(418,true)
    const end=pos+fib.getUint32(422,true)
    if(end>table.length)throw Error(invalid)
    // Skip optional formatting records before the character position table.
    while(pos+3<=end&&table[pos]===1)pos+=3+index.getUint16(pos+1,true)
    if(pos+5>end||table[pos]!==2)throw Error(invalid)
    const size=index.getUint32(pos+1,true)
    pos+=5
    const runs=(size-4)/12
    if(pos+size>end||!Number.isInteger(runs)||runs<1)throw Error(invalid)
    const descriptors=pos+4*(runs+1)
    for(let i=0;i<runs;i++){
      const start=index.getUint32(pos+4*i,true)
      if(start>=count)break
      const stop=Math.min(count,index.getUint32(pos+4*i+4,true))
      const fc=index.getUint32(descriptors+8*i+2,true)
      const compressed=!!(fc&0x40000000)
      const offset=(fc&0x3fffffff)/(compressed?2:1)
      const until=offset+(stop-start)*(compressed?1:2)
      if(stop<start||until>main.length)throw Error(invalid)
      pieces.push((compressed?ansi:wide).decode(main.subarray(offset,until)))
    }
  }
  // Keep field results, omitting the hidden Word field instructions.
  let text=pieces.join('')
  while(/\x13[^\x13\x15]*\x15/.test(text)){
    text=text.replace(/\x13([^\x13\x15]*)\x15/g,(_,field)=>field.includes('\x14')?field.split('\x14').pop():'')
  }
  return text.replace(/[\r\x07\x0b\x0c]/g,'\n').replace(/\x1e/g,'-').replace(/[\x00-\x08\x0e-\x1f]/g,'')
}
function webWord(bytes){
  let text=new TextDecoder().decode(bytes)
  if(text.includes('\ufffd'))text=new TextDecoder('gb18030').decode(bytes)
  if(!/^\s*(?:<!doctype html|<html\b|<head\b|<body\b|<meta\b|<table\b|<p\b|<\?xml[\s\S]*?<html\b)/i.test(text))return null
  const template=document.createElement('template')
  template.innerHTML=text
  template.content.querySelectorAll('style,script,title,noscript').forEach(el=>el.remove())
  template.content.querySelectorAll('br,p,div,tr,td,li,h1,h2,h3,h4').forEach(el=>el.after('\n'))
  return template.content.textContent.replace(/\u00a0/g,' ')
}
async function readWordFile(file){
  const bytes=new Uint8Array(await file.arrayBuffer())
  if(bytes[0]===0x50&&bytes[1]===0x4b)return readWord(bytes)
  if([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((n,i)=>bytes[i]===n))return binaryWord(bytes)
  const html=webWord(bytes)
  if(html!==null)return html
  throw Error('无法识别 Word 文件内容。请用 Word 或 WPS 打开并另存为 DOCX 后重试。')
}

let importId=0
const dropBox=$('#uploadBox')
const fileStatus=$('#fileStatus')
$('#fileInput').onchange=e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(file) importFile(file)
}
dropBox.ondragover=e=>{e.preventDefault();dropBox.classList.add('drag')}
dropBox.ondragleave=()=>dropBox.classList.remove('drag')
dropBox.ondrop=e=>{
  e.preventDefault()
  dropBox.classList.remove('drag')
  if(e.dataTransfer.files[0])importFile(e.dataTransfer.files[0])
}
async function readWord(bytes){
  let xml
  try{
    const archive=await JSZip.loadAsync(bytes)
    xml=await archive.file('word/document.xml').async('string')
  }catch{
    throw Error('无法读取 Word 正文。请用 Word 或 WPS 打开，取消密码保护并另存为 .docx 后重试。')
  }
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('文档结构损坏，请用 Word 重新另存为 DOCX。')
  const body=doc.getElementsByTagNameNS('*','body')[0]
  if(!body)throw Error('找不到文档正文。')
  const text=[]
  function visit(node){
    switch(node.localName){
      case 'del':case 'moveFrom':case 'instrText':return
      case 't':text.push(node.textContent);return
      case 'br':case 'cr':text.push('\n');return
      case 'tab':text.push('\t');return
      case 'noBreakHyphen':text.push('-');return
      case 'AlternateContent':if(node.firstElementChild)visit(node.firstElementChild);return
    }
    for(const child of node.children)visit(child)
    if(node.localName==='p')text.push('\n')
  }
  visit(body)
  return text.join('')
}
async function readPdf(file){
  if(!window.pdfjsLib)await new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const fail=()=>reject(Error('PDF 解析器加载失败，请检查网络或改用 DOCX。'))
    const timer=setTimeout(fail,15000)
    script.onload=()=>{clearTimeout(timer);resolve()}
    script.onerror=()=>{clearTimeout(timer);fail()}
    script.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
    document.head.append(script)
  })
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
  const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
  let text=''
  try{
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i)
      const content=await page.getTextContent()
      for(const item of content.items)text+=item.str+(item.hasEOL?'\n':' ')
      text+='\n\n'
    }
  }finally{await pdf.destroy()}
  return text
}
async function importFile(file){
  const id=++importId
  fileStatus.classList.remove('error')
  fileStatus.textContent='正在读取 '+file.name+' …'
  try{
    let text
    const ext=file.name.toLowerCase().split('.').pop()
    if(ext==='doc'||ext==='docx')text=await readWordFile(file)
    else if(ext==='pdf')text=await readPdf(file)
    else if(['txt','md'].includes(ext))text=await file.text()
    else throw Error('请使用 DOC、DOCX、文字版 PDF、TXT 或 MD。')
    if(id!==importId)return
    if(!text.trim())throw Error('没有读到正文。纯图片或扫描件请先用文字识别（OCR）提取文本。')
    $('#pasteText').value=text.trim()
    showText(text.trim(),file.name)
  }catch(e){
    if(id!==importId)return
    fileStatus.classList.add('error')
    fileStatus.textContent='导入失败 · '+e.message
  }
}


let writingMode='type'
function styleReading(){
  reader.style.setProperty('--readingSize',$('#size').value+'px')
  reader.style.setProperty('--leading',$('#spacing').value/10)
  for(const t of ['warm','night'])reader.classList.toggle(t,$('#theme').value===t)
}
for(const id of ['size','spacing','theme']){
  const control=document.getElementById(id)
  if(data.view?.[id]!==undefined)control.value=data.view[id]
  control.oninput=()=>{data.view??={};data.view[id]=control.value;styleReading();persist()}
}
styleReading()
function initPad(canvas){
  const ctx=canvas.getContext('2d')
  const pen=[]
  let pointer=null
  function point(e){
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]
  }
  function segment(a,b){
    ctx.beginPath()
    ctx.moveTo(a[0]*canvas.width,a[1]*canvas.height)
    ctx.lineTo(b[0]*canvas.width,b[1]*canvas.height)
    ctx.stroke()
  }
  function redraw(){
    const rect=canvas.getBoundingClientRect()
    const scale=Math.min(devicePixelRatio||1,3)
    canvas.width=Math.round(rect.width*scale)
    canvas.height=Math.round(rect.height*scale)
    ctx.strokeStyle='#204b39'
    ctx.lineWidth=2.7*scale
    ctx.lineCap='round'
    for(const stroke of pen)stroke.forEach((p,i)=>segment(stroke[i-1]||p,p))
  }
  canvas.onpointerdown=e=>{
    if(pointer!==null||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    pointer=e.pointerId
    const p=point(e)
    pen.push([p])
    segment(p,p)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    const stroke=pen.at(-1)
    const p=point(e)
    segment(stroke.at(-1),p)
    stroke.push(p)
  }
  canvas.onlostpointercapture=()=>{pointer=null}
  $('#undoInk').onclick=()=>{pen.pop();redraw()}
  $('#eraseInk').onclick=()=>{pen.length=0;redraw()}
  redraw()
  return redraw
}
function writingBoard(box,w,meaning){
  box.innerHTML='<div class="writeTop"><button class="plain" onclick="endReview()">← 结束练习</button><b>默写板　'+(reviewIndex+1)+' / '+reviewQueue.length+'</b></div>'+
    '<div class="writePrompt"></div><div class="writeModes"><button id="typeMode">键盘输入</button><button id="inkMode">手写</button></div>'+
    '<form id="writeForm"><input id="spelling" aria-label="默写英文" placeholder="写出对应的英文单词或短语" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">'+
    '<div id="inkArea"><canvas id="ink" aria-label="手写默写板"></canvas><div class="inkTools"><button type="button" class="plain" id="undoInk">↶ 撤销</button><button type="button" class="plain" id="eraseInk">清空</button></div></div>'+
    '<div id="writeFeedback" aria-live="polite"></div><div class="review-actions"><button class="secondary" id="revealWrite" type="button">想不起来</button><button class="primary" id="checkWrite">检查拼写</button></div></form>'
  const input=$('#spelling')
  const feedback=$('#writeFeedback')
  const actions=$('#writeForm .review-actions')
  const prompt=box.querySelector('.writePrompt')
  prompt.textContent=meaning||'这个词条缺少释义，请先补充释义。'
  if(reviewMode==='cloze'){
    const clue=clozeFor(w)
    prompt.textContent=clue.label+' · '+clue.text
    input.placeholder='填入原句中缺少的英文'
    box.querySelector('.writeTop b').textContent='原句挖空 · '+(reviewIndex+1)+' / '+reviewQueue.length
  }
  if(reviewMode==='listen'){
    box.querySelector('.writeTop b').textContent='听音拼写 · '+(reviewIndex+1)+' / '+reviewQueue.length
    prompt.innerHTML='<button class="secondary" type="button">▷ 再听一次</button>'
    prompt.firstChild.onclick=()=>speak(w.word)
    speak(w.word)
  }
  if(!meaning&&reviewMode==='write'){
    $('#writeForm').hidden=box.querySelector('.writeModes').hidden=true
    const edit=document.createElement('button')
    edit.className='primary'
    edit.textContent='去词本补充'
    edit.onclick=()=>{go('words');$('#wordSearch').value=w.word;renderWords()}
    box.append(edit)
    return
  }
  let redraw
  function switchMode(mode){
    writingMode=mode
    const ink=mode==='ink'
    $('#typeMode').setAttribute('aria-pressed',String(!ink))
    $('#inkMode').setAttribute('aria-pressed',String(ink))
    input.hidden=ink
    $('#inkArea').hidden=!ink
    $('#checkWrite').textContent=ink?'显示答案，自评':'检查拼写'
    if(ink){
      if(!redraw)redraw=initPad($('#ink'))
      else redraw()
    }else input.focus({preventScroll:true})
  }
  $('#typeMode').onclick=()=>switchMode('type')
  $('#inkMode').onclick=()=>switchMode('ink')
  switchMode(writingMode)
  let finished=false
  function check(skip){
    if(finished)return
    const typed=writingMode==='type'
    if(typed&&!skip&&!input.value.trim()){
      input.focus()
      return
    }
    finished=true
    input.readOnly=true
    box.querySelector('.writeModes').hidden=true
    $('#inkArea').classList.add('locked')
    const correct=!skip&&typed&&normalize(input.value)===normalize(w.word)
    const self=!skip&&!typed
    const message=self?'对照你的手写答案':correct?'拼写正确':skip?'参考答案':'再看一遍拼写'
    feedback.innerHTML='<div class="resultLabel">'+message+'</div><strong>'+esc(w.word)+'</strong><p>'+esc(w.example||'')+'</p>'+evidence(w.word)
    feedback.insertAdjacentHTML('afterbegin','<p>'+esc(meaning)+'</p>')
    bindRecent(feedback)
    actions.replaceChildren()
    function action(label,known,style){
      const btn=document.createElement('button')
      btn.type='button'
      btn.className=style
      btn.textContent=label
      btn.onclick=()=>grade(known)
      actions.append(btn)
    }
    if(self)action('没写对',false,'secondary')
    action(self?'写对了':correct?'继续 →':'加入重练 →',self||correct,'primary')
    actions.lastChild.focus({preventScroll:true})
    actions.scrollIntoView({block:'nearest'})
  }
  $('#writeForm').onsubmit=e=>{e.preventDefault();check(false)}
  $('#revealWrite').onclick=()=>check(true)
}

function renderCard(){drawReview();bindRecent($("#reviewCard"))}
function drawReview(){
  const box=$('#reviewCard')
  const w=reviewQueue[reviewIndex]
  box.classList.toggle('writing',reviewMode==='write'&&!!w)
  if(!w){
    box.innerHTML='<h2>这一轮完成了</h2><p>练习 '+initialCount+' 个词 · 重练 '+(reviewIndex-initialCount)+' 次</p><button class="primary" onclick="endReview()">完成</button>'
    return
  }
  const gloss=x=>x.meaning||lookup(x.word).meaning
  const meaning=gloss(w)
  if(['write','cloze','listen'].includes(reviewMode))return writingBoard(box,w,meaning)
  box.innerHTML='<button class="plain" onclick="endReview()">← 结束练习</button><div class="eyebrow">'+(reviewIndex+1)+' / '+reviewQueue.length+'</div><div class="bigword">'+esc(w.word)+'</div>'
  if(reviewMode==='quiz'&&!revealed&&meaning){
    const options=[...new Set(data.words.map(gloss).filter(x=>x&&x!==meaning))].sort(()=>Math.random()-.5).slice(0,3)
    if(options.length){
      options.push(meaning)
      const choices=document.createElement('div')
      choices.className='quiz-options'
      for(const option of options.sort(()=>Math.random()-.5)){
        const btn=document.createElement('button')
        btn.textContent=option
        btn.onclick=()=>{
          const ok=option===meaning
          choices.replaceChildren()
          choices.innerHTML='<strong>'+(ok?'回答正确':'再记一下')+'</strong><div class="senses">'+esc(meaning)+'</div>'+evidence(w.word)+'<button>下一题 →</button>'
          bindRecent(choices);choices.lastElementChild.onclick=()=>grade(ok)
        }
        choices.append(btn)
      }
      box.append(choices)
      return
    }
  }
  if(!revealed)box.innerHTML+='<button class="primary" onclick="revealed=true;renderCard()">显示释义</button>'
  else box.innerHTML+='<div class="senses">'+esc(meaning||'待补充释义')+'</div>'+evidence(w.word)+'<p>'+esc(w.example||'')+'</p><div class="review-actions"><button class="secondary" onclick="grade(false)">忘记了</button><button class="secondary" onclick="grade(false,&quot;uncertain&quot;)">模糊</button><button class="primary" onclick="grade(true)">记住了</button><button class="secondary" onclick="grade(true,&quot;easy&quot;)">非常熟悉</button></div>'
}

const quickQuery=$('#query')
const ledger=()=>data.rewards??={events:[],skin:'green',owned:['green']}
let noticeTimer
function toast(msg){
  const box=$('#feedback')
  box.textContent=msg
  box.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>box.hidden=true,2500)
}
function showHistory(){
  const list=$('#recents')
  list.replaceChildren()
  for(const term of (data.history||[]).slice(0,6)){
    const btn=document.createElement('button')
    btn.type='button'
    btn.textContent=term
    btn.onclick=()=>runQuery(term)
    list.append(btn)
  }
  if(list.childElementCount){
    const clear=document.createElement('button')
    clear.className='clearQuery'
    clear.textContent='清空记录'
    clear.onclick=()=>{data.history=[];showHistory();persist()}
    list.append(clear)
  }
}
function runQuery(raw){
  const term=raw.trim().replace(/\s+/g,' ').replace(/^[^a-z]+|[^a-z]+$/gi,'')
  if(!term){toast('请输入英文单词或短语');return}
  if(term.length>180||(!lookup(term).meaning&&term.split(' ').length>5)){
    showText(raw.trim(),'快速阅读')
    return
  }
  quickQuery.value=term
  data.history=[term,...(data.history||[]).filter(x=>normalize(x)!==normalize(term))].slice(0,6)
  showHistory()
  persist()
  quickQuery.blur()
  openDict(term,quickQuery)
}
$('#findForm').onsubmit=e=>{e.preventDefault();runQuery(quickQuery.value)}
const balance=()=>ledger().events.reduce((sum,e)=>sum+e.value,0)
function reward(id,label,value){
  if(ledger().events.some(e=>e.id===id))return
  ledger().events.push({id,label,value,time:Date.now()})
  toast(label+'　+'+value+' 金币')
}
function countStreak(){
  const days=new Set(data.reviews.map(r=>day(r.time)))
  const date=new Date()
  let count=0
  while(days.has(day(date))){count++;date.setDate(date.getDate()-1)}
  return count
}
function reviewRewards(w,wasMissed){
  const today=day()
  reward('day:'+today,'学习打卡',5)
  const done=new Set(data.reviews.filter(r=>day(r.time)===today).map(r=>normalize(r.word)))
  if(done.size>=data.goal)reward('goal:'+today,'完成每日目标',10)
  if(w.level>=4&&!w.missed)reward('learn:'+normalize(w.word),'掌握 '+w.word,2)
  if(wasMissed&&!w.missed)reward('fix:'+normalize(w.word),'巩固 '+w.word,3)
  if(countStreak()>=7)reward('week','连续练习七天',50)
}
function showWallet(){
  const wallet=ledger()
  $('#coins').textContent=balance()
  $('#walletTitle').textContent='学习金币 · '+balance()
  $('#themes').replaceChildren()
  for(const [id,title,cost] of [['green','竹青',0],['blue','海盐蓝',15],['pink','蔷薇',30],['gold','琥珀',50]]){
    const button=document.createElement('button')
    const owned=wallet.owned.includes(id)
    button.textContent=title+' · '+(wallet.skin===id?'使用中':owned?'使用':cost+' 金币')
    button.disabled=wallet.skin===id||(!owned&&cost>balance())
    button.onclick=()=>{
      if(!wallet.owned.includes(id)){
        if(balance()<cost||!confirm('使用 '+cost+' 金币兑换「'+title+'」主题？'))return
        wallet.events.push({id:'theme:'+id,label:'兑换「'+title+'」',value:-cost,time:Date.now()})
        wallet.owned.push(id)
      }
      wallet.skin=id
      showWallet()
      persist()
    }
    $('#themes').append(button)
  }
  document.body.dataset.skin=wallet.skin
  const fixed=wallet.events.filter(x=>x.id.startsWith('fix:')).length
  const badges=[['初识词间',data.words.length,1],['百词达成',data.words.filter(w=>w.level>=4&&!w.missed).length,100],['错词清道夫',fixed,100],['真题研究员',data.papers.filter(p=>p.finished).length,10],['自律达人',countStreak(),30]]
  wallet.medals??=[]
  $('#medals').replaceChildren()
  for(const [name,n,limit] of badges){
    if(n>=limit&&!wallet.medals.includes(name))wallet.medals.push(name)
    const item=document.createElement('div')
    const won=wallet.medals.includes(name)
    item.className=won?'unlocked':''
    item.textContent=name+'　'+(won?'✓ 已达成':n+' / '+limit)
    $('#medals').append(item)
  }
  $('#ledger').replaceChildren()
  for(const e of wallet.events.slice(-12).reverse()){
    const row=document.createElement('div')
    row.textContent=day(e.time)+'　'+e.label+'　'+(e.value>0?'+':'')+e.value
    $('#ledger').append(row)
  }
  showHistory()
}
$('#wallet').onclick=()=>{showWallet();$('#rewards').showModal()}
$('#finishReading').onclick=()=>{
  if(!currentPaper||currentPaper.finished)return
  currentPaper.finished=true
  reward('read:'+paperHash(currentPaper.text),'完成阅读',20)
  $('#finishReading').textContent='已完成阅读 ✓'
  $('#finishReading').disabled=true
  save()
}
function paperHash(text){
  let h=0
  for(const c of text)h=(Math.imul(h,31)+c.charCodeAt(0))|0
  return text.length+':'+h
}
const scanCanvas=$('#photo')
const scanCtx=scanCanvas.getContext('2d')
const sourceImage=document.createElement('canvas')
const statusLine=$('#scanStatus')
let crop,origin,job=0,enginePromise
function drawBox(){
  scanCtx.drawImage(sourceImage,0,0)
  if(!crop)return
  const {x,y,w,h}=crop
  scanCtx.fillStyle='rgba(9,28,20,.48)'
  scanCtx.beginPath()
  scanCtx.rect(0,0,scanCanvas.width,scanCanvas.height)
  scanCtx.rect(x,y,w,h)
  scanCtx.fill('evenodd')
  scanCtx.strokeStyle='#67d898'
  scanCtx.lineWidth=Math.max(2,scanCanvas.width/250)
  scanCtx.strokeRect(x,y,w,h)
}
function at(e){
  const r=scanCanvas.getBoundingClientRect()
  return [Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*scanCanvas.width),Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*scanCanvas.height)]
}
scanCanvas.onpointerdown=e=>{
  if($('#scanGo').disabled)return
  scanCanvas.setPointerCapture(e.pointerId)
  origin=at(e)
}
scanCanvas.onpointermove=e=>{
  if(!origin)return
  const [a,b]=at(e),[u,v]=origin
  crop={x:Math.min(a,u),y:Math.min(b,v),w:Math.abs(a-u),h:Math.abs(b-v)}
  drawBox()
}
scanCanvas.onlostpointercapture=()=>{
  origin=null
  if(crop&&(crop.w<8||crop.h<8))crop=null
  drawBox()
}
$('#whole').onclick=()=>{crop=null;drawBox()}
$('#snap').onclick=()=>$('#shoot').click()
$('#album').onclick=()=>$('#photos').click()
$('#discard').onclick=()=>{
  job++
  $('#scan').hidden=true
  scanCanvas.width=sourceImage.width=1
  $('#correct').value=''
}
async function choosePhoto(file){
  if(!file)return
  const ticket=++job
  $('#scan').hidden=false
  $('#scanGo').disabled=true
  $('#verifyText').hidden=true
  statusLine.textContent='读取图片…'
  try{
    const image=await createImageBitmap(file)
    if(ticket!==job){image.close();return}
    const scale=Math.min(1,2600/Math.max(image.width,image.height))
    scanCanvas.width=sourceImage.width=Math.round(image.width*scale)
    scanCanvas.height=sourceImage.height=Math.round(image.height*scale)
    const ctx=sourceImage.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,sourceImage.width,sourceImage.height)
    ctx.drawImage(image,0,0,sourceImage.width,sourceImage.height)
    image.close()
    crop=null
    drawBox()
    $('#scanGo').disabled=false
    statusLine.textContent=''
    $('#scan').scrollIntoView({block:'start'})
  }catch{if(ticket===job)statusLine.textContent='无法读取图片，请选用清晰的 JPG 或 PNG。'}
}
for(const input of [$('#shoot'),$('#photos')])input.onchange=()=>{
  choosePhoto(input.files[0])
  input.value=''
}
document.addEventListener('paste',e=>{
  if(!$('#home').classList.contains('active')||!reader.hidden)return
  const img=[...e.clipboardData.files].find(x=>x.type.startsWith('image/'))
  if(img){e.preventDefault();choosePhoto(img)}
})
async function initEngine(){
  const local=location.protocol==='file:'
  const assets=local?window.ocrFiles:null
  const url=file=>assets?assets[file]:new URL('ocr/'+file,document.baseURI).href
  if(!window.Tesseract)await new Promise((ok,fail)=>{
    const script=document.createElement('script')
    script.onload=ok
    script.onerror=fail
    script.src=url('tesseract.min.js')
    document.head.appendChild(script)
  })
  return Tesseract.createWorker('eng',1,{
    workerPath:url('worker.min.js'),corePath:url('tesseract-core-lstm.wasm.js'),
    langPath:assets?undefined:new URL('ocr/',document.baseURI).href,
    cacheMethod:'none',workerBlobURL:!assets,logger:m=>{
      if(m.status==='recognizing text')statusLine.textContent='正在识别 '+Math.round(m.progress*100)+'%'
    }
  })
}
$('#scanGo').onclick=async()=>{
  const ticket=++job
  $('#scanGo').disabled=true
  $('#verifyText').hidden=true
  statusLine.textContent='正在加载本地英文识别引擎…'
  try{
    const {x,y,w,h}=crop||{x:0,y:0,w:sourceImage.width,h:sourceImage.height}
    const input=document.createElement('canvas')
    const scale=Math.min(3,2200/Math.max(w,h))
    input.width=w*scale+36
    input.height=h*scale+36
    const ctx=input.getContext('2d')
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,input.width,input.height)
    ctx.drawImage(sourceImage,x,y,w,h,18,18,w*scale,h*scale)
    enginePromise??=initEngine()
    const engine=await enginePromise
    const result=await engine.recognize(input)
    if(ticket!==job)return
    $('#correct').value=result.data.text.trim()
    $('#verifyText').hidden=false
    statusLine.textContent=$('#correct').value?'识别完成，请核对英文。':'未识别到文字，可重新框选或手动输入。'
    buildChips()
    $('#verifyText').scrollIntoView({block:'nearest'})
  }catch{
    enginePromise=null
    if(ticket===job)statusLine.textContent='识别失败，请重新加载页面，或换一张清晰的英文图片。'
  }finally{if(ticket===job)$('#scanGo').disabled=false}
}
function buildChips(){
  const container=$('#chips')
  container.replaceChildren()
  const existing=new Set(data.words.map(w=>normalize(w.word)))
  const terms=new Set(examTokens($('#correct').value))
  for(const term of terms){
    if(term.length<2)continue
    const b=document.createElement('button')
    b.textContent=term
    b.disabled=existing.has(term)
    b.setAttribute('aria-pressed','false')
    b.onclick=()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));selectionCount()}
    container.append(b)
  }
  selectionCount()
}
function selectionCount(){
  const n=$$('#chips [aria-pressed=true]').length
  $('#saveSelected').textContent='加入词本（'+n+'）'
  $('#saveSelected').disabled=!n
  $('#selectAll').textContent=n&&n===$$('#chips button:enabled').length?'取消全选':'全选'
}
$('#correct').oninput=buildChips
$('#selectAll').onclick=()=>{
  const select=$('#selectAll').textContent==='全选'
  for(const b of $$('#chips button:enabled'))b.setAttribute('aria-pressed',String(select))
  selectionCount()
}
$('#saveSelected').onclick=()=>{
  const sentences=$('#correct').value.split(/(?<=[.?!])\s+/)
  const selected=$$('#chips [aria-pressed=true]')
  let added=0
  for(const b of selected){
    const word=b.textContent
    if(data.words.some(w=>normalize(w.word)===word))continue
    const example=sentences.find(s=>examTokens(s).includes(word))||''
    data.words.push({word,meaning:lookup(word).meaning,example,level:0,next:null,added:Date.now(),sources:[]})
    added++
  }
  save()
  toast('已收藏 '+added+' 个词')
  buildChips()
}
$('#scanRead').onclick=()=>{if($('#correct').value.trim())showText($('#correct').value.trim(),'图片阅读 · '+day())}
$('#scanLookup').onclick=()=>{
  const area=$('#correct')
  runQuery(area.value.slice(area.selectionStart,area.selectionEnd)||area.value)
}
function setupInstallation(){
  const button=$('#install')
  const panel=$('#installHelp')
  const address=$('#siteAddress')
  const offline=$('#offlineState')
  const hosted=['http:','https:'].includes(location.protocol)
  const hasManifest=!!document.querySelector('link[rel="manifest"]')
  const siteReady=hosted && hasManifest && window.isSecureContext
  const ua=navigator.userAgent
  const ios=/iPhone|iPad|iPod/i.test(ua) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
  const embedded=/MicroMessenger|\bQQ\/|; wv\b|Weibo|DingTalk|FBAN|Instagram/i.test(ua)
  const android=/Android/i.test(ua)
  const displayMode=matchMedia('(display-mode: standalone)')
  let installed=false
  let prompting=false
  let outcome=''

  function expand(open){
    panel.hidden=!open
    button.setAttribute('aria-expanded',String(open))
  }
  function explain(title,hint,showLink=false){
    $('#installTitle').textContent=title
    $('#installHint').textContent=hint
    $('#installLink').hidden=!showLink
    $('#copyStatus').textContent=''
    if(showLink)address.value=new URL('./',location.href).href
  }
  function renderInstall(){
    button.hidden=installed || displayMode.matches || !!navigator.standalone
    if(button.hidden){
      expand(false)
      return
    }
    button.disabled=prompting
    button.textContent='安装说明'
    if(!hosted)return explain('当前打开的是本地文件','请先把完整的词间部署包解压并发布到 GitHub Pages，再用手机浏览器打开发布后的 https:// 网址。')
    if(!hasManifest)return explain('当前是单文件版','请用完整部署包发布网站，再打开包含安装配置的首页。')
    if(!siteReady)return explain('安装需要安全连接','请打开以 https:// 开头的词间网站。')
    if(window.wordspacePrompt){
      button.textContent='立即安装'
      return explain('现在可以安装了','点页面顶部的「立即安装」，再按系统提示确认。')
    }
    if(outcome==='accepted')return explain('已确认安装','请稍后在手机桌面或应用列表中查找「词间」。')
    if(outcome==='dismissed')return explain('已取消安装','浏览器再次允许安装时，页面顶部会显示「立即安装」。')
    if(outcome==='error')return explain('安装窗口打开失败','请在浏览器中重新打开下方网址，再查看安装状态。',true)
    if(embedded)return explain('请用手机浏览器打开','复制下方网址，打开 '+(ios?'Safari':'Chrome')+'，粘贴到地址栏并访问。',true)
    if(ios)return explain('添加到 iPhone 或 iPad 主屏幕','用 Safari 打开下方网址，点分享按钮（方框向上箭头），选择「添加到主屏幕」，再点「添加」。',true)
    if(android && (!/Chrome\//.test(ua) || /SamsungBrowser|UCBrowser|MiuiBrowser|HeyTapBrowser|HuaweiBrowser|MQQBrowser|VivoBrowser|OPR\//i.test(ua))){
      return explain('当前浏览器暂未提供安装入口','复制下方网址，粘贴到 Chrome 地址栏打开。支持安装时，页面顶部会出现「立即安装」。',true)
    }
    explain('浏览器暂未提供安装入口','先在应用列表里搜一下「词间」。如果还没安装，可以继续使用网页版。浏览器允许安装时，页面顶部会显示「立即安装」。',true)
  }
  $('#closeInstall').onclick=()=>{expand(false);button.focus()}
  address.onclick=()=>address.select()
  $('#copySite').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(address.value)
      $('#copyStatus').textContent='网址已复制'
    }catch{
      address.focus()
      address.select()
      $('#copyStatus').textContent='请长按上方网址，选择「复制」。'
    }
  }
  window.addEventListener('wordspace-prompt-ready',()=>{
    outcome=''
    renderInstall()
  })
  window.addEventListener('appinstalled',()=>{
    installed=true
    window.wordspacePrompt=null
    renderInstall()
    toast('词间已安装')
  })
  displayMode.addEventListener?.('change',renderInstall)
  button.onclick=async()=>{
    const request=window.wordspacePrompt
    if(!siteReady || !request){
      expand(panel.hidden)
      return
    }
    window.wordspacePrompt=null
    prompting=true
    button.disabled=true
    try{
      const result=await request.prompt()
      const choice=result || await request.userChoice
      outcome=choice.outcome
    }catch{
      outcome='error'
    }finally{
      prompting=false
      expand(true)
      renderInstall()
    }
  }
  renderInstall()
  if(!siteReady){
    offline.textContent=''
  }else if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
      offline.textContent='离线资源已准备好'
    }).catch(()=>offline.textContent='离线缓存失败，可刷新重试')
  }else{
    offline.textContent='当前浏览器无法启用离线缓存'
  }
}
setupInstallation()


migrate()
update()
