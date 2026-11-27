export const RECEIPT_MAX_BYTES=8*1024*1024;
export const RECEIPT_MAX_PIXELS=20_000_000;
export async function validateReceipt(file:File){
 if(!file.size||file.size>RECEIPT_MAX_BYTES)throw new Error('RECEIPT_SIZE');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const png=[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);
 const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 if(!(file.type==='image/jpeg'&&jpeg||file.type==='image/png'&&png||file.type==='image/webp'&&webp))throw new Error('RECEIPT_TYPE');
}
// Only decoded pixels reach OCR. EXIF/location/filename are never forwarded.
export async function receiptCanvas(file:File){
 await validateReceipt(file);
 const image=await createImageBitmap(file);
 try{
  if(!image.width||!image.height||image.width*image.height>RECEIPT_MAX_PIXELS)throw new Error('RECEIPT_DIMENSIONS');
  const scale=Math.min(1,2200/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d');if(!context)throw new Error('RECEIPT_UNAVAILABLE');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
 }finally{image.close();}
}
