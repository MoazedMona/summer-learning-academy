/* Device-local celebrations. No ads, leaderboards, spending, or extra data transfer. */
const rewardDefinitions=[
 ['first','🌱','First Step','Submit your first answer',1,'total'],
 ['memory','🧠','Memory Explorer','Complete 10 memory rounds',10,'memory'],
 ['reader','📚','Book Explorer','Answer 20 comprehension questions',20,'reading'],
 ['readerTime','📖','Reading Champion','Read for 10 minutes on any day',600,'readTime'],
 ['words','🔎','Word Collector','Save 5 words for vocabulary practice or mark them known',5,'words'],
 ['math','📐','Maths Explorer','Complete 20 maths questions',20,'math'],
 ['curious','💡','Curious Learner','Complete 10 answers with support',10,'supported'],
 ['focus','🎯','Independent Thinker','Answer 25 questions independently',25,'independent'],
 ['comeback','💪','Keep Going','Return to a skill and answer it independently after needing practice',1,'comebacks'],
 ['mission','🥉','Mission Complete','Complete an academic mission of 20 questions',1,'missions'],
 ['cup','🏅','Daily Cup','Complete your first daily checkpoint',1,'cups'],
 ['streak','🔥','Three-Day Explorer','Practise on 3 consecutive days',3,'bestStreak'],
 ['five','🥇','Five-Day Champion','Earn 5 Daily Cups',5,'cups'],
 ['bonus','⭐','Bonus Star','Earn 5 bonus goals',5,'bonus'],
 ['master','💎','Skill Master','Master one skill at challenge level',1,'mastered'],
 ['xp500','🚀','500 XP Club','Earn 500 XP',500,'xp'],
 ['xp2000','🌟','Super Learner','Earn 2,000 XP',2000,'xp'],
 ['legend','🏆','Summer Legend','Earn 20 Daily Cups',20,'cups']
];
function activityStreak(keys){
 const dates=[...new Set(keys)].filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort(),day=k=>Date.parse(k+'T00:00:00Z')/86400000;
 let streak=0,best=0,prev;
 for(const d of dates){let now=day(d);streak=prev!==undefined&&now===prev+1?streak+1:1;prev=now;best=Math.max(best,streak)}
 // Yesterday's streak is still active until today's opportunity has passed.
 const last=dates[dates.length-1],current=last===dateKey()||last===dateKey(-1)?streak:0;
 return {current,best,active:dates.length};
}
function rewardStats(profile){
 const h=profile.history||[],days=profile.days||{},out={total:h.length,memory:0,reading:0,math:0,supported:0,independent:0,comebacks:0,missions:0,cups:0,bonus:0,mastered:0,xp:Number(profile.xp)||0,readTime:0,words:Object.keys(profile.vocabulary||{}).length};
 const practice=new Set(),activity=[];
 for(const row of h){if(!row)continue;let k=row.subject+'::'+row.topic,status=learningOutcome(row);
   if(row.subject==='memory')out.memory++;if(row.subject==='reading')out.reading++;if(/Math$/.test(row.subject))out.math++;
   if(status==='Supported')out.supported++;
   if(status==='Independent'){out.independent++;if(practice.has(k)){out.comebacks++;practice.delete(k)}}
   else if(status==='Supported'||status==='Review')practice.add(k);
   if(row.date)activity.push(row.date);
 }
 for(const [d,v] of Object.entries(days)){if(!v)continue;if(v.cup)out.cups++;out.bonus+=Number(v.bonus)||0;for(const [sub,count] of Object.entries(v.counts||{}))if(sub!=='memory'&&count>=20)out.missions++;if(Object.values(v.counts||{}).some(x=>x>0))activity.push(d)}
 for(const n of Object.values(profile.readingTime||{}))out.readTime=Math.max(out.readTime,Number(n)||0);
 out.mastered=Object.values(profile.skills||{}).filter(s=>s?.mastered).length;
 const st=activityStreak(activity);out.streak=st.current;out.bestStreak=st.best;out.activeDays=st.active;
 return out;
}
function updateRewards(profile,{silent=false}={}){
 profile.badges??={};const stats=rewardStats(profile),earned=[];
 for(const def of rewardDefinitions){let [id,,name,,goal,key]=def;if(stats[key]>=goal&&!profile.badges[id]){profile.badges[id]={date:dateKey()};earned.push(def)}}
 return silent?[]:earned;
}
const badgeCount=profile=>Object.keys(profile.badges||{}).filter(id=>rewardDefinitions.some(def=>def[0]===id)).length;
function rankInfo(xp){const points=Math.max(0,Number(xp)||0),thresholds=[0,100,250,500,850,1300,1900,2700,3700,5000],names=['Rookie','Explorer','Apprentice','Challenger','Contender','All-Star','Expert','Champion','Master','Legend'];let i=thresholds.findIndex(v=>v>points)-1;if(points>=thresholds[thresholds.length-1])i=thresholds.length-1;const low=thresholds[i],high=thresholds[i+1]||null;return {rank:i+1,name:names[i],next:high,percent:high?100*(points-low)/(high-low):100,remaining:high?high-points:0}}
function journeyCard(){
 const stats=rewardStats(p()),rank=rankInfo(p().xp),count=badgeCount(p()),next=rewardDefinitions.filter(d=>!p().badges?.[d[0]]).sort((a,b)=>(stats[b[5]]/b[4])-(stats[a[5]]/a[4]))[0];
 return '<section class="journey-card"><div class="journey-main"><div class="rank-emblem">'+(rank.rank>=8?'🏆':rank.rank>=5?'🌟':who==='rayan'?'⚽':'🚀')+'</div><div class="grow"><div class="journey-kicker">Learning journey</div><h2>Level '+rank.rank+' · '+rank.name+'</h2><div class="bar rank-bar"><i style="width:'+rank.percent+'%"></i></div><small>'+(rank.next?rank.remaining+' XP to Level '+(rank.rank+1):'Top rank achieved!')+'</small></div></div><div class="journey-bottom"><div><span>🔥</span><strong>'+stats.streak+'</strong><small>day streak</small></div><div><span>🏅</span><strong>'+count+'/'+rewardDefinitions.length+'</strong><small>badges</small></div><div><span>✅</span><strong>'+stats.activeDays+'</strong><small>active days</small></div><button class="outline" data-nav="calendar">My badges</button></div>'+(next?'<div class="next-badge"><span>'+next[1]+'</span><div class="grow"><b>Next up: '+next[2]+'</b><small>'+next[3]+'</small></div><span>'+(next[5]==='readTime'?Math.min(10,Math.floor(stats[next[5]]/60))+'/10 min':Math.min(next[4],Math.floor(stats[next[5]]))+'/'+next[4])+'</span></div>':'')+'</section>';
}
function collectionCard(){
 const stats=rewardStats(p()),rank=rankInfo(p().xp),count=badgeCount(p());
 return '<section class="card badge-collection"><div class="row"><div class="grow"><h2>Badge collection</h2><p class="muted">'+count+' of '+rewardDefinitions.length+' earned · Level '+rank.rank+' '+rank.name+'</p></div><button class="outline" data-action="motion">'+(p().motion===false?'Motion off':'Motion on')+'</button></div><div class="badge-grid">'+rewardDefinitions.map(([id,icon,name,description,goal,key])=>{const earned=!!p().badges?.[id],amount=Math.min(goal,Math.floor(stats[key]||0));return '<article class="medal '+(earned?'earned':'locked')+'"><div class="medal-icon">'+icon+(earned?'<span>✓</span>':'<span>🔒</span>')+'</div><h3>'+name+'</h3><p>'+description+'</p><div class="bar"><i style="width:'+(earned?100:100*amount/goal)+'%"></i></div><small>'+(earned?'Earned ✓':(key==='readTime'?Math.floor(amount/60)+'/10 min':amount+'/'+goal))+'</small></article>'}).join('')+'</div><p class="muted">Badges reward practice, improvement and persistence. Your collection stays on this device.</p></section>';
}
function celebrateRewards(earned,{cup=false,mission=false,level=false,xp=0}={}){
 if(!earned.length&&!cup&&!mission&&!level)return;
 const html='<div class="reward-message" role="status"><span class="reward-symbol">'+(earned[0]?.[1]||(cup?'🏆':mission?'🏅':'✨'))+'</span><div><strong>'+(earned.length?earned.map(d=>d[2]).join(' · '):cup?'Daily Cup earned!':mission?'Mission achievement!':'Skill level up!')+'</strong><small>'+(earned.length?'New badge'+(earned.length>1?'s':'')+' unlocked':cup?'You completed today’s checkpoint':mission?'Daily target complete':'You’re ready for a harder challenge')+(xp?' · +'+xp+' XP':'')+'</small></div></div>';
 if(typeof root.insertAdjacentHTML==='function'){root.insertAdjacentHTML('beforeend','<aside class="reward-toast">'+(p().motion!==false?'<div class="confetti" aria-hidden="true">'+Array.from({length:14},(_,i)=>'<i style="--i:'+i+';--dx:'+((i-6.5)*24)+'px;--dy:'+(-92-(i%5)*18)+'px;--delay:'+((i%4)*.025)+'s"></i>').join('')+'</div>':'')+html+'</aside>');const toast=root.querySelector('.reward-toast');setTimeout(()=>toast?.remove(),4700)}
}
function rewardFeedback(s){
 const unlocked=(s.newBadges||[]).map(id=>rewardDefinitions.find(d=>d[0]===id)).filter(Boolean);
 return unlocked.length?'<div class="feedback-badges" aria-label="New badges">'+unlocked.map(d=>'<div><span>'+d[1]+'</span><b>'+d[2]+'</b><small>Badge unlocked!</small></div>').join('')+'</div>':'';
}
