// A conservative guard, not a complete personal-data detector. Users must review
// their text; uncertain bank/account-style strings must be entered manually.
export function normalizeMyanmar(text:string){
 const digits=text.replace(/[၀-၉]/g,c=>String('၀၁၂၃၄၅၆၇၈၉'.indexOf(c))).replace(/\b\d{1,3}(?:,\d{3})+\b/g,n=>n.replaceAll(',',''));
 return digits.replace(/(\d+(?:\.\d+)?)\s*(သိန်း|သောင်း)/g,(_all,n:string,unit:string)=>{
  const [whole,fraction='']=n.split('.'),denominator=BigInt(10)**BigInt(fraction.length),value=BigInt(whole+fraction)*BigInt(unit==='သိန်း'?100000:10000);
  if(value%denominator!==BigInt(0))throw new Error('AMBIGUOUS_AMOUNT');return (value/denominator).toString();
 });
}
export function privacyText(text:string){
 const normalized=normalizeMyanmar(text.normalize('NFC'));
 if(/(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|bearer\s+|AIza[\w-]+|gsk_[\w-]+|sk-[\w-]+|password|passcode|api.?key|\bpin\b|\botp\b|လျှို့ဝှက်|စကားဝှက်|နိုင်ငံသား|\d{1,2}\/[^\s]+\([^)]*\)|(?:\d[\s-]?){9,})/iu.test(normalized))throw new Error('SENSITIVE_INPUT');
 return normalized;
}
export function safeLabel(text:string){try{return privacyText(text).slice(0,140);}catch{return '[private label]';}}
