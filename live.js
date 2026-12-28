/* Live updates over Server-Sent Events. Each connection uses a one-minute ticket, so the sign-in
   token never appears in an address, and it reconnects by itself with growing pauses. */
window.eleveLive=function(base,path,token,onmessage){
  var es=null,closed=false,wait=1000,first=true,timer=null;
  function retry(){ if(closed) return; clearTimeout(timer); timer=setTimeout(open,wait); wait=Math.min(wait*2,60000); }
  function open(){
    if(closed||!token()) return;
    fetch(base+"/api/stream-ticket",{method:"POST",headers:{Authorization:"Bearer "+token()}}).then(function(r){
      if(r.status===401){ closed=true; return null; }
      if(!r.ok) throw 0; return r.json();
    }).then(function(j){
      if(!j||closed) return;
      es=new EventSource(base+path+"?t="+encodeURIComponent(j.ticket));
      es.onopen=function(){ wait=1000; if(!first) onmessage({data:"{}"}); first=false; }; /* catch up on anything missed */
      es.onmessage=onmessage;
      es.onerror=function(){ es.close(); retry(); };
    }).catch(retry);
  }
  open();
  return { close:function(){ closed=true; clearTimeout(timer); if(es) es.close(); } };
};
