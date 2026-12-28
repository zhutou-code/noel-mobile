/* Local photo album persistence with IndexedDB; never uploads images. */
window.photoStore = (() => {
  const DB='noel-frame-photos',STORE='images',VERSION=1;
  let pending=null;
  function open(){
    if(pending)return pending;
    pending=new Promise((resolve,reject)=>{
      const req=indexedDB.open(DB,VERSION);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });return pending;
  }
  async function transaction(mode,action){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let req;try{req=action(store);}catch(e){reject(e);return;}if(req){req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);}else{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);}});}
  return {put:(key,value)=>transaction('readwrite',s=>s.put(value,key)),get:key=>transaction('readonly',s=>s.get(key)),remove:key=>transaction('readwrite',s=>s.delete(key)),list:async()=>transaction('readonly',s=>s.getAllKeys())};
})();
