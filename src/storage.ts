import {empty,validate,mutate,decodeBackup,encodeBackup,MAX_BACKUP,type State} from "./model.ts";
export class Offline extends Error {constructor(){super("Browser storage is unavailable.");}}
let opening:Promise<IDBDatabase>|undefined;
function db(){
  if(!opening) opening=new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Offline());return;}
    const req=indexedDB.open("growbite-local",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("workspace");
    req.onsuccess=()=>{const result=req.result;result.onversionchange=()=>{result.close();opening=undefined;};resolve(result);};
    req.onerror=req.onblocked=()=>reject(new Offline());
  }).catch(error=>{opening=undefined;throw error;}) as Promise<IDBDatabase>;
  return opening;
}
export async function readState():Promise<State>{
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction("workspace","readonly"),req=tx.objectStore("workspace").get("state");
    req.onsuccess=()=>{try{resolve(req.result?validate(req.result):empty());}catch{reject(new Offline());}};
    req.onerror=()=>reject(new Offline());
  });
}
async function update(fn:(s:State)=>State){
  const database=await db();
  return new Promise<void>((resolve,reject)=>{
    const tx=database.transaction("workspace","readwrite"),store=tx.objectStore("workspace"),req=store.get("state");
    let reason:unknown;
    req.onsuccess=()=>{try{store.put(fn(req.result?validate(req.result):empty()),"state");}catch(e){reason=e;tx.abort();}};
    tx.oncomplete=()=>resolve();
    tx.onabort=tx.onerror=()=>reject(reason||new Offline());
  });
}
export async function request(path:string,method="GET",body:Record<string,any>={}){
  if(path==="/state"&&method==="GET")return readState();
  await update(s=>mutate(s,path,method,body));return {ok:true};
}
export async function exportBackup(){
  const data=encodeBackup(await readState());
  download(data,"growbite-backup-"+new Date().toISOString().slice(0,10)+".json","application/json");
}
export async function importBackup(file:File){
  if(file.size>MAX_BACKUP)throw new Error("Backup exceeds 25 MB.");
  const state=decodeBackup(await file.text());
  // A validated backup can replace even a damaged previous record.
  const database=await db();
  await new Promise<void>((resolve,reject)=>{
    const tx=database.transaction("workspace","readwrite");
    tx.objectStore("workspace").put(state,"state");
    tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(new Offline());
  });
}
export function download(data:string,name:string,type:string){
  const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function imageFile(file:File){
  if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)||file.size>3*1024*1024)throw new Error("Choose a PNG, JPEG, WebP or GIF image up to 3 MB.");
  return new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error("Image could not be read."));r.readAsDataURL(file);});
}
