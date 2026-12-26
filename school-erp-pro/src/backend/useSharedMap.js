import {useStoredState} from '../storage';
import {useSharedRecords} from './useSharedRecords';
/** A keyed object ({key:value}) kept as one database record per key. With linked, each key is a student ID. */
export function useSharedMap(collection,localKey,kind,{linked=false}={}){
 const [local,saveLocal]=useStoredState(localKey,{}),[rows,saveRows,connection]=useSharedRecords(collection,localKey+'_rows',{kind});
 if(!connection.shared)return [local,saveLocal,connection];
 const map=Object.fromEntries(rows.map(({id:_id,kind:_kind,mapKey,studentId:_student,__version,...value})=>[mapKey,value]));
 const save=next=>saveRows([...Object.entries(next).map(([mapKey,value])=>{const id=kind+'_'+mapKey,old=rows.find(r=>r.id===id),clean=JSON.parse(JSON.stringify(value));return {...clean,id,mapKey,kind,...(linked?{studentId:mapKey}:{}),...(old?{__version:old.__version}:{})};}),...rows.filter(r=>!(r.mapKey in next))]);
 return [map,save,connection];
}
