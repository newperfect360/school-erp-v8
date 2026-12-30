import { browserSessionPersistence, setPersistence, signInWithEmailAndPassword, sendPasswordResetEmail, confirmPasswordReset, verifyPasswordResetCode, EmailAuthProvider, reauthenticateWithCredential, updatePassword, signOut } from 'firebase/auth';
import { schoolFirebase } from './firebaseClient';
import {tenantAuthEnabled,tenantRequest,selectSchool,selectConfiguredSchool} from './tenantAuth';

export const authMessage = error => error?.code === 'auth/too-many-requests'
  ? 'खूप वेळा प्रयत्न झाले. काही मिनिटांनी पुन्हा प्रयत्न करा किंवा "पासवर्ड विसरलात?" वापरा.'
  : ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(error?.code) ? 'ईमेल किंवा पासवर्ड चुकीचा आहे. "पासवर्ड विसरलात?" वरून नवीन पासवर्ड ठरवता येईल.'
  : error?.code === 'auth/network-request-failed' ? 'इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.'
  : error?.code === 'auth/user-disabled' ? 'हे खाते बंद केलेले आहे. शाळेच्या प्रशासकाशी संपर्क साधा.'
  : 'हे काम पूर्ण झाले नाही. माहिती तपासा किंवा शाळेच्या प्रशासकाशी संपर्क साधा.';

export async function signIn(email, password, udise='') {
  const { auth } = schoolFirebase();
  if(tenantAuthEnabled){
    let resolved=null;
    try{resolved=await tenantRequest('identifier',udise.trim(),email);}
    catch(error){if(!error.unavailable)throw error;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw Error('सध्या युजर आयडी किंवा मोबाईलने लॉगिन होत नाही. खात्याचा पूर्ण ईमेल टाका.');}
    if(auth.currentUser)await signOut(auth);
    if(resolved){selectSchool(resolved.school);email=resolved.email;}else selectConfiguredSchool(udise.trim());
  }
  await setPersistence(auth, browserSessionPersistence);
  const credential=await signInWithEmailAndPassword(auth, email.trim(), password);
  // useSchoolSession performs tenant verification before publishing a session.
  // Avoid a second concurrent verifier signing out a valid session during navigation.
  return credential;
}
export async function forgotPassword(email) {
  const { auth } = schoolFirebase();
  try { await sendPasswordResetEmail(auth, email.trim()); }
  catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
}
function checkPassword(password) {
  if (password.length < 12 || password.length > 128) throw Error('Use a password between 12 and 128 characters.');
  // Firebase enforces the configured server-side policy on update/reset.
}
export async function resetPassword(code, password) {
  const { auth } = schoolFirebase();
  checkPassword(password);
  await verifyPasswordResetCode(auth, code);
  await confirmPasswordReset(auth, code, password);
}
export async function changePassword(current, next) {
  const { auth } = schoolFirebase();
  if (!auth.currentUser?.email) throw Error('Sign in again.');
  checkPassword(next);
  if (current === next) throw Error('Choose a different password.');
  await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current));
  await updatePassword(auth.currentUser, next);
  await signOut(auth);
}
