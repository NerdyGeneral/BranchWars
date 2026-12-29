/* Synchronous dictionary compression for long local campaigns. Exported files
   always stay plain JSON. Codes avoid UTF-16 surrogate units in web storage. */
(function(root){
'use strict';
const prefix='BW43Z|',cap=55000;
function encode(s,dict,prev,out){
 const data=new TextEncoder().encode(s);
 let n=dict.size+256;
 for(const byte of data){
   if(prev===undefined){prev=byte;continue}
   const key=prev*256+byte,code=dict.get(key);
   if(code!==undefined){prev=code;continue}
   out+=String.fromCharCode(prev+32);prev=byte;
   if(n<cap)dict.set(key,n++);
 }
 return {prev,out};
}
function finish({out,prev}){return out+String.fromCharCode(prev+32)}
function pack(s){
 return s.length<2?s:finish(encode(s,new Map(),undefined,prefix));
}
// Between closes only the draft and navigation change. Keep the dictionary and
// pending code for the completed JSON game field. Appending each new draft is
// byte-identical to packing the entire record, including at the dictionary cap.
function packPrefix(head){
 const dict=new Map(),{prev,out}=encode(head,dict,undefined,prefix);
 const full=dict.size+256===cap;
 return tail=>{
   if(head.length+tail.length<2)return head+tail;
   return finish(encode(tail,full?dict:new Map(dict),prev,out));
 };
}
function unpack(s){
 if(!s?.startsWith(prefix))return s;
 const words=Array.from({length:256},(_,i)=>String.fromCharCode(i));
 let prev='',length=0,parts=[];
 for(let i=prefix.length;i<s.length;i++){
   const code=s.charCodeAt(i)-32;
   const entry=code===words.length&&prev&&code<cap?prev+prev[0]:words[code];
   if(!entry||(length+=entry.length)>64000000)throw Error('Incomplete local save.');
   parts.push(entry);
   if(prev&&words.length<cap)words.push(prev+entry[0]);
   prev=entry;
 }
 const raw=parts.join('');
 return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0)));
}
root.BWStorage={pack,unpack,packPrefix};
})(globalThis);
