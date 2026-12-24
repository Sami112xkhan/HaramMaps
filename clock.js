export const MAKKAH_TIME_ZONE='Asia/Riyadh'

const dialTime=new Intl.DateTimeFormat('en-GB',{
 timeZone:MAKKAH_TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'
})

export function makkahDial(date){
 const parts=dialTime.formatToParts(date)
 const hours=Number(parts.find(part=>part.type==='hour').value)
 const minutes=Number(parts.find(part=>part.type==='minute').value)
 return {hour:hours%12+minutes/60,minute:minutes}
}

export function clockLabel(date,language,makkah){
 return new Intl.DateTimeFormat(language,{
  hour:'numeric',minute:'2-digit',
  timeZone:makkah?MAKKAH_TIME_ZONE:undefined
 }).format(date)
}
