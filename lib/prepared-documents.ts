export const materialOrigin='https://ozweego2.github.io/tutorspace';
export const isPreparedFile=(id:unknown):id is string=>typeof id==='string' && /^(?:lesson-)?(?:g(?:9|10|11)-(?:0[1-9]|1[0-2])|math-(?:7|8|9|senior)-[0-9])$/.test(id);
export function materialUrl(id:string){
 if(!isPreparedFile(id))throw Error('Неизвестный материал');
 return materialOrigin+'/math-homework/'+id+'.docx';
}
export async function fetchPrepared(id:string){
 const response=await fetch(materialUrl(id),{redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Файл курса временно недоступен. Повторите отправку.');
 const bytes=await response.arrayBuffer();
 if(new Uint8Array(bytes)[0]!==80 || new Uint8Array(bytes)[1]!==75)throw Error('Получен некорректный Word-файл.');
 return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
