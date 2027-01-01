/* Concept A Liquid Glass — lite tier for blog + tools.
   Gooey nav droplet, jelly press on buttons/chips, waterline.
   No-op on /admin; never jelly inside forms or on form controls;
   readable cards/text untouched. ?calm=1 solid tier,
   ?motion=1 forces motion under reduced-motion preference. */
(function(){
"use strict";
if(/^\/admin(\/|$)/.test(location.pathname))return;
var q=new URLSearchParams(location.search);
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches&&!q.has("motion");
if(q.has("calm"))document.documentElement.classList.add("lg-calm");
var calm=document.documentElement.classList.contains("lg-calm");
document.addEventListener("pointerdown",function(e){
 if(reduced||calm)return;
 if(e.target.closest("form,input,textarea,select,[contenteditable]"))return;
 var t=e.target.closest("header nav a,.btn,.cta,.fav-chip,button.primary");
 if(!t||t.closest("form"))return;
 t.classList.remove("lg-jelly");void t.offsetWidth;t.classList.add("lg-jelly");
 setTimeout(function(){t.classList.remove("lg-jelly")},600);
},{passive:true});
function ready(fn){if(document.readyState!=="loading")fn();else document.addEventListener("DOMContentLoaded",fn)}
ready(function(){setTimeout(init,250)});
var lgTries=0;
function init(){
 var nav=document.querySelector("header nav");
 if(!nav&&lgTries++<24){setTimeout(init,300);return;}
 if(nav&&!calm&&innerWidth>640&&!document.getElementById("lg-droplet")){
  var drop=document.createElement("div");drop.id="lg-droplet";drop.setAttribute("aria-hidden","true");nav.prepend(drop);
  var links=[].slice.call(nav.querySelectorAll("a")).filter(function(a){return a.offsetParent!==null});
  function move(a){if(!a)return;var nr=nav.getBoundingClientRect(),r=a.getBoundingClientRect();
   if(!r.width)return;
   drop.style.width=r.width+"px";drop.style.opacity="1";
   drop.style.transform="translate("+(r.left-nr.left)+"px,-50%) scale(1.06,.94)";
   setTimeout(function(){drop.style.transform="translate("+(r.left-nr.left)+"px,-50%)"},180);}
  var current=links.filter(function(a){
    try{var u=new URL(a.href);return u.origin===location.origin&&(u.pathname===location.pathname||(location.pathname.indexOf("/blog")===0&&u.pathname==="/blog"))}catch(e){return false}})[0]
    ||links.filter(function(a){try{return new URL(a.href).origin===location.origin}catch(e){return false}})[0]||links[0];
  links.forEach(function(a){a.addEventListener("pointerenter",function(){move(a)});a.addEventListener("focus",function(){move(a)})});
  nav.addEventListener("pointerleave",function(){move(current)});
  move(current);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){move(current)});
  addEventListener("resize",function(){move(current)},{passive:true});
  setTimeout(function(){move(current)},600);
 }
 if(!document.querySelector(".lg-waterline")){
  var anchor=document.querySelector("main")||document.querySelector(".wrap>h1")||document.querySelector("h1");
  var header=document.querySelector("header");
  var wl=document.createElement("div");wl.className="lg-waterline";wl.setAttribute("aria-hidden","true");
  wl.innerHTML='<svg viewBox="0 0 2400 26" preserveAspectRatio="none"><path d="M0 13 Q 75 2 150 13 T 300 13 T 450 13 T 600 13 T 750 13 T 900 13 T 1050 13 T 1200 13 T 1350 13 T 1500 13 T 1650 13 T 1800 13 T 1950 13 T 2100 13 T 2250 13 T 2400 13" fill="none" stroke="rgba(103,232,249,.55)" stroke-width="1.6"/><path d="M0 18 Q 75 8 150 18 T 300 18 T 450 18 T 600 18 T 750 18 T 900 18 T 1050 18 T 1200 18 T 1350 18 T 1500 18 T 1650 18 T 1800 18 T 1950 18 T 2100 18 T 2250 18 T 2400 18" fill="none" stroke="rgba(52,245,165,.35)" stroke-width="1.2"/></svg>';
  if(header&&getComputedStyle(header).position==="fixed"){wl.classList.add("lg-waterline-fixed");document.body.appendChild(wl);}
  else if(header&&header.parentNode)header.after(wl);
  else if(anchor&&anchor.parentNode)anchor.before(wl);
 }
}
})();
