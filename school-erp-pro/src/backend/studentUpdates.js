import {createFirebaseRepository} from './firebaseRepository';
import {schoolFirebase} from './firebaseClient';
// Small groups keep each audited transaction inside the database rule limits.
export async function updateStudents(ids,change){
 const repo=createFirebaseRepository(schoolFirebase());await repo.membership();let done=0;
 for(let i=0;i<ids.length;i+=4){
  const rows=await Promise.all(ids.slice(i,i+4).map(id=>repo.read('students',id)));
  try{await repo.mutateMany(rows.map(row=>({collection:'students',id:row.id,classId:row.class_id,expectedVersion:row.version,data:change({...row.data,id:row.id}),mutationId:crypto.randomUUID()})));}
  catch(error){throw Error(`${done} विद्यार्थ्यांची नोंद जतन झाली. पुढची नोंद थांबली: ${error.message}`);}
  done+=rows.length;
 }
 return done;
}
