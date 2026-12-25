/* Tells the browser where "three" and "cannon-es" live. Served by the studio server: local copies.
   Opened straight from a folder (file://), browsers refuse local modules, so the CDN copies are used. */
(function(){
  var LOCAL='{"imports":{"three":"/vendor/three/three.module.min.js","three/addons/":"/vendor/three/addons/","cannon-es":"/vendor/cannon-es.js"}}';
  var CDN='{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/","cannon-es":"https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js"}}';
  var s=document.createElement("script"); s.type="importmap"; s.textContent=location.protocol==="file:"?CDN:LOCAL;
  document.currentScript.after(s);
})();
