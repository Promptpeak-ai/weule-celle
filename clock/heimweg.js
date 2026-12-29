/* The public exhibition shares the survey and chamber with the workbench.
   Keep the exhibition title, section and chosen language on the way back. */
(()=>{
 const root=document.documentElement
 function init(){
  const en='A Heartbeat of Celle',de='Ein Herzschlag von Celle'
  const flash=document.querySelector('[data-zeitreise]')
  if(flash){
   const l=new URL(location.href).searchParams.get('lang')
   if((l==='en'||(!l&&!/^de(-|$)/i.test(navigator.language||'en')))&&root.lang!=='en')document.getElementById('language')?.click()
  }
  const link=document.querySelector('a[data-heim]')
  const words=[...document.querySelectorAll('header .brand,.kicker,nav .small,[data-heim],small[data-en]')]
  function refresh(){
   const english=root.lang==='en',name=english?en:de,other=english?de:en
   if(document.title.includes(other))document.title=document.title.replaceAll(other,name)
   for(const el of words){
    const it=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    let n
    while(n=it.nextNode())if(n.data.includes(other))n.data=n.data.replaceAll(other,name)
   }
   if(link&&link.dataset.heim){
    const dest=link.dataset.heim+(english?'en.html?lang=en':'?lang=de')+(flash?'#zeit':'#rundgang')
    if(link.getAttribute('href')!==dest)link.setAttribute('href',dest)
    link.setAttribute('aria-label',english?'Back to the exhibition':'Zurück zur Ausstellung')
    if(flash){
     const first=flash.querySelector('h1'),small=flash.querySelector('small')
     if(small)small.textContent=english?'← Early 3D study · Celle':'← Früher Entwurf · Celle'
     if(first)first.innerHTML=english?'A Heartbeat <i>of Celle</i>':'Ein Herzschlag <i>von Celle</i>'
    }
   }
  }
  refresh()
  const watch=new MutationObserver(refresh)
  watch.observe(root,{attributes:true,attributeFilter:['lang']})
  if(link)watch.observe(link,{attributes:true,attributeFilter:['href']})
  if(document.querySelector('title'))watch.observe(document.querySelector('title'),{childList:true,characterData:true,subtree:true})
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true})
 else init()
})()
