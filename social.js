
import {auth,db,onAuthStateChanged} from './firebase-auth.js';
import {collection,doc,getDoc,getDocs,query,where,onSnapshot,setDoc,updateDoc,deleteDoc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,myProfile=null,users=[],friends=[],incoming=[],outgoing=[],invites=[],unsubs=[],presenceUnsubs=[],presence={},selected=null,presenceTimer=null,inviteReady=false;
const overlay=$('friendsOverlay'),message=t=>{if($('friendsMessage'))$('friendsMessage').textContent=t||'';};
const avatarUrl=p=>p?.avatar?`avatars/${encodeURIComponent(p.avatar)}.svg`:'';
function show(el){el?.classList.remove('hidden');el?.setAttribute('aria-hidden','false');}
function hide(el){el?.classList.add('hidden');el?.setAttribute('aria-hidden','true');}
function initials(p){return (p?.displayName||p?.username||'P').trim().slice(0,1).toUpperCase();}
function online(uid){const p=presence[uid];const seen=p?.lastSeen?.toDate?p.lastSeen.toDate().getTime():0;return p?.online===true&&Date.now()-seen<150000;}
function lastSeen(uid){const v=presence[uid]?.lastSeen;return v?.toDate?v.toDate():null;}
function timeAgo(date){if(!date)return 'Last seen unavailable';const mins=Math.max(0,Math.floor((Date.now()-date.getTime())/60000));if(mins<1)return 'Last seen just now';if(mins<60)return `Last seen ${mins}m ago`;const h=Math.floor(mins/60);if(h<24)return `Last seen ${h}h ago`;return `Last seen ${Math.floor(h/24)}d ago`;}
function avatarMarkup(p,small=false){const src=avatarUrl(p);return `<span class="social-avatar ${small?'small':''}">${src?`<img src="${src}" alt="">`:esc(initials(p))}</span>`;}
function badge(){const n=incoming.length+invites.length;const b=$('socialBadge');if(b){b.textContent=n>99?'99+':String(n);b.classList.toggle('hidden',!n);}const dot=$('notificationDot');dot?.classList.toggle('hidden',!n);}
function row(p,sub,buttons=[],click){const el=document.createElement('div');el.className='social-player-row';el.tabIndex=click?0:-1;el.innerHTML=`${avatarMarkup(p)}<div class="social-player-copy"><strong>${esc(p.displayName||'@'+p.username)}</strong><small>@${esc(p.username||'unknown')} · ${esc(sub)}</small></div><div class="social-player-actions"></div>`;if(click){el.addEventListener('click',click);el.addEventListener('keydown',e=>{if(e.key==='Enter')click();});}const actions=el.querySelector('.social-player-actions');buttons.forEach(({label,icon,kind,fn,title})=>{const b=document.createElement('button');b.type='button';b.className=kind||'';b.textContent=icon||label;b.title=title||label;b.setAttribute('aria-label',title||label);b.addEventListener('click',e=>{e.stopPropagation();fn();});actions.append(b);});return el;}
function openPanel(){if(!me){location.href='signin.html?mode=login&next=index.html';return;}document.getElementById('sidebar')?.classList.remove('open');document.body.classList.remove('mobile-nav-open');show(overlay);$('playerSearch')?.focus();renderAll();}
function openNotifications(){if(!me){location.href='signin.html?mode=login&next=index.html';return;}document.getElementById('sidebar')?.classList.remove('open');document.body.classList.remove('mobile-nav-open');renderNotifications();show($('notificationsOverlay'));}
$('openFriends')?.addEventListener('click',openPanel);
$('openFriendsList')?.addEventListener('click',()=>{openPanel();$('playerSearch').value='';renderSearch();$('friendList')?.scrollIntoView({block:'nearest'});});
$('closeFriends')?.addEventListener('click',()=>hide(overlay));
overlay?.addEventListener('click',e=>{if(e.target===overlay)hide(overlay);});
$('openNotifications')?.addEventListener('click',openNotifications);
$('closeNotifications')?.addEventListener('click',()=>hide($('notificationsOverlay')));
$('notificationsOverlay')?.addEventListener('click',e=>{if(e.target===$('notificationsOverlay'))hide($('notificationsOverlay'));});
$('openFriendChat')?.addEventListener('click',()=>alert('Chat with friends is under development. We’ll bring it to OMNI GAMES soon!'));
$('playerSearch')?.addEventListener('input',renderSearch);
$('closePlayerDetail')?.addEventListener('click',()=>hide($('socialDetailOverlay')));
$('socialDetailOverlay')?.addEventListener('click',e=>{if(e.target===$('socialDetailOverlay'))hide($('socialDetailOverlay'));});
$('closeNotifications')?.addEventListener('click',()=>hide($('notificationsOverlay')));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){hide(overlay);hide($('notificationsOverlay'));hide($('socialDetailOverlay'));}});

function renderSearch(){
 const box=$('playerResults');if(!box)return;box.innerHTML='';const term=($('playerSearch')?.value||'').trim().toLowerCase();
 if(!term){box.innerHTML='<p class="friends-empty">Search by username or paste a player UID.</p>';return;}
 const found=users.filter(p=>(p.username||'').toLowerCase().includes(term)||p.uid?.toLowerCase()===term).filter(p=>p.uid!==me?.uid).slice(0,25);
 if(!found.length){box.innerHTML='<p class="friends-empty">No matching players found.</p>';return;}
 found.forEach(p=>{
  const f=friends.find(x=>(x.memberUids||[]).includes(p.uid));
  const req=outgoing.find(x=>x.toUid===p.uid&&x.status==='pending');
  const reverse=incoming.find(x=>x.fromUid===p.uid&&x.status==='pending');
  const sub=online(p.uid)?`● Online${presence[p.uid]?.currentGame?' · Playing '+presence[p.uid].currentGame:''}`:timeAgo(lastSeen(p.uid));
  let actions=[];
  if(f)actions=[{icon:'✓',title:'Already friends',kind:'is-friend',fn:()=>{}}];
  else if(reverse)actions=[{icon:'✓',title:'Accept request',kind:'social-add',fn:()=>acceptRequest(reverse)}];
  else if(req)actions=[{icon:'…',title:'Request pending',kind:'is-pending',fn:()=>{}}];
  else actions=[{icon:'＋',title:'Send friend request',kind:'social-add',fn:()=>sendRequest(p)}];
  box.append(row(p,sub,actions,()=>showPlayer(p)));
 });
}
async function sendRequest(p){try{const id=`${me.uid}_${p.uid}`,ref=doc(db,'friendRequests',id),existing=await getDoc(ref);if(existing.exists()){if(existing.data().status==='rejected')await updateDoc(ref,{status:'pending',updatedAt:serverTimestamp()});else{message('A request already exists.');return;}}else await setDoc(ref,{fromUid:me.uid,toUid:p.uid,fromUsername:myProfile.username,toUsername:p.username,status:'pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});message(`Friend request sent to @${p.username}.`);}catch(e){message(e.code==='permission-denied'?'Firestore blocked this request. Check the updated Firestore rules.':e.message);}}
async function acceptRequest(r){try{await runTransaction(db,async tx=>{const rr=doc(db,'friendRequests',r.id),snap=await tx.get(rr);if(!snap.exists()||snap.data().status!=='pending'||snap.data().toUid!==me.uid)throw Error('Request is no longer available.');tx.update(rr,{status:'accepted',updatedAt:serverTimestamp()});tx.set(doc(db,'friendships',r.id),{memberUids:[r.fromUid,r.toUid],usernames:[r.fromUsername||'player',r.toUsername||myProfile.username],createdAt:serverTimestamp()});});message('Friend added successfully.');}catch(e){message(e.message);}}
async function rejectRequest(r){try{await updateDoc(doc(db,'friendRequests',r.id),{status:'rejected',updatedAt:serverTimestamp()});}catch(e){message(e.message);}}
async function challenge(p){try{const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';for(let i=0;i<6;i++)code+=chars[Math.floor(Math.random()*chars.length)];await setDoc(doc(db,'multiplayerRooms',code),{game:'chess',code,hostUid:me.uid,guestUid:null,invitedUid:p.uid,whiteUid:me.uid,blackUid:null,hostName:myProfile.displayName||myProfile.username,guestName:null,status:'waiting',fen:'start',moves:[],turn:'w',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});location.href=`online-chess.html?room=${code}`;}catch(e){message(e.message);}}
function showPlayer(p){
 selected=p;const pr=presence[p.uid]||p;const avatar=$('detailAvatar');avatar.innerHTML=avatarUrl(p)?`<img src="${avatarUrl(p)}" alt="">`:esc(initials(p));
 $('detailName').textContent=p.displayName||p.username||'Player';$('detailHandle').textContent=`@${p.username||'unknown'} · UID ${p.uid}`;
 $('detailStats').innerHTML=`<div><b>${Number(p.wins||0)}</b><small>Wins</small></div><div><b>${Number(p.losses||0)}</b><small>Losses</small></div><div><b>${esc(p.ageGroup||'—')}</b><small>Age group</small></div>`;const achievements=[];if(Number(p.wins||0)>=1)achievements.push('🏆 First Victory');if(Number(p.wins||0)>=5)achievements.push('⚡ Rising Champion');if(Number(p.wins||0)>=10)achievements.push('👑 Chess Veteran');$('detailAchievements').textContent=achievements.length?`Achievements · ${achievements.join(' · ')}`:'Achievements · Your journey starts here';
 $('detailPresence').textContent=online(p.uid)?`● Online${pr.currentGame?' · Playing '+pr.currentGame:''}`:timeAgo(lastSeen(p.uid));
 const actions=$('detailActions');actions.innerHTML='';
 const isFriend=friends.some(f=>(f.memberUids||[]).includes(p.uid));
 const pending=outgoing.some(r=>r.toUid===p.uid);const reverse=incoming.find(r=>r.fromUid===p.uid);
 if(reverse){const b=document.createElement('button');b.textContent='✓ Accept request';b.onclick=()=>acceptRequest(reverse);actions.append(b);}else if(!isFriend&&!pending){const b=document.createElement('button');b.textContent='＋ Add friend';b.onclick=()=>sendRequest(p);actions.append(b);}
 if(isFriend){const b=document.createElement('button');b.textContent='♟ Challenge to chess';b.onclick=()=>challenge(p);actions.append(b);}
 show($('socialDetailOverlay'));
}
function renderRequests(){const box=$('friendRequests');if(!box)return;box.innerHTML='';$('requestCount').textContent=incoming.length?`(${incoming.length})`:'';if(!incoming.length){box.innerHTML='<p class="friends-empty">No incoming requests.</p>';return;}incoming.forEach(r=>{const p=users.find(x=>x.uid===r.fromUid)||{uid:r.fromUid,username:r.fromUsername||'player'};box.append(row(p,'Wants to be your friend',[{icon:'✓',title:'Accept',kind:'social-add',fn:()=>acceptRequest(r)},{icon:'×',title:'Reject',kind:'social-remove',fn:()=>rejectRequest(r)}],()=>showPlayer(p)));});}
function renderOutgoing(){const box=$('outgoingRequests');if(!box)return;box.innerHTML='';if(!outgoing.length){box.innerHTML='<p class="friends-empty">No sent requests.</p>';return;}outgoing.forEach(r=>{const p=users.find(x=>x.uid===r.toUid)||{uid:r.toUid,username:r.toUsername};box.append(row(p,'Request sent',[{icon:'×',title:'Cancel request',kind:'social-remove',fn:()=>deleteDoc(doc(db,'friendRequests',r.id))}],()=>showPlayer(p)));});}
function renderFriends(){const box=$('friendList');if(!box)return;box.innerHTML='';if(!friends.length){box.innerHTML='<p class="friends-empty">No friends yet. Search for players above.</p>';return;}friends.forEach(f=>{const i=f.memberUids.indexOf(me.uid),uid=f.memberUids[i===0?1:0],name=f.usernames?.[i===0?1:0]||'friend',p=users.find(x=>x.uid===uid)||{uid,username:name};box.append(row(p,online(uid)?'● Online':timeAgo(lastSeen(uid)),[{icon:'♟',title:'Challenge to chess',kind:'social-add',fn:()=>challenge(p)}],()=>showPlayer(p)));});}
function renderInvites(){const box=$('gameInvitations');if(!box)return;box.innerHTML='';if(!invites.length){box.innerHTML='<p class="friends-empty">No pending game invitations.</p>';return;}invites.forEach(r=>{const p=users.find(x=>x.uid===r.hostUid)||{uid:r.hostUid,username:r.hostName||'friend'};box.append(row(p,'Chess challenge',[{label:'Accept & play',kind:'social-add',fn:async()=>{try{await runTransaction(db,async tx=>{const ref=doc(db,'multiplayerRooms',r.id),snap=await tx.get(ref);if(!snap.exists()||snap.data().status!=='waiting'||snap.data().invitedUid!==me.uid)throw Error('Invitation expired.');tx.update(ref,{guestUid:me.uid,blackUid:me.uid,guestName:myProfile.displayName||myProfile.username,status:'playing',updatedAt:serverTimestamp()});});location.href=`online-chess.html?room=${r.id}`;}catch(e){message(e.message);}}},{icon:'×',title:'Decline',kind:'social-remove',fn:()=>updateDoc(doc(db,'multiplayerRooms',r.id),{status:'declined',updatedAt:serverTimestamp()})}],()=>showPlayer(p)));});}
function renderRail(){const box=$('friendsRailList');if(!box)return;box.innerHTML='';const allFriends=friends.map(f=>{const i=f.memberUids.indexOf(me.uid),uid=f.memberUids[i===0?1:0],name=f.usernames?.[i===0?1:0]||'friend';return users.find(p=>p.uid===uid)||{uid,username:name};});const onlineCount=allFriends.filter(p=>online(p.uid)).length;$('onlineFriendCount').textContent=`${onlineCount} online`;if(!allFriends.length){box.innerHTML='<span class="rail-empty">Add friends to see them here</span>';return;}allFriends.forEach(p=>{const b=document.createElement('button');b.className='rail-friend';b.type='button';b.innerHTML=`${avatarMarkup(p,true)}${online(p.uid)?'<i class="online-indicator"></i>':''}`;b.title='@'+p.username;b.addEventListener('click',()=>showPlayer(p));box.append(b);});}
function renderNotifications(){const box=$('notificationsList');if(!box)return;box.innerHTML='';const items=[...incoming.map(r=>({type:'request',r})),...invites.map(r=>({type:'invite',r}))];if(!items.length){box.innerHTML='<p class="friends-empty">You're all caught up.</p>';return;}items.forEach(item=>{if(item.type==='request'){const r=item.r,p=users.find(x=>x.uid===r.fromUid)||{uid:r.fromUid,username:r.fromUsername};box.append(row(p,'Friend request',[{icon:'✓',title:'Accept',kind:'social-add',fn:()=>acceptRequest(r)},{icon:'×',title:'Reject',kind:'social-remove',fn:()=>rejectRequest(r)}],()=>showPlayer(p)));}else{const r=item.r,p=users.find(x=>x.uid===r.hostUid)||{uid:r.hostUid,username:r.hostName};box.append(row(p,'Game invitation',[{label:'View',kind:'social-add',fn:()=>{hide($('notificationsOverlay'));openPanel();$('gameInvitations')?.scrollIntoView({behavior:'smooth'});}},{icon:'×',title:'Decline invitation',kind:'social-remove',fn:()=>updateDoc(doc(db,'multiplayerRooms',r.id),{status:'declined',updatedAt:serverTimestamp()})}],()=>showPlayer(p)));}});}
function renderAll(){renderSearch();renderRequests();renderOutgoing();renderFriends();renderInvites();renderRail();renderNotifications();renderAgeGroups();badge();}
function renderAgeGroups(){const el=$('ageGroupStats');if(!el)return;const counts={};users.forEach(p=>{if(p.ageGroup)counts[p.ageGroup]=(counts[p.ageGroup]||0)+1;});const line=Object.entries(counts).sort((a,b)=>a[0].localeCompare(b[0])).map(([g,n])=>`${g}: ${n}`).join('  ·  ');el.innerHTML=`<strong>Community age groups</strong><span>${esc(line||'Age-group stats will appear as players join.')}</span>`;}
function subscribePresence(){presenceUnsubs.forEach(fn=>fn());presenceUnsubs=[];users.forEach(p=>{presenceUnsubs.push(onSnapshot(doc(db,'publicProfiles',p.uid),snap=>{if(snap.exists())presence[p.uid]=snap.data();renderAll();}));});}
function loadSocial(user){
 unsubs.forEach(fn=>fn());unsubs=[];presenceUnsubs.forEach(fn=>fn());presenceUnsubs=[];presence={};
 const qIn=query(collection(db,'friendRequests'),where('toUid','==',user.uid));
 const qOut=query(collection(db,'friendRequests'),where('fromUid','==',user.uid));
 const qFriends=query(collection(db,'friendships'),where('memberUids','array-contains',user.uid));
 const qInv=query(collection(db,'multiplayerRooms'),where('invitedUid','==',user.uid));
 unsubs.push(onSnapshot(qIn,s=>{incoming=s.docs.map(d=>({id:d.id,...d.data()})).filter(r=>r.status==='pending');renderAll();}));
 unsubs.push(onSnapshot(qOut,s=>{outgoing=s.docs.map(d=>({id:d.id,...d.data()})).filter(r=>r.status==='pending');renderAll();}));
 unsubs.push(onSnapshot(qFriends,s=>{friends=s.docs.map(d=>({id:d.id,...d.data()}));renderAll();}));
 unsubs.push(onSnapshot(qInv,s=>{const was=new Set(invites.map(x=>x.id));const first=!inviteReady;inviteReady=true;invites=s.docs.map(d=>({id:d.id,...d.data()})).filter(r=>r.status==='waiting');renderAll();const fresh=invites.find(x=>!was.has(x.id));if(!first&&fresh&&document.visibilityState==='visible')showInvitePopup(fresh);}));
}
function showInvitePopup(r){const el=$('inviteToast');if(!el||!r)return;el.innerHTML=`<b>♟ Chess invitation</b><span>${esc(r.hostName||'A friend')} challenged you!</span><div><button id="popupAccept">Accept</button><button id="popupLater">Later</button></div>`;el.classList.remove('hidden');$('popupLater').onclick=()=>el.classList.add('hidden');$('popupAccept').onclick=()=>{el.classList.add('hidden');openPanel();$('gameInvitations')?.scrollIntoView({behavior:'smooth'});};}
async function setPresence(user,profile,onlineState){
 try{await setDoc(doc(db,'publicProfiles',user.uid),{uid:user.uid,username:profile.username,displayName:profile.displayName||profile.username,avatar:profile.avatar||'avatar-01',ageGroup:profile.ageGroup||null,online:onlineState,lastSeen:serverTimestamp(),currentGame:onlineState?(location.pathname.includes('online-chess')?'OMNI Chess':null):null},{merge:true});}catch(e){console.warn('Presence update failed',e);}
}
function setupSearch(){
 const toggle=$('searchToggle'),pop=$('gameSearchPopover'),input=$('searchInput');if(!toggle||!pop||!input)return;
 toggle.addEventListener('click',()=>{const open=pop.hidden;pop.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)input.focus();else{input.value='';input.dispatchEvent(new Event('input'));}});
 document.addEventListener('click',e=>{if(!pop.contains(e.target)&&e.target!==toggle&&!toggle.contains(e.target)){pop.hidden=true;toggle.setAttribute('aria-expanded','false');}});
}
function renderTop(user){$('socialTopActions')?.toggleAttribute('hidden',!user);}
onAuthStateChanged(auth,async user=>{
 me=user;
 if(!user){inviteReady=false;if(presenceTimer)clearInterval(presenceTimer);presenceTimer=null;unsubs.forEach(fn=>fn());unsubs=[];presenceUnsubs.forEach(fn=>fn());presenceUnsubs=[];users=[];friends=[];incoming=[];outgoing=[];invites=[];renderTop(null);badge();return;}
 try{
  const snap=await getDoc(doc(db,'users',user.uid));myProfile=snap.exists()?snap.data():{};
  await setPresence(user,myProfile,true);if(presenceTimer)clearInterval(presenceTimer);presenceTimer=setInterval(()=>{if(me?.uid===user.uid)setPresence(user,myProfile,true);},60000);
  const all=await getDocs(collection(db,'publicProfiles'));users=all.docs.map(d=>d.data()).filter(p=>p.uid!==user.uid);
  renderTop(user);loadSocial(user);subscribePresence();renderAll();
  window.addEventListener('pagehide',()=>setPresence(user,myProfile,false),{once:true});
 }catch(e){console.error('Social setup',e);renderTop(user);}
});
setupSearch();
