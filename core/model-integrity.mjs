/** Fetch the pinned model and verify its SHA-256 before giving it to WASM. */
export async function verifiedModel(url,expected,signal){
 const r=await fetch(url,{signal});if(!r.ok)throw Error('Hand model HTTP '+r.status);
 const buffer=await r.arrayBuffer();if(buffer.byteLength<1000000||buffer.byteLength>30000000)throw Error('Unexpected hand model size');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==expected)throw Error('Hand model integrity check failed');
 return new Uint8Array(buffer);
}
