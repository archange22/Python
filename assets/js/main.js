/* DIGI'PRO — interactions, accessibility and contact brief */
(()=>{'use strict';
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const menuButton=document.querySelector('.menu-btn');
const navigation=document.querySelector('.nav');
if(menuButton&&navigation){
 const closeMenu=()=>{navigation.classList.remove('open');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Ouvrir le menu');menuButton.textContent='☰'};
 menuButton.addEventListener('click',()=>{const opened=navigation.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(opened));menuButton.setAttribute('aria-label',opened?'Fermer le menu':'Ouvrir le menu');menuButton.textContent=opened?'×':'☰'});
 navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu()});
 window.addEventListener('resize',()=>{if(window.innerWidth>800)closeMenu()},{passive:true});
}
const progress=document.createElement('div');progress.id='scroll-progress';progress.setAttribute('aria-hidden','true');document.body.appendChild(progress);
const header=document.querySelector('.header');let ticking=false;
const updateScroll=()=>{const max=document.documentElement.scrollHeight-window.innerHeight;progress.style.width=(max>0?Math.min(100,window.scrollY/max*100):0)+'%';if(header)header.classList.toggle('is-scrolled',window.scrollY>12);ticking=false};
window.addEventListener('scroll',()=>{if(!ticking){window.requestAnimationFrame(updateScroll);ticking=true}},{passive:true});updateScroll();
const revealTargets=document.querySelectorAll('.reveal,.page-hero,.home-intro,.service-bottom,.home-cta,.about-panel,.process-section,.contact-info,.contact-form,.footer');
if('IntersectionObserver'in window&&!reduce){
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}}),{threshold:.1,rootMargin:'0px 0px -35px 0px'});
 revealTargets.forEach(element=>{element.classList.add('reveal');observer.observe(element)});
 document.querySelectorAll('.home-cards,.service-page-grid,.steps').forEach(group=>Array.from(group.children).forEach((element,index)=>element.style.transitionDelay=Math.min(index*85,340)+'ms'));
}else{revealTargets.forEach(element=>element.classList.add('visible'))}
if(!reduce&&window.matchMedia('(hover:hover) and (pointer:fine)').matches){
 document.querySelectorAll('.home-card,.service-large').forEach(card=>card.addEventListener('pointermove',event=>{const rect=card.getBoundingClientRect();card.style.setProperty('--spot-x',(event.clientX-rect.left)+'px');card.style.setProperty('--spot-y',(event.clientY-rect.top)+'px')},{passive:true}));
}
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{const selector=link.getAttribute('href');if(!selector||selector==='#')return;const target=document.querySelector(selector);if(target){event.preventDefault();target.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'})}}));
const form=document.querySelector('.contact-form');
if(form){
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(!form.reportValidity())return;
  const values=Array.from(new FormData(form).entries());
  const body=values.map(([key,value])=>key+' : '+value).join('\n');
  const subject=encodeURIComponent('Demande de devis — DIGI’PRO');
  const mailto='mailto:archangekouaho@gmail.com?subject='+subject+'&body='+encodeURIComponent(body);
  const note=form.querySelector('.form-note');
  if(note)note.textContent='Votre application e-mail va s’ouvrir avec votre brief prérempli. Vérifiez le message puis appuyez sur Envoyer.';
  window.location.href=mailto;
 });
}
if(!reduce){
 document.querySelectorAll('a[href]').forEach(link=>{
  const href=link.getAttribute('href');
  if(!href||href[0]==='#'||/^(mailto:|tel:|javascript:)/i.test(href)||link.target==='_blank')return;
  let url;try{url=new URL(href,window.location.href)}catch{return}
  if(url.origin!==window.location.origin||!(/\.html?$/.test(url.pathname)))return;
  link.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();document.body.classList.add('page-leaving');window.setTimeout(()=>{window.location.href=url.href},160);
  });
 });
}
})();