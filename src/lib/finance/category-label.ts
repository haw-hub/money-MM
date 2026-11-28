import type {Category} from './types';
const labels:Record<string,string>={
 'Food & Drinks':'အစားအသောက်','Transportation':'သွားလာရေး','Groceries':'စားသောက်ကုန်နဲ့ အိမ်သုံးပစ္စည်း',
 'Housing':'အိမ်ငှားခနဲ့ နေထိုင်စရိတ်','Utilities':'မီး၊ ရေနဲ့ အခြားအိမ်သုံးဝန်ဆောင်ခ','Shopping':'ဈေးဝယ်',
 'Family':'မိသားစုအတွက်','Healthcare':'ကျန်းမာရေး','Education':'ပညာရေး','Entertainment':'ဖျော်ဖြေရေး',
 'Internet & Mobile':'အင်တာနက်နဲ့ ဖုန်းဘေလ်','Subscriptions':'ပုံမှန်ကြေးပေး ဝန်ဆောင်မှုများ',
 'Travel':'ခရီးသွား','Gifts & Donations':'လက်ဆောင်နဲ့ အလှူ','Other':'အခြားအသုံးစရိတ်',
 'Salary':'လစာ','Freelance':'အလွတ်တန်းအလုပ်ဝင်ငွေ','Business':'စီးပွားရေးလုပ်ငန်းဝင်ငွေ',
 'Bonus':'အပိုဆုကြေး','Gift':'လက်ဆောင်ရငွေ','Other Income':'အခြားဝင်ငွေ',
};
// Display only: never rename stored records or user-created labels. Older
// fixtures/snapshots without the existing database marker retain their names.
export function categoryLabel(category:Category,language:'my'|'en'){
 return language==='my'&&category.is_default&&Object.hasOwn(labels,category.name)?labels[category.name]:category.name;
}
