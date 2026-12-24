'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const repo='https://github.com/Aeteryx/PaperPilot',zip=repo+'/releases/download/v3.5.0/PaperPilot-3.5.0-dist.zip'
const symbols={
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2C6 7 6 17 12 22C18 17 18 7 12 2',
 moon:'M21 14A9.5 9.5 0 0 1 10 3 9.5 9.5 0 1 0 21 14Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
 get:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
 next:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6',x:'M6 6l12 12M6 18 18 6',menu:'M3 6h18M3 12h18M3 18h18',
 edit:'M14 5l5 5M4 15 17 2l5 5-13 13-6 1ZM14 21h7',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
 shield:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6ZM8 12l3 3 5-6',
 folder:'M2 5h7l3 3h10v12H2Z',
 desk:'M2 4h20v13H2ZM8 21h8m-4-4v4',
 copy:'M9 9h12v12H9ZM5 15H3V3h12v2',
 out:'M6 18 18 6M7 6h11v11',
 tree:'M3 3h6v6H3ZM14 9h7v5h-7ZM14 17h7v5h-7ZM6 9v10h8M6 11h8',
 git:'M9 22v-3c-4 1-4-2-6-3m12 6v-4a4 4 0 0 0-1-3c3-.4 7-1.5 7-7 0-1.4-.5-2.5-1.5-3.5.3-1.2.2-2-.2-3-1.8 0-3 .7-4.2 1.6a14 14 0 0 0-6.2 0C7.7 2.2 6.5 1.5 4.7 1.5c-.4 1-.5 1.8-.2 3A5 5 0 0 0 3 8c0 5.5 4 6.6 7 7a4 4 0 0 0-1 3v1'
}
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[n]+'"/></svg>'
const read=k=>{try{return localStorage.getItem('pilot.'+k)}catch{}}
function remember(k,v){try{localStorage.setItem('pilot.'+k,v)}catch{}}
let dark=read('theme')==='dark',lang,id,docs,nav,group,slot=0,variant,results=[]
const t=(z,e)=>lang==='zh-CN'?z:e, url=(k,l=lang)=>'#/'+l+'/'+k
const link=(k,label,cls='')=>`<a class="${cls}" href="${url(k)}">${label}</a>`
const ext=(u,label,cls='')=>`<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${u}">${label}</a>`
const logo=()=>link('Home','<img width="33" height="33" src="assets/icons/pp.svg" alt="">PaperPilot','brand')
const button=(key,label,sym)=>`<button data-act="${key}" aria-label="${label}" title="${label}">${icon(sym)}</button>`
function topbar(){
 const other=t('en-US','zh-CN')
 $('header').innerHTML=`<div class="bar">${logo()}<nav>${Object.entries(nav).map(([k,v])=>link(k,v,k===group?'active':'')).join('')}${ext(repo,'GitHub ↗','compact')}</nav>
 <div class="tools">${button('search',t('搜索文档','Search docs')+'  /','search')}
 <a class="lang" href="${url(id,other)}" aria-label="${t('English','简体中文')}">${icon('globe')}${t('English','简体中文')}</a>
 ${button('theme',dark?t('浅色主题','Light theme'):t('深色主题','Dark theme'),dark?'sun':'moon')}
 ${ext(repo,icon('git')+'<span>GitHub</span>','github')}${button('menu',t('导航','Navigation'),'menu')}</div></div>`
 $('footer').innerHTML=`<div class="foot">${logo()}<small>© 2026 Aeteryx</small>${link('License',t('使用许可','License'))}${link('Privacy',t('隐私说明','Privacy'))}${ext(repo+'/wiki','Wiki ↗')}${ext(repo+'/issues',t('问题反馈','Feedback')+' ↗')}</div>`
}
const shots=()=>[
 ['markdown',t('Markdown 编辑','Markdown'),'edit'],['code',t('代码编辑','Code'),'code'],
 ['json',t('结构化预览','Tree view'),'tree'],['correct',t('文件编码','Encoding'),'globe'],['conflict',t('文件变更','File changes'),'folder']]
function gallery(){
 const list=shots(),[name,label]=list[slot]
 $('.gallery').innerHTML=`<div class="switch"><div class="tabs">${list.map(([,title,ic],i)=>`<button data-slot="${i}" aria-pressed="${i===slot}">${icon(ic)}${title}</button>`).join('')}</div>
 ${slot===0?button('variant',t('切换截图明暗','Toggle screenshot theme'),variant?'sun':'moon'):''}</div>
 <div class="frame"><img class="shot" tabindex="0" role="button" src="assets/screenshots/${lang}/${name}${slot===0&&variant?'-dark':''}.png" width="1280" height="790" alt="PaperPilot · ${label}"></div>`
}
function home(){
 const features=[
 ['desk','Offline','离线运行','Work offline','在本机启动服务，断开网络后也能继续写作。','Run on your computer and keep writing when the network drops.'],
 ['book','Markdown','Markdown 实时预览','Live Markdown preview','同步滚动原文和预览，查看语法提示，跳转到其他笔记的标题。','Scroll both panes together, check syntax tips and jump to headings in other notes.'],
 ['globe','Encoding','13 种文件编码','13 file encodings','在 UTF-8、Shift_JIS、GBK 等编码间选择，转换前先读回原文。','Reopen a file in UTF-8, Shift_JIS or GBK and check the text before converting it.'],
 ['code','Code','代码与配置','Code and configuration','整理 JavaScript 和 CSS，展开 JSON、XML 和 YAML 结构树。','Format JavaScript and CSS or inspect JSON, XML and YAML as trees.'],
 ['folder','Workspace','本地工作区','Local folders','筛选文件名，分组关闭标签，及时查看其他编辑器保存的修改。','Filter files by name, close tabs in groups and review edits made elsewhere.'],
 ['shield','Changes','保存保护','Save checks','写入前检查全文能否无损转换，直接保存后读回并核对字节。','Check the full text before conversion and verify the bytes after a direct save.']]
 const cases=t([['离线办公','提前备好 Node.js，把编辑器带到无法联网的电脑。'],['技术写作','用表格、任务清单和标题链接整理项目文档。'],['日文系统维护','指定 Shift_JIS 或 EUC-JP，核对旧文件中的日文。'],['中文历史数据','分别试读 GBK、GB18030 或 Big5，确认文字再转存。'],['检查配置','对照结构树查找嵌套字段，预览 SVG 图形。'],['日常脚本','在多个标签间对照修改 JavaScript、Python 和批处理文件。']],
 [['Offline work','Prepare Node.js before moving the editor to an isolated machine.'],['Technical writing','Organize project notes with tables, task lists and section links.'],['Japanese text','Read older files in Shift_JIS or EUC-JP.'],['Chinese archives','Try GBK, GB18030 or Big5 before converting the original.'],['Configuration review','Find nested fields in a tree or check the shape of an SVG.'],['Script maintenance','Compare JavaScript, Python and batch files across tabs.']])
 return `<div class="landing"><div class="hero">
 ${link('ChangesLog','<i></i>v3.5.0 <span>'+t('查看更新','What’s new')+'</span>'+icon('next'),'version')}
 <h1>Paper<span>Pilot</span></h1>
 <h2>${t('轻量级离线 Markdown 与代码编辑器','A lightweight, offline Markdown and code editor')}</h2>
 <p>${t('在浏览器中编辑本地文件，实时预览 Markdown，按指定编码读写文本。<br>无需注册，准备好运行环境后即可离线使用。','Edit local files in your browser, preview Markdown as you type and choose how text is encoded. <br>No account required. Work offline once you’re set up.')}</p>
 <div class="actions">${link('Download',icon('get')+t('下载 v3.5.0','Download v3.5.0'),'btn primary')}${link('Start',icon('book')+t('快速入门','Quick start'),'btn')}${ext(repo,icon('git')+'GitHub '+icon('out'),'plain')}</div></div><div class="gallery"></div></div>
 <div class="section"><h2>${t('编辑与预览','Editing and preview')}</h2><div class="cards">${features.map(([ic,k,z,e,zh,en])=>link(k,icon(ic)+'<h3>'+t(z,e)+'</h3><p>'+t(zh,en)+'</p>')).join('')}</div>
 <div class="uses"><div><h2>${t('适用场景','Everyday use')}</h2>${cases.map(([k,v])=>'<details><summary>'+k+'</summary>'+v+'</details>').join('')}</div><div><h2>${t('运行环境','System requirements')}</h2><p>${t('推荐在 Windows 10 或 11 上使用桌面版 Edge 或 Chrome。启动本地服务需要 Node.js，下载包不含运行环境。','We recommend desktop Edge or Chrome on Windows 10 or 11. The local server requires Node.js, available separately.')}</p><p>${t('10 种界面语言 · 13 种编码 · 单文件上限 50 MiB','10 interface languages · 13 encodings · 50 MiB per file')}</p>${link('Download',t('查看下载与部署说明','Download and setup')+' →','btn primary')}</div></div></div>`
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const pre=s=>'<pre><code>'+esc(s)+'</code></pre>'
function content(){
 docs=structuredClone(manual[lang])
 nav={Home:t('首页','Home'),Start:t('使用手册','Manual'),Download:t('下载','Download'),ChangesLog:t('更新记录','Changelog'),Development:t('开发者','Developers'),About:t('关于','About')}
 const add=(k,html,title=nav[k])=>docs[k]={title,html}
 const guide=Object.keys(docs).slice(0,9)
 const hash='d70d3e5ee4a520a70df916851e1c7d88a09fc7418675a361a850316a0a05c218'
 docs.Start.html+='<h2>StarNotes</h2><p>'+t('手册里的素材来自同一份观星笔记。解压后打开 StarNotes 文件夹。两组示例都保留了用于乱码练习的 GBK 中文文件。','Download the files shown throughout this guide. Extract and open StarNotes. Both sets include a Chinese GBK file for the encoding exercise.')+'</p><a href="samples/StarNotes-zh-CN.zip">简体中文 ZIP</a>　<a href="samples/StarNotes-en-US.zip">English ZIP</a>'
 add('Download',`<div class="release"><h2>PaperPilot 3.5.0</h2><p>PaperPilot-3.5.0-dist.zip</p>
 <div class="actions">${ext(zip,icon('get')+t('下载离线包','Download ZIP'),'btn primary')}${ext(zip+'.sha256','SHA-256','btn')}</div>
 <strong>${t('压缩包不含 Node.js 运行环境。','The ZIP does not include Node.js.')}</strong></div>
 <h2>${t('如何启动','Starting the editor')}</h2>
 <p>${t('已安装 Node.js 时，在解压后的 dist 目录打开终端，运行下面的命令，再访问终端给出的本机地址。','With Node.js installed, run this in the extracted dist folder and open the local address printed in the terminal.')}</p>${pre('node start.mjs')}
 <p>${t('Windows 双击启动需要在 dist/runtime 下放置与电脑架构匹配、按要求命名的 Node.js。前往离线电脑前，请准备好完整的 dist 和运行环境，无需源码或 node_modules。','The Windows launcher expects a matching Node.js binary with a specific name in dist/runtime. For offline work, bring the complete dist folder and runtime. Source files and node_modules can stay behind.')}</p>
 ${link('Offline',t('查看架构对照表、离线部署和升级步骤','Architecture, offline setup and upgrades')+' →')}
 <h2>${t('核对下载文件','Verify the ZIP')}</h2><p>${t('在下载目录打开 PowerShell，运行以下命令。结果应与下方的 SHA-256 一致。','Run this PowerShell command in the download folder and compare the result with the SHA-256 below.')}</p>
 ${pre('(Get-FileHash .\\PaperPilot-3.5.0-dist.zip -Algorithm SHA256).Hash')}${pre(hash)}
 ${ext(repo+'/releases',t('查看历史版本','All releases')+' ↗')}`)
 const updates=[
 ['3.5.0','24',t(['双栏支持双向同步滚动，五种预览格式分别记住设置。两侧可独立缩放。','Markdown 增加自动折行、语法提示和快捷修正，支持工作区图片、相对路径及跨文件标题跳转。','改善表格、列表和长文档预览。采用本机字体，用铅笔标记未保存的修改。'],['Link scrolling in either direction, with separate settings for five preview formats. Zoom each pane independently.','Markdown adds word wrap, syntax tips and quick fixes. Preview local images and follow relative links to headings in other notes.','Tables, lists and long documents render more reliably. The interface uses local fonts and marks unsaved changes with a pencil.'])],
 ['3.4.0','19',t(['界面语言从 2 种增加到 10 种，新增 7 种许可参考译文。','支持 13 种文件编码。分开提供按编码重新打开、转换并保存，识别不确定时可预览。','写入前检查全文，直接保存后读回核对。保留混合换行，无法转换的字符可另存 UTF-8 副本。','切换文件夹前检查未保存内容。支持按方向关闭标签或一键关闭全部文件。'],['Choose from 10 interface languages, up from two. Seven new license translations are available.','Read and write 13 encodings. Reopen and conversion have separate controls. Preview ambiguous files before opening.','Full-text checks and direct-save verification help catch errors. Mixed line endings are preserved where possible. Save a UTF-8 copy if a character cannot be encoded.','Review edits before changing folders. Close all tabs or just the ones to the left or right.'])],
 ['3.3.0','19',t(['在「关于」中查看第三方组件与许可原文，提供中日英三种社区许可文本。','构建时核对依赖及许可，补充 Windows 启动、文件冲突处理和日语说明。'],['About now includes third-party notices and the community license in Chinese, Japanese and English.','Builds check dependencies and licenses. The README covers Windows startup, conflicts and guidance in Japanese.'])],
 ['3.2.0','18',t(['切回浏览器时检查外部修改，后台标签激活后再确认。可保留编辑、另存副本或重载。','错误和操作确认移到页面内，支持查看文件路径与技术详情。','自动更新文件列表，刷新后尝试恢复工作区和打开的文件。未保存正文不在恢复范围内。'],['Review external edits when returning to the browser or activating a changed tab. Keep editing, save a copy or reload.','In-page dialogs show paths and technical details for errors and confirmations.','The file list refreshes automatically. Reloading can restore folders and tabs, but unsaved text is lost.'])]]
 add('ChangesLog',updates.map(([v,d,list])=>'<h2>v'+v+' <small>2026-12-'+d+'</small></h2><ul>'+list.map(x=>'<li>'+x+'</li>').join('')+'</ul>').join('')+ext(repo+'/blob/v3.5.0/CHANGELOG.md',t('完整更新记录','Full changelog (Chinese)')+' ↗'))
 add('About',`<p>${t('PaperPilot 是一款由 AI 开发的轻量级离线 Markdown 与代码编辑器。你可以用它维护项目文档、检查配置文件，也可以在没有网络的电脑上处理旧系统留下的文本。','PaperPilot is a lightweight offline Markdown and code editor developed with AI. Use it to write project notes, inspect configuration files and work with older text formats on computers without internet access.')}</p>
 <p>${t('遇到一份日文旧文件时，先按 Shift_JIS 重新打开，读对内容后再决定是否转存为 UTF-8。这类日常维护工作是 PaperPilot 重点考虑的使用场景。','For example, you can reopen an old Japanese file in Shift_JIS, check the text and then decide whether to save it as UTF-8.')}</p>
 <h2>${t('文档与许可','Documentation and terms')}</h2><ul>${['Privacy','License','Components'].map(k=>'<li>'+link(k,({Privacy:t('隐私与数据处理','Privacy and data'),License:t('使用许可','License'),Components:t('第三方组件','Third-party components')})[k])+'</li>').join('')}</ul>
 <h2>${t('问题反馈','Report a problem')}</h2><p>${t('请写明编辑器版本、浏览器和复现步骤。公开提交前，请从示例和截图中移除个人信息、内部路径和敏感内容。','Include your version, browser and steps to reproduce the issue. Remove personal details, private paths and sensitive text from examples and screenshots before posting.')}</p>${ext(repo+'/issues','GitHub Issues ↗')}`)
 add('Privacy',t('<h2>离线编辑器</h2><p>编辑器无需账号。随附服务只接受本机连接，文件访问由浏览器授权。浏览器可以在本地保留语言、主题及工作区恢复信息，可能要求重新授权。未保存的文字不会作为历史版本自动备份。</p><h2>使用手册网站</h2><p>本手册与编辑器分别运行。手册在浏览器中记住语言和主题，搜索在当前设备完成，不读取编辑器里的文件。在线访问 GitHub Pages 时，托管方会接收网页请求。点击下载、外部链接或提交问题时会访问相应网站。</p>','<h2>Offline editor</h2><p>No account is required. The server accepts local connections only. Your browser manages file permissions and can keep language, theme and workspace details locally. You may need to grant access again. Unsaved edits are not backed up as file history.</p><h2>Documentation site</h2><p>The site runs separately from the editor. It remembers language and theme locally. Search runs on this device without reading editor files. When you visit GitHub Pages online, the host receives page requests. Downloads, external links and issue reports connect to their respective websites.</p>'),t('隐私与数据处理','Privacy and data'))
 docs.License.html+='<details><summary>PaperPilot Community License 1.0</summary><div class="terms">'+esc(terms[t(0,1)])+'</div></details>'
 add('Components','<p>'+t('下表列出 3.5.0 使用的前端组件和构建工具。点击许可名称可打开随附的原文。','Frontend components and build tools used in 3.5.0. Select a license to read the bundled text.')+'</p><table><thead><tr><th>'+t('组件','Component')+'</th><th>'+t('版本','Version')+'</th><th>'+t('许可','License')+'</th></tr></thead><tbody>'+libs.map(([n,v,l,...paths])=>'<tr><td>'+esc(n)+'</td><td>'+v+'</td><td>'+paths.map((p,i)=>ext('assets/'+p,i?String(i+1):esc(l))).join(' ')+'</td></tr>').join('')+'</tbody></table>',t('第三方组件','Third-party components'))
 docs.Development.html+='<p>'+link('Components',t('查看依赖与许可','Dependencies and licenses')+' →')+'</p>'
 return {Start:guide,About:['About','Privacy','License','Components'],Development:['Development'],Download:['Download'],ChangesLog:['ChangesLog']}
}
function render(){
 const [,loc,key]=location.hash.split('/')
 lang=['zh-CN','en-US'].includes(loc)?loc:read('lang')||'zh-CN'
 remember('lang',lang)
 const groups=content()
 id=Object.hasOwn(docs,key)?key:'Home'
 group=Object.keys(groups).find(k=>groups[k].includes(id))||'Home'
 document.documentElement.lang=lang
 document.documentElement.dataset.theme=dark?'dark':'light'
 document.title=(docs[id]?.title||nav.Home)+' · PaperPilot'
 all('dialog[open]').forEach(d=>d.close())
 topbar()
 const main=$('main')
 if(id==='Home'){slot=0;variant=dark;main.innerHTML=home();gallery()}
 else {
 const {title,html}=docs[id],list=groups[group],i=list.indexOf(id)
 const sidebar=list.length>1?list:['Download','Offline','ChangesLog','Development','Components']
 main.innerHTML=`<div class="reader"><aside>${link('Home','← '+nav.Home)}
 <strong>${group==='Start'||group==='About'?nav[group]:t('相关页面','Related pages')}</strong>
 ${sidebar.map(k=>link(k,docs[k].title,k===id?'active':'')).join('')}
 <button data-act="search">${icon('search')}${t('搜索文档','Search docs')} <kbd>/</kbd></button></aside>
 <select aria-label="${nav[group]}">${sidebar.map(k=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+docs[k].title+'</option>').join('')}</select>
 <article><h1>${title}</h1><div class="meta">${link('Home',nav.Home)} / ${link(group,nav[group])}<small>v3.5.0</small><a href="${url(id,t('en-US','zh-CN'))}">${t('English','简体中文')}</a></div>
 ${html}<div class="pager">${i>0?link(list[i-1],'← '+docs[list[i-1]].title):'<span></span>'}${list[i+1]?link(list[i+1],docs[list[i+1]].title+' →'):link('Home',nav.Home+' ↑')}</div></article></div>`
 $('select').onchange=e=>location.hash=url(e.target.value)
 all('article img').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.className='shot'})
 all('pre').forEach(el=>el.insertAdjacentHTML('beforeend',button('copy',t('复制','Copy'),'copy')))
 }
 all('main a[href^="https:"]').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'})
 scrollTo(0,0)
}
function search(){
 const d=$('#searchBox')
 d.innerHTML='<form>'+icon('search')+'<input type="search" placeholder="'+t('搜索手册、下载与更新记录','Search guides, downloads and more')+'" aria-label="'+t('搜索','Search')+'"><button type="button" data-act="close">Esc</button></form><div class="results"></div>'
 const input=d.querySelector('input')
 const index=Object.entries(docs).map(([k,{title,html}])=>{
 const temp=document.createElement('template');temp.innerHTML=html
 return {k,title,body:temp.content.textContent.replace(/\s+/g,' ')}
 })
 function find(){
 const s=input.value.trim().toLowerCase()
 results=index.map(x=>({...x,pos:x.body.toLowerCase().indexOf(s),hit:x.title.toLowerCase().includes(s)})).filter(x=>x.hit||x.pos>=0).sort((a,b)=>b.hit-a.hit)
 $('.results').innerHTML=results.map(({k,title,body,pos})=>link(k,'<strong>'+title+'</strong><small>'+esc(body.slice(Math.max(0,pos-30),Math.max(0,pos)+75))+'…</small>')).join('')||'<p>'+t('没有找到相关内容，试试「编码」或「快捷键」。','No matches. Try “encoding” or “shortcuts”.')+'</p>'
 $('.results').scrollTop=0
 }
 input.oninput=find;d.querySelector('form').onsubmit=e=>{e.preventDefault();if(results.length){d.close();location.hash=url(results[0].k)}}
 find();d.showModal();input.focus()
}
function message(txt){$('#notice').textContent=txt;setTimeout(()=>$('#notice').textContent='',2000)}
document.addEventListener('click',async e=>{
 const el=e.target.closest('button,a,.shot,dialog')
 if(!el)return
 if(el.matches('dialog')){if(e.target===el||el.id==='zoom')el.close();return}
 if(el.matches('a')){$('nav').classList.remove('visible');$('#searchBox').close();if(el.hash===location.hash&&el.hash)scrollTo(0,0);return}
 if(el.matches('.shot')){
 const d=$('#zoom');d.querySelector('button').innerHTML=icon('x');d.querySelector('button').ariaLabel=t('关闭','Close')
 $('#zoom img').src=el.src;$('#zoom img').alt=el.alt;d.showModal();return
 }
 if(el.dataset.slot!==undefined){slot=+el.dataset.slot;gallery();return}
 switch(el.dataset.act){
 case 'variant':variant=!variant;gallery();break
 case 'menu':$('nav').classList.toggle('visible');break
 case 'theme':dark=!dark;remember('theme',dark?'dark':'light');document.documentElement.dataset.theme=dark?'dark':'light';topbar();if(id==='Home'){variant=dark;gallery()}break
 case 'close':el.closest('dialog').close();break
 case 'search':search();break
 case 'copy':{
 const code=el.parentNode.querySelector('code')
 try{await navigator.clipboard.writeText(code.textContent);message(t('已复制','Copied'))}
 catch{const range=new Range();range.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(range);message(document.execCommand('copy')?t('已复制','Copied'):t('请按 Ctrl+C','Press Ctrl+C'))}
 }}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('nav').classList.remove('visible')
 if($('dialog[open]'))return
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();search()}
 if(e.key==='Enter'&&e.target.matches('.shot'))e.target.click()
})
window.addEventListener('hashchange',render);render()

