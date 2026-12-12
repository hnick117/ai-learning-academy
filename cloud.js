import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {getFirestore,doc,setDoc,onSnapshot,collection,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
const app=initializeApp({apiKey:"AIzaSyAjEuwIxOSp6vKiTbrBCSMvY9bmurqduVc",authDomain:"ai-learning-academy-cc048.firebaseapp.com",projectId:"ai-learning-academy-cc048",storageBucket:"ai-learning-academy-cc048.firebasestorage.app",messagingSenderId:"893933268182",appId:"1:893933268182:web:6e76fe550b2132a7d0ad77"});
const auth=getAuth(app),db=getFirestore(app);
export const login=()=>signInWithPopup(auth,new GoogleAuthProvider());
export const logout=()=>signOut(auth);
export const watchAuth=fn=>onAuthStateChanged(auth,fn);
export function watchProgress(uid,fn,error){return onSnapshot(collection(db,'users',uid,'progress'),s=>fn(Object.fromEntries(s.docs.map(d=>[d.id,d.data()]))),error);}
export function saveProgress(uid,day,data){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');return setDoc(doc(db,'users',uid,'progress',String(day)),{...data,updatedAt:serverTimestamp()},{merge:true});}
export function savePosition(uid,day){if(auth.currentUser?.uid!==uid)throw Error('請重新登入');return setDoc(doc(db,'users',uid),{lastDay:day,updatedAt:serverTimestamp()},{merge:true});}
export const watchPosition=(uid,fn,error)=>onSnapshot(doc(db,'users',uid),s=>fn(s.data()?.lastDay),error);
