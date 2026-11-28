import {getAccountBasics} from '@/lib/services/account';
import {AppIdentity} from './app-shell';

export async function AccountIdentity(){
 // Optional chrome metadata must not remove navigation when a data read fails.
 // Each protected page independently awaits the same verified account loader.
 const account=await getAccountBasics().catch(()=>null);
 if(!account)return null;
 return <AppIdentity language={account.settings.language==='en'?'en':'my'} name={account.profile.display_name}/>;
}
