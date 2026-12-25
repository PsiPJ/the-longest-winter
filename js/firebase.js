// Firebase SDK connection, authentication, reads and revision-checked saves.

const timeout=(promise,ms,message)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(message)),ms))]).finally(()=>clearTimeout(timer))};
let sdk;
try{
 const [appMod,authMod,dbMod,config]=await timeout(Promise.all([
 import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
 import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
 import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js'),
 import('../config.js')]),15000,'Firebase did not load. Check the connection and make sure config.js is next to index.html.');
 sdk={...appMod,...authMod,...dbMod,config:config.firebaseConfig};
 const app=sdk.initializeApp(sdk.config),auth=sdk.getAuth(app),db=sdk.getFirestore(app),ref=sdk.doc(db,'campaigns','winter');
 let generation=0,unsub=null,revision=0,connectionTimer=null,authBusy=false,sessionTimer=null;
 function stop(){generation++;clearTimeout(connectionTimer);unsub?.();unsub=null;busy=false;return generation}
 const authMsg=e=>({'auth/missing-password':'Enter your password first.','auth/invalid-email':'Enter a valid email address.','auth/invalid-credential':'The email or password was incorrect. If you have not registered, choose Create account.','auth/user-not-found':'No account was found. Choose Create account if this is your first time.','auth/wrong-password':'Incorrect password.','auth/email-already-in-use':'An account already exists for this email. Use Sign in.','auth/weak-password':'Choose a password with at least six characters.','auth/too-many-requests':'Too many attempts. Please wait and try again.','auth/network-request-failed':'Unable to reach Firebase. Check your internet connection.','auth/operation-not-allowed':'Email/password sign-in is not enabled in Firebase.'}[e.code]||e.message||'Something went wrong. Please try again.');
 function clearPrivate(){authorized=false;state=fresh();revision=0;filter='all';clearGallery()}
 function applySnapshot(snap){const data=snap.exists()?snap.data():null;if(data&&(!Number.isInteger(data.revision)||data.revision<1))throw Error('Invalid campaign revision.');const v=data?.revision??0;if(authorized&&v<revision)return;state=data?normalize(data.state):fresh();revision=v;authorized=true}
 function setIssue(mode,email,message){clearPrivate();setAccount(mode,email,message)}
 function listen(user,gen){
   setAccount('checking',user.email);
   connectionTimer=setTimeout(()=>{if(gen===generation&&!authorized)setAccount('offline',user.email,'Waiting for the database. Click Retry access if the connection does not return.')},12000);
   unsub=sdk.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
     if(gen!==generation||snap.metadata.hasPendingWrites)return;
     if(snap.metadata.fromCache){if(authorized)setAccount('offline',user.email,'Showing the last confirmed progress. Editing resumes when Firebase reconnects.');return}
     clearTimeout(connectionTimer);
     try{applySnapshot(snap);setAccount('live',user.email)}catch(e){setIssue('offline',user.email,'Unable to read campaign data: '+e.message)}
   },e=>{
     if(gen!==generation)return;clearTimeout(connectionTimer);busy=false;
     if(e.code==='permission-denied'){setIssue('denied',user.email);authError('Firestore rejected your invitation. The host must publish this exact verified email in the rules.')}
     else{setIssue('offline',user.email);authError(e.message)}
   })
 }
 async function connect(user,{reload=false}={}){
   const gen=stop();clearPrivate();authError();el('saveNote').textContent='';
   if(!user){setAccount('guest');return}
   setAccount('checking',user.email,'Signed in. Checking your email verification…');
   try{
     if(reload)await timeout(sdk.reload(user),12000,'Could not refresh your account. Check your connection.');
     if(gen!==generation)return;
     if(!user.emailVerified){setAccount('unverified',user.email);return}
     await timeout(sdk.getIdToken(user,true),12000,'Could not refresh your verified sign-in token.');
     if(gen!==generation)return;
     listen(user,gen)
   }catch(e){if(gen===generation){setIssue('offline',user.email);authError(authMsg(e))}}
 }
 function lockAuth(value){authBusy=value;for(const b of document.querySelectorAll('#authForm button,#authActions button'))b.disabled=value}
 cloud={
   sign:async create=>{
     if(authBusy||access!=='guest')return;authError();
     if(!el('authForm').reportValidity())return;
     const email=el('email').value.trim(),password=el('password').value;
     if(create&&password.length<6){authError('Choose a password with at least six characters.');return}
     lockAuth(true);
     try{await (create?sdk.createUserWithEmailAndPassword(auth,email,password):sdk.signInWithEmailAndPassword(auth,email,password));el('password').value=''}
     catch(e){authError(authMsg(e))}
     finally{lockAuth(false)}
   },
   action:async action=>{
     if(authBusy)return;authError();const user=auth.currentUser;if(!user){setAccount('guest');return}
     lockAuth(true);try{
       if(action==='logout'){await sdk.signOut(auth);return}
       if(action==='verify'){await sdk.sendEmailVerification(user);if(auth.currentUser===user&&access==='unverified')el('connectionHelp').textContent='Verification email sent! Open the link in your inbox (or spam), return here, then click “I’ve verified my email”.'}
       if(action==='refresh')await connect(user,{reload:true})
     }catch(e){authError(authMsg(e))}finally{lockAuth(false)}
   },
   readQuest:async(album,key)=>{
     if(!hasData()||!validAlbum(album)||!keyList.includes(key))throw Error('Not authorized to view photos.');
     const gen=generation,snap=await sdk.getDocFromServer(sdk.doc(db,'campaigns','winter','albums',album,'submissions',key));
     if(gen!==generation||!hasData())throw Error('Session ended. Sign in again.');
     if(!snap.exists())throw Error('No screenshot record exists for this quest.');const data=snap.data();safePhotos(data);return data
   },
   readPhotos:async(album,metadata={},cache={})=>{
     if(!hasData()||!validAlbum(album))throw Error('Not authorized to view photos.');
     const gen=generation,result={},keys=Object.keys(metadata);
     for(let i=0;i<keys.length;i+=8){
       await Promise.all(keys.slice(i,i+8).map(async k=>{
         const expected=metadata[k],cached=cache[k];
         if(cached?.at===expected.at&&safePhotos(cached).length===expected.count){result[k]=cached;return}
         const snap=await sdk.getDocFromServer(sdk.doc(db,'campaigns','winter','albums',album,'submissions',k));
         if(!snap.exists())throw Error('A saved photo record is missing for '+k+'.');
         const data=snap.data();safePhotos(data);if(data.at!==expected.at||data.photos.length!==expected.count)throw Error('A quest changed while loading; refresh the Chronicle.');
         result[k]=data
       }));
       if(gen!==generation||!hasData())throw Error('Session ended. Sign in again.')
     }
     return result
   },
   readArchives:async()=>{
     if(!hasData())throw Error('Not authorized to view archives.');
     const gen=generation,snap=await sdk.getDocsFromServer(sdk.collection(db,'campaigns','winter','archives'));
     if(gen!==generation||!hasData())throw Error('Session ended. Sign in again.');
     return snap.docs.map(doc=>{const a=doc.data();if(!validAlbum(doc.id)||!validDate(a.archivedAt)||typeof a.title!=='string'||!isRecord(a.state)||a.state.albumId!==doc.id||!Array.isArray(a.state.players)||!Array.isArray(a.state.waves)||!isRecord(a.state.done)||!isRecord(a.catalog)||!isRecord(a.summary))throw Error('An archived season has invalid data.');return {...a,id:doc.id}}).sort((a,b)=>b.archivedAt.localeCompare(a.archivedAt))
   },
   save:async(next,extras={})=>{
     if(!canEdit())return false;
     const gen=generation,expected=revision,user=auth.currentUser;
     busy=true;el('saveNote').textContent='Saving your change…';render();
     try{
       next=normalize(next);
       await sdk.runTransaction(db,async tx=>{
         const snap=await tx.get(ref),actual=snap.exists()?snap.data().revision:0;
         if(actual!==expected)throw Error('Another player updated the kingdom first. Your change was not saved; please reopen or try again.');
         let archiveRef;
         if(extras.archive){archiveRef=sdk.doc(db,'campaigns','winter','archives',extras.archive.id);const old=await tx.get(archiveRef);if(old.exists())throw Error('This season has already been archived.')}
         if(extras.proof){const p=extras.proof;if(p.album!==next.albumId||!keyList.includes(p.key))throw Error('Invalid screenshot submission.');const proofRef=sdk.doc(db,'campaigns','winter','albums',p.album,'submissions',p.key);if(p.remove)tx.delete(proofRef);else{safePhotos(p.data);tx.set(proofRef,p.data)}}
         if(archiveRef)tx.set(archiveRef,extras.archive.data);
         tx.set(ref,{revision:expected+1,state:next,...(extras.proof?{questKey:extras.proof.key}:{}),...(extras.legacyImport?{legacyImport:true}:{})})
       });
       if(gen!==generation)return false;
       if(revision<=expected){state=next;revision=expected+1;authorized=true}
       if(extras.proof&&galleryAlbum===extras.proof.album){if(extras.proof.remove)delete galleryPhotos[extras.proof.key];else galleryPhotos[extras.proof.key]=extras.proof.data}
       el('saveNote').textContent=extras.archive?'✓ Season archived. Your new kingdom is ready.':'✓ Saved to the shared kingdom.';
       return true
     }catch(e){
       if(gen!==generation)return false;
       if(e.code==='permission-denied'&&(extras.proof||extras.archive)){
         el('saveNote').textContent='Not saved: Firebase denied the photo/archive write. Verify that the new Firestore rules were published and retry.';
       }else{
         el('saveNote').textContent='Not saved: '+e.message;
         if(e.code==='permission-denied'){setIssue('denied',user.email);authError('Firebase rejected the save. Check your invitation rules.')}
         else try{const snap=await timeout(sdk.getDocFromServer(ref),10000,'Could not reconnect to Firebase.');if(gen===generation)applySnapshot(snap)}
         catch(err){if(gen===generation){if(err.code==='permission-denied')setIssue('denied',user.email);else setAccount('offline',user.email)}}
       }
       return false
     }finally{if(gen===generation){busy=false;render()}}
   }

 };
 sessionTimer=setTimeout(()=>{if(access==='connecting')setAccount('failed','','Firebase did not return a session. Reload the website to retry.')},15000);
 sdk.onAuthStateChanged(auth,user=>{clearTimeout(sessionTimer);connect(user)},e=>{clearTimeout(sessionTimer);stop();clearPrivate();setAccount('failed');authError(authMsg(e))});
 window.addEventListener('offline',()=>{if(auth.currentUser&&authorized)setAccount('offline',auth.currentUser.email)});
}catch(e){cloud=null;authorized=false;setAccount('failed');authError(e.message)}
