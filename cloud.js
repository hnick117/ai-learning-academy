import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {getFirestore,doc,setDoc,onSnapshot,collection,serverTimestamp,runTransaction} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
const app=initializeApp({apiKey:"AIzaSyAjEuwIxOSp6vKiTbrBCSMvY9bmurqduVc",authDomain:"ai-learning-academy-cc048.firebaseapp.com",projectId:"ai-learning-academy-cc048",storageBucket:"ai-learning-academy-cc048.firebasestorage.app",messagingSenderId:"893933268182",appId:"1:893933268182:web:6e76fe550b2132a7d0ad77"});
const auth=getAuth(app),db=getFirestore(app);
export const login=()=>signInWithPopup(auth,new GoogleAuthProvider());
export const logout=()=>signOut(auth);
export const watchAuth=fn=>onAuthStateChanged(auth,fn);
export function watchProgress(uid,fn,error){return onSnapshot(collection(db,'users',uid,'progress'),s=>fn(Object.fromEntries(s.docs.map(d=>[d.id,d.data()]))),error);}
export function saveProgress(uid,day,data){
if(auth.currentUser?.uid!==uid)throw Error('請重新登入');
const ref=doc(db,'users',uid,'progress',String(day)),attempt=doc(collection(ref,'attempts'));
return runTransaction(db,async tx=>{const snap=await tx.get(ref),old=snap.data()||{};const wrongBank=[...new Set([...(old.wrongBank||old.wrong||[]),...data.wrong])];tx.set(ref,{...data,passed:!!old.passed||data.score>=80,bestScore:Math.max(old.bestScore||old.score||0,data.score),attemptCount:(old.attemptCount||0)+1,wrongBank,updatedAt:serverTimestamp()},{merge:true});tx.set(attempt,{score:data.score,wrong:data.wrong,answers:data.answers,createdAt:serverTimestamp()});});}
export function saveNote(uid,day,note){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');return setDoc(doc(db,'users',uid,'progress',String(day)),{note},{merge:true});}
export function saveFavorite(uid,day,favorite){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');return setDoc(doc(db,'users',uid,'progress',String(day)),{favorite},{merge:true});}
export function watchAttempts(uid,day,fn,error){return onSnapshot(collection(db,'users',uid,'progress',String(day),'attempts'),s=>fn(s.docs.map(d=>d.data()).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))),error);}

export function savePosition(uid,day){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');return setDoc(doc(db,'users',uid),{lastDay:day,updatedAt:serverTimestamp()},{merge:true});}
export const watchPosition=(uid,fn,error)=>onSnapshot(doc(db,'users',uid),s=>fn(s.data()?.lastDay),error);

export function markStudy(uid){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return setDoc(doc(db,'users',uid,'studyDays',day),{updatedAt:serverTimestamp()},{merge:true});}
export const watchStudy=(uid,fn,error)=>onSnapshot(collection(db,'users',uid,'studyDays'),s=>fn(s.size),error);
export const watchFinal=(uid,fn,error)=>onSnapshot(doc(db,'users',uid,'exams','final'),s=>fn(s.data()||null),error);
export function saveFinal(uid,data){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');const ref=doc(db,'users',uid,'exams','final'),attempt=doc(collection(ref,'attempts'));return runTransaction(db,async tx=>{const old=(await tx.get(ref)).data()||{};tx.set(ref,{...data,bestScore:Math.max(old.bestScore||0,data.score),passed:!!old.passed||data.score>=80,attemptCount:(old.attemptCount||0)+1,updatedAt:serverTimestamp()},{merge:true});tx.set(attempt,{...data,createdAt:serverTimestamp()});});}
