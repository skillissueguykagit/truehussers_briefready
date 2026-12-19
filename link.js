/* BriefReady links: pack a small JSON object into a URL-safe string and back.
   Compressed with deflate when the browser supports it ("z" prefix), plain otherwise ("j" prefix).
   Nothing is sent to a server: the data lives in the link itself. */
const BRLink={
 b64(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
 unb64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');const bin=atob(s+'='.repeat((4-s.length%4)%4)),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out},
 async pipe(bytes,stream){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())},
 async pack(obj){const raw=new TextEncoder().encode(JSON.stringify(obj));
  if(typeof CompressionStream==='function'){try{return 'z'+this.b64(await this.pipe(raw,new CompressionStream('deflate-raw')))}catch(e){}}
  return 'j'+this.b64(raw)},
 async unpack(s){s=String(s||'').trim();const kind=s[0],bytes=this.unb64(s.slice(1));
  const raw=kind==='z'?await this.pipe(bytes,new DecompressionStream('deflate-raw')):bytes;
  return JSON.parse(new TextDecoder().decode(raw))}
};
