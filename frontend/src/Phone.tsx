import {useEffect,useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {api,Button,notify,t} from './shared'
// Shown on the computer: a one-time code that opens this workspace on a phone
export function PhoneLink(){
 const [url,U]=useState<string|null>()
 const fresh=()=>api('/auth/phone','POST').then(r=>U(r.url)).catch(e=>{U(null);notify(e)})
 useEffect(()=>{fresh()},[])
 if(url===undefined)return <div className="empty">…</div>
 if(!url)return <p>{t('The phone connection is off. Close the black PromptFlow window, then double-click phone.bat in the app folder.','اتصال الهاتف متوقف. أغلق نافذة PromptFlow السوداء، ثم انقر مرتين على phone.bat في مجلد التطبيق.')}</p>
 return <div className="flex flex-col gap-4">
 <div className="bg-white p-3 rounded-xl self-center"><QRCodeSVG size={220} style={{width:220,height:220}} value={url}/></div>
 <ol className="list-decimal ps-5 flex flex-col gap-2">
 <li>{t('Connect your phone to the same Wi-Fi as this computer.','صِل هاتفك بشبكة الواي فاي نفسها.')}</li>
 <li>{t('Scan this code with the phone camera and open the link.','امسح الرمز بكاميرا الهاتف وافتح الرابط.')}</li>
 <li>{t('The first time, the browser warns that the connection is not private. Check that the address is the one below, then choose Advanced (or Show Details) and continue.','في المرة الأولى سيحذّرك المتصفح من أن الاتصال غير خاص. تأكد أن العنوان هو المكتوب أدناه، ثم اختر خيارات متقدمة وتابع.')}</li></ol>
 <code dir="ltr" className="self-center">{new URL(url).origin}</code>
 <small>{t('The code works once, for 10 minutes. Anyone who scans it can open your scripts, so do not share it.','يعمل الرمز مرة واحدة ولمدة ١٠ دقائق. من يمسحه يمكنه فتح نصوصك، فلا تشاركه.')}</small>
 <div className="row flex-wrap"><Button onClick={fresh}>{t('New code','رمز جديد')}</Button><Button onClick={()=>api('/auth/phone/disconnect','POST').then(()=>{notify(t('Phones disconnected','تم فصل الهواتف'));fresh()}).catch(notify)}>{t('Disconnect phones','فصل الهواتف')}</Button></div></div>
}
// Opened on the phone by the code
export function Pair(){
 const [error,E]=useState('')
 useEffect(()=>{const code=location.hash.slice(6);history.replaceState(null,'','/')
 api('/auth/pair','POST',{code}).then(()=>location.reload()).catch(e=>E(e.message))},[])
 return <main className="login"><div className="box"><img width="44" src="/logo.svg" alt=""/><h1>PromptFlow Studio</h1><p role="status">{error||t('Connecting…','جارٍ الاتصال…')}</p></div></main>
}
