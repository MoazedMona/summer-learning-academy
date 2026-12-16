/* Topic-specific adaptive engine. No external services or network needed. */
const LEVELS=['Foundation','Apply','Stretch','Challenge'];
const MAX_LEVEL=LEVELS.length;
const topicKey=(subject,topic)=>subject+'::'+topic;
const clampLevel=n=>Math.max(1,Math.min(MAX_LEVEL,Number(n)||1));
const skillState=(profile,subject,topic)=>{
 profile.skills??={};let key=topicKey(subject,topic);
 return profile.skills[key]??=( {level:1,practice:false,independent:0,attempts:0,mastered:false} );
};
function learningOutcome(record){
 if(record.grade==='Needs practice'||record.reasonGrade==='Improve reasoning')return 'Review';
 if(record.grade==='Accepted')return record.hints||record.attempts>1?'Supported':'Independent';
 return record.status;
}
function applyOutcome(profile,subject,topic,level,status){
 const s=skillState(profile,subject,topic),before=s.level;level=clampLevel(level);s.attempts++;
 if(status==='Independent'){
  s.independent++;
  // A late review of an easier question must not skip the current level.
  if(level===s.level){s.practice=false;if(s.level<MAX_LEVEL)s.level++;else s.mastered=true;}
 }else if(status==='Supported'||status==='Review'){
  if(level===s.level){s.practice=true;s.mastered=false;}
 }
 return {before,after:s.level,practice:s.practice,mastered:s.mastered};
}
const chooseOne=a=>a[R(0,a.length-1)];
const numeric=(topic,q,a,h,ex,l,fmt)=>{
 let value=+Number(a).toFixed(6); if(!Number.isFinite(value))throw new Error('Invalid generated answer: '+q);
 let d=Number.isInteger(value)?Math.max(1,Math.round(Math.abs(value)*.11)):0.1;
 let wrong=[value+d,value-d,value+2*d].map(x=>String(+x.toFixed(6)));
 let o=question(topic,q,value,h,ex,fmt==='choice'?wrong:null,lesson[topic],fmt==='choice'?'choice':'number');o.level=l;return o;
};
const symbolic=(topic,q,a,wrong,h,ex,l,fmt)=>{
 let o=question(topic,q,a,h,ex,fmt==='choice'?wrong:null,lesson[topic],fmt==='choice'?'choice':'exact');
 o.level=l;return o;
};
const openQ=(topic,q,a,h,l)=>({...written(topic,q,a,h,a,lesson[topic]),level:l});
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const signed=n=>n<0?' − '+Math.abs(n):' + '+n;
const frac=(a,b)=>{let g=gcd(a,b);return a/g+'/'+b/g};
function mathAdaptive(t,l,fmt,senior=false){
 let a=R(l*3+2,l*8+14),b=R(2,5+l*3),c=R(2,8+l*3),n=R(2,6+l*3),x=R(2,9+l*2);
 let q,ans,h,e,other;const N=(...v)=>numeric(t,...v,l,fmt),E=(...v)=>symbolic(t,...v,l,fmt);
 switch(t){
 case 'Number operations': {
  if(l===1){if(R(0,1)){return N(a+' × '+b+' = ?',a*b,'Use equal groups.','Split '+a+' into tens and ones, then multiply by '+b+'.')}return N(a*b+' ÷ '+b+' = ?',a,'Use the related multiplication fact.',b+' × '+a+' = '+a*b+'.')}
  if(l===2){a*=R(2,5);return N('Calculate '+a+' × '+b+'.',a*b,'Split the larger number using place value.',a+' × '+b+' = '+a*b+'.')}
  if(l===3){a*=R(4,9);return N('Calculate '+(a*b)+' ÷ '+b+'.',a,'Break the quotient into tens and ones if needed.',a*b+' ÷ '+b+' = '+a+'.')}
  return N('Calculate ('+a+' × '+b+') − ('+c+' × '+n+').',a*b-c*n,'Multiply both groups first, then subtract.',a*b+' − '+c*n+' = '+(a*b-c*n)+'.');
 }
 case 'Fractions': {
  let den=R(3,5+l),numr=R(1,den-1),part=R(3,15+l*2),total=part*den;
  if(l===1)return N('Find '+numr+'/'+den+' of '+total+'.',part*numr,'Find one equal part, then multiply.',total+' ÷ '+den+' × '+numr+' = '+part*numr+'.');
  if(l===2)return N('A club has '+total+' balls. '+numr+'/'+den+' are used. How many remain?',part*(den-numr),'Find the used quantity and subtract.',total+' − '+part*numr+' = '+part*(den-numr)+'.');
  if(l===3){let d=R(2,5),f=R(1,d-1),g=R(1,d*2-1),nn=f*2+g,dd=d*2,z=frac(nn,dd);return E('Add '+f+'/'+d+' + '+g+'/'+dd+'. Give a simplified fraction.',z,[frac(f+g,d+dd),frac(f+g,dd),frac(nn+1,dd)],'Change the fractions to a common denominator.',f+'/'+d+' = '+f*2+'/'+dd+'; the sum is '+z+'.')}
  let left=part*(den-numr), extra=R(2,9);return N('There are '+total+' tickets. '+numr+'/'+den+' are sold, then '+extra+' more are added to the remaining tickets. How many tickets are available?',left+extra,'Find the fraction sold before adding the extras.',total+' − '+part*numr+' + '+extra+' = '+(left+extra)+'.');
 }
 case 'Decimals': {
  let A=R(115,999)/100,B=R(103,499)/100;
  if(l===1)return N('Calculate '+A.toFixed(2)+' + '+B.toFixed(2)+'.',A+B,'Line up decimal points.','Add hundredths, tenths and ones.');
  if(l===2){let big=Math.max(A,B),small=Math.min(A,B);return N('Calculate '+big.toFixed(2)+' − '+small.toFixed(2)+'.',big-small,'Line up decimals and regroup if needed.','The difference is '+(big-small).toFixed(2)+'.')}
  if(l===3)return N('A drink costs $'+A.toFixed(2)+'. What is the cost of '+b+' drinks?',A*b,'Multiply dollars and cents by the number of drinks.','$'+(A*b).toFixed(2)+'.');
  let paid=Math.ceil(A*b+B)+5;return N('Buy '+b+' drinks at $'+A.toFixed(2)+' each and a snack for $'+B.toFixed(2)+'. Pay $'+paid+'. What change do you receive?',paid-A*b-B,'Calculate each cost, then subtract the total.','$'+(paid-A*b-B).toFixed(2)+'.');
 }
 case 'Multi-step problems': {
  let k=R(2,7),cost=R(2,8),qty=a*b;
  if(l===1)return N('A team buys '+b+' packs of '+a+' balls. How many balls?',qty,'Multiply packs by balls per pack.',b+' × '+a+' = '+qty+'.');
  if(l===2)return N('There are '+b+' teams with '+a+' players each. Every player needs '+k+' bottles. How many bottles?',qty*k,'Find players, then bottles.',qty+' × '+k+' = '+qty*k+'.');
  if(l===3)return N('Save $'+b+' a week for '+a+' weeks, then spend $'+c+'. How much remains?',qty-c,'Savings first, then spending.',qty+' − '+c+' = '+(qty-c)+'.');
  let pack=R(3,12),total=qty*k;return N('There are '+b+' teams of '+a+' players. Each needs '+k+' drinks. Drinks come in packs of '+pack+'. Each pack costs $'+cost+'. What is the minimum total cost?',Math.ceil(total/pack)*cost,'Find drinks, round packs up, then multiply by price.',total+' drinks → '+Math.ceil(total/pack)+' packs → $'+Math.ceil(total/pack)*cost+'.');
 }
 case 'Area and perimeter': {
  if(l===1){let area=R(0,1);return N((area?'Find area in m²':'Find perimeter in metres')+' of a '+a+' m by '+b+' m rectangle.',area?a*b:2*(a+b),area?'Multiply length by width.':'Add all four sides.',area?'Area = '+a*b+'.':'Perimeter = '+2*(a+b)+'.')}
  if(l===2)return N('A rectangle has area '+a*b+' m² and width '+b+' m. Find its length in metres.',a,'Divide the area by the known side.',a*b+' ÷ '+b+' = '+a+'.');
  if(l===3){if(senior)return N('Find the area of a triangle with base '+2*a+' cm and perpendicular height '+b+' cm.',a*b,'Multiply base by height, then halve.','½ × '+2*a+' × '+b+' = '+a*b+'.');return N('A '+a+' m by '+b+' m garden needs fencing at $'+c+' per metre. Find total cost.',2*(a+b)*c,'Find the perimeter before cost.',2*(a+b)+' × '+c+' = '+2*(a+b)*c+'.')}
  let w=R(1,b-1),height=R(1,a-1);return N('A '+a+' m by '+b+' m rectangle has a '+height+' m by '+w+' m rectangle cut from one corner. What area in m² remains?',a*b-height*w,'Subtract the removed area.','Area = '+a*b+' − '+height*w+' = '+(a*b-height*w)+'.');
 }
 case 'Measurement': {
  if(l===1){let unit=chooseOne([['metres','centimetres',100],['centimetres','millimetres',10],['kilograms','grams',1000],['litres','millilitres',1000],['hours','minutes',60]]);let v=R(2,30);return N('Convert '+v+' '+unit[0]+' to '+unit[1]+'.',v*unit[2],unit[2]+' '+unit[1]+' in one '+unit[0].replace(/s$/,'')+'.',v+' × '+unit[2]+' = '+v*unit[2]+'.')}
  if(l===2){let p=R(1,9);return N('Convert '+a+'.'+p+' metres to centimetres.',a*100+p*10,'Multiply by 100.',a+'.'+p+' × 100 = '+(a*100+p*10)+'.')}
  if(l===3)return N('Convert '+b+' kg and '+a*10+' g to grams.',b*1000+a*10,'Convert kilograms first, then add grams.',b*1000+' + '+a*10+' = '+(b*1000+a*10)+'.');
  let minutes=R(10,59);return N('Training begins at '+(b%10+8)+':'+String(minutes).padStart(2,'0')+' and lasts '+a+' minutes plus a '+c+'-minute break. How many minutes from start to end?',a+c,'Combine the two durations.',a+' + '+c+' = '+(a+c)+'.');
 }
 case 'Place value': {
  let digit=R(1,9),big=R(10,99),last=R(0,9);
  if(l===1)return N('What is the value of the digit in the tens place of '+big+digit+last+'?',digit*10,'Count places from the right.','The digit is in the tens place.');
  if(l===2){let v=big+'.'+digit+last;return N('What is the value of the '+digit+' immediately after the decimal point in '+v+'?',digit/10,'First decimal place is tenths.',digit+' tenths = '+digit/10+'.')}
  if(l===3){let num=R(101,999);return N('Round '+num+' to the nearest hundred.',Math.round(num/100)*100,'Check the tens digit.','Rounded to '+Math.round(num/100)*100+'.')}
  let v=R(100,999)/100;return N('Round '+v.toFixed(2)+' to the nearest tenth.',Math.round((v+1e-9)*10)/10,'Use the hundredths digit.', 'Rounded to '+(Math.round((v+1e-9)*10)/10).toFixed(1)+'.');
 }
 case 'Patterns': {
  if(l===1)return N('Next term: '+[a,a+b,a+2*b,a+3*b].join(', ')+', …',a+4*b,'Compare neighbouring terms.','Add '+b+' each time.');
  if(l===2)return N('Find term 8 of the pattern '+[a,a+b,a+2*b].join(', ')+', …',a+7*b,'The first term is already counted.',a+' + 7 × '+b+' = '+(a+7*b)+'.');
  if(l===3){let k=R(2,4);return N('Next term: '+[a,a*k,a*k*k,a*k*k*k].join(', ')+', …',a*k**4,'Check ratios instead of differences.','Multiply by '+k+' each time.')}
  return N('Next term: '+[a,a+b,a+2*b+1,a+3*b+3,a+4*b+6].join(', ')+', …',a+5*b+10,'The difference increases by one each time.','Add '+(b+4)+' to the last term.');
 }
 case 'Statistics': {
  let list=shuffle([a,a+b,a+2*b,a+3*b,a+4*b]);
  if(l===1)return N('Find the range of '+list.join(', ')+'.',4*b,'Largest minus smallest.',(a+4*b)+' − '+a+' = '+4*b+'.');
  if(l===2)return N('Find the median of '+list.join(', ')+'.',a+2*b,'Sort the numbers and find the middle.','Middle value = '+(a+2*b)+'.');
  if(l===3)return N('Find the mean of '+list.join(', ')+'.',a+2*b,'Add all five values and divide by five.','The mean is '+(a+2*b)+'.');
  let mean=b+5, vals=[mean-c,mean,mean+2,mean-2+c];let missing=5*mean-vals.reduce((x,y)=>x+y,0);return N('Five scores have mean '+mean+'. Four scores are '+vals.join(', ')+'. Find the missing score.',missing,'Multiply the mean by five, then subtract known scores.','Missing = '+5*mean+' − '+vals.reduce((x,y)=>x+y,0)+' = '+missing+'.');
 }
 case 'Probability': {
  let total=a+b, red=a;if(l===1)return N('A bag contains '+a+' red and '+b+' blue counters. How many equally likely counters can you draw?',total,'Add the quantities.',a+' + '+b+' = '+total+'.');
  if(l===2){let f=frac(red,total);return E('A bag has '+a+' red and '+b+' blue counters. Give the probability of red as a simplified fraction.',f,[frac(b,total),frac(red,total+1),frac(red+1,total)],'Favourable outcomes ÷ all outcomes.',red+'/'+total+' = '+f+'.')}
  if(l===3){let f=frac(a,total+2);return E('A bag has '+a+' red and '+b+' blue counters. Two blue counters are added. What is the probability of red now? Give a simplified fraction.',f,[frac(a,total),frac(a+2,total+2),frac(b+2,total+2)],'Update the total but keep red count.',a+'/'+(total+2)+' = '+f+'.')}
  let extra=R(2,6);b=R(1,a+extra);return N('A bag has '+a+' red and '+b+' blue counters. '+extra+' more red counters are added. How many blue counters must now be added to make both colours equally likely?',Math.max(0,a+extra-b),'Equal likelihood requires equal numbers.', 'Compare red '+(a+extra)+' with blue '+b+'.');
 }
 case 'Geometry': {
  let angle=R(15,85);
  if(l===1){angle=chooseOne([angle,R(91,179),90,180]);let cls=angle<90?'Acute':angle===90?'Right':angle===180?'Straight':'Obtuse';return E('Classify an angle of '+angle+'°: acute, right, obtuse or straight.',cls,['Acute','Right','Obtuse','Straight'].filter(v=>v!==cls),'Compare with 90° and 180°.',angle+'° is '+cls.toLowerCase()+'.')}
  if(l===2)return N('Two angles on a straight line add to 180°. One angle is '+(angle+60)+'°. Find the other angle.',120-angle,'Subtract from 180°.','180 − '+(angle+60)+' = '+(120-angle)+'.');
  if(l===3){let w=R(30,70),v=R(25,65);return N('A triangle has angles '+w+'° and '+v+'°. Find the third angle.',180-w-v,'Triangle angles total 180°.','180 − '+w+' − '+v+' = '+(180-w-v)+'.')}
  let w=R(30,70);return N('An isosceles triangle has a top angle of '+w+'°. Its two base angles are equal. Find one base angle.',(180-w)/2,'Subtract top angle, then halve.','(180 − '+w+') ÷ 2 = '+(180-w)/2+'.');
 }
 case 'Algebra': {
  let coeff=l===1?a+b:l===2?a-b+c:l===3?a*b-c:a*b-c*n;let expr=l===1?a+'x + '+b+'x':l===2?a+'x − '+b+'x + '+c+'x':l===3?a+'('+b+'x + '+n+') − '+c+'x':a+'('+b+'x + '+n+') − '+c+'('+n+'x − '+b+')';
  return N('Simplify '+expr+'. What is the coefficient of x?',coeff,'Combine x terms, expanding brackets first if needed.','The x coefficient is '+coeff+'. Include the simplified expression in your working.');
 }
 case 'Substitution': {
  let v=l===1?x:-x,expr=l===1?a+'x + '+b:l===2?a+'x² − '+b:l===3?a+'x² + '+c+'x − '+b:a+'(x − '+b+')² − '+c+'x';let z=l===1?a*v+b:l===2?a*v*v-b:l===3?a*v*v+c*v-b:a*(v-b)**2-c*v;
  return N('Evaluate '+expr+' when x = '+v+'.',z,'Substitute in brackets; apply order of operations.','Substitute x = '+v+' and simplify to '+z+'.');
 }
 case 'Expanding': {
  let m=l===1?a:-a, coeff=l<=2?m*b:l===3?m*b+c:m*b-c*n,con=l<=2?m*c:l===3?m*c+n:m*c+c*b;
  let exp=l<=2?m+'('+b+'x + '+c+')':l===3?m+'('+b+'x + '+c+') + '+c+'x + '+n:m+'('+b+'x + '+c+') − '+c+'('+n+'x − '+b+')';
  return N('Expand and simplify '+exp+'. Enter the coefficient of x.',coeff,'Distribute each multiplier across every term.','Coefficient = '+coeff+'; constant = '+con+'. Show both in your working.');
 }
 case 'Factorising': {
  let g=R(2,7+l),u=R(2,8+l),v=R(2,9+l);while(gcd(u,v)!==1)v++;let expr=l===1?g*u+'x + '+g*v:l===2?g*u+'x − '+g*v:l===3?g*u+'x² + '+g*v+'x':g*u+'x² − '+g*v+'x';
  if(l<=2)return N('Fully factorise '+expr+'. Enter the greatest common numerical factor.',g,'Find the greatest number dividing both coefficients.','Factorised: '+g+'('+u+'x '+(l===2?'−':'+')+' '+v+').');
  return E('Fully factorise '+expr+'. Choose or enter the complete factorisation.',g+'x('+u+'x '+(l===3?'+':'−')+' '+v+')',[g+'('+u+'x² '+(l===3?'+':'−')+' '+v+')',g+'x('+u+'x '+(l===3?'−':'+')+' '+v+')',g+'x('+u+'x + '+(v+1)+')'],'Both terms contain a common number and x.','Take out '+g+'x and divide each term.');
 }
 case 'Equations': {
  let expr=l===1?a+'x = '+a*x:l===2?a+'x '+signed(b)+' = '+(a*x+b):l===3?a+'(x − '+b+') = '+a*(x-b):a+'x + '+b+' = '+(a-1)+'x + '+(x+b);
  return N('Solve '+expr.replace('  +',' +')+'. Find x.',x,'Use inverse operations on both sides.','The solution is x = '+x+'. Check by substituting.');
 }
 case 'Expressions': {
  if(l===1){let d=R(2,30),mode=R(0,3),parts=[
   ['Add '+d+' to a number x.','x + '+d,['x − '+d,d+'x','x ÷ '+d]],
   ['Subtract '+d+' from x.','x − '+d,['x + '+d,d+' − x',d+'x']],
   ['Multiply x by '+d+'.',d+'x',['x + '+d,'x − '+d,'x ÷ '+d]],
   ['Divide x by '+d+'.','x/'+d,[d+'/x','x + '+d,d+'x']]
  ][mode];return E('Write an expression: '+parts[0],parts[1],parts[2],'Translate the action into the matching operation.','The expression is '+parts[1]+'.')}
  let q=l===1?'Add '+b+' to a number x.':l===2?'Multiply x by '+a+', then subtract '+b+'.':l===3?'Multiply the sum of x and '+b+' by '+a+'.':'Subtract '+b+' from twice the sum of x and '+a+'.',
   z=l===1?'x + '+b:l===2?a+'x − '+b:l===3?a+'(x + '+b+')':'2(x + '+a+') − '+b;
  return E('Write an expression: '+q,z,l===1?['x − '+b,b+'x','x ÷ '+b]:l===2?[a+'x + '+b,a+'(x − '+b+')',b+'x − '+a]:l===3?[a+'x + '+b,a+'(x − '+b+')',b+'(x + '+a+')']:['2x + '+a+' − '+b,'2(x − '+a+') + '+b,'2(x + '+a+') + '+b],'Match the order of operations in the sentence.','The expression is '+z+'.');
 }
 case 'Negative numbers': {
  let exp=l===1?'−'+a+' + '+b:l===2?'−'+a+' − (−'+b+')':l===3?'(−'+a+') × (−'+b+')':'(−'+a+')² − '+b+' × (−'+c+')',z=l<=2?-a+b:l===3?a*b:a*a+b*c;
  return N('Calculate '+exp+'.',z,'Watch the signs and brackets.','Result = '+z+'.');
 }
 case 'Forces': {
  let m=R(3,20),acc=R(2,8),fr=R(2,12);
  if(l===1)return N('A '+m+' kg object accelerates at '+acc+' m/s². Find the net force in N.',m*acc,'Use F = ma.',m+' × '+acc+' = '+m*acc+' N.');
  if(l===2)return N('A '+m+' kg object experiences net force '+m*acc+' N. Find acceleration in m/s².',acc,'Rearrange F = ma to a = F/m.',m*acc+' ÷ '+m+' = '+acc+'.');
  if(l===3)return N('A '+m+' kg trolley is pushed forward with '+(m*acc+fr)+' N. Friction is '+fr+' N backwards. Find acceleration in m/s².',acc,'Calculate net force first, then divide by mass.','Net force '+m*acc+' N; a = '+acc+'.');
  return N('Two forward forces of '+(m*acc+fr-1)+' N and '+1+' N act on a '+m+' kg object. A '+fr+' N force acts backwards. Find acceleration in m/s².',acc,'Use signs for direction, then F/m.','Net force '+m*acc+' N; a = '+acc+'.');
 }
 case 'Speed and distance':case 'Graphs': {
  let v=R(3,15),time=R(5,24),rest=R(3,12),s=v*time;
  if(l===1)return N(t==='Graphs'?'A distance–time graph rises from 0 m at 0 s to '+s+' m at '+time+' s. Find the gradient in m/s.':'A runner travels '+s+' m in '+time+' s. Find speed in m/s.',v,'Distance ÷ time.','Speed = '+v+' m/s.');
  if(l===2)return N('A cyclist travels at '+v+' m/s for '+time+' s. Find the distance in metres.',s,'Multiply speed and time.',v+' × '+time+' = '+s+' m.');
  if(l===3)return N('A trip is '+s+' m in '+time+' s, then there is a '+rest+' s stop. Calculate average speed over the whole trip, rounded to 2 decimal places.',+(s/(time+rest)).toFixed(2),'Include the stopped time.','Average = '+s+' ÷ '+(time+rest)+' = '+(s/(time+rest)).toFixed(2)+'.');
  let v2=v+R(2,9);return N('A speed–time graph rises evenly from '+v+' m/s to '+v2+' m/s over '+time+' s. Find acceleration in m/s², rounded to 2 decimal places.',+((v2-v)/time).toFixed(2),'Acceleration is change in speed ÷ time.','('+v2+' − '+v+') ÷ '+time+' = '+((v2-v)/time).toFixed(2)+'.');
 }
 case 'Atomic structure': {
  let p=R(3,20),neut=R(3,25);
  if(l===1){p=R(1,36);let particle=R(0,1)?'protons':'electrons',other=particle==='protons'?'electrons':'protons';return N('A neutral atom has '+p+' '+particle+'. How many '+other+'?',p,'Positive and negative charges balance.','Electrons = protons.')}
  if(l===2)return N('An atom has '+p+' protons and '+neut+' neutrons. Find its mass number.',p+neut,'Add protons and neutrons.',p+' + '+neut+' = '+(p+neut)+'.');
  if(l===3)return N('An atom has atomic number '+p+' and mass number '+(p+neut)+'. How many neutrons?',neut,'Mass number minus atomic number.',p+neut+' − '+p+' = '+neut+'.');
  let lost=R(1,3);return N('A neutral atom with '+p+' protons loses '+lost+' electrons. What is the number of electrons in the ion?',p-lost,'Start with equal numbers and subtract lost electrons.',p+' − '+lost+' = '+(p-lost)+'.');
 }
 case 'Reasoning': {
  let k=R(2,6),cnt=R(4,12);
  if(l===1){let minute=R(1,30);return N('A clock is '+a+' minutes fast. It shows 12:'+String(a+minute).padStart(2,'0')+'. How many minutes past noon is the real time?',minute,'Subtract the fast minutes.','The real time is 12:'+String(minute).padStart(2,'0')+'.')}
  if(l===2)return N(cnt+' machines each make '+k+' objects per hour. How many objects in '+b+' hours?',cnt*k*b,'Multiply the rate, number of machines and time.',cnt+' × '+k+' × '+b+' = '+cnt*k*b+'.');
  if(l===3){cnt=R(5,24);let v=chooseOne([['people at a club. Each shakes hands with each other person exactly once','handshakes'],['teams. Each plays every other team exactly once','games'],['different toppings. You choose exactly two different toppings','possible pairs'],['stations. A direct route connects every pair of stations','routes']]);return N('There are '+cnt+' '+v[0]+'. How many '+v[1]+'?',cnt*(cnt-1)/2,'Count pairs, not individual items.',cnt+' × '+(cnt-1)+' ÷ 2 = '+cnt*(cnt-1)/2+'.')}
  return N('A box has '+k+' different colours of counters, with at least '+b+' of each colour. How many draws guarantee '+b+' counters of one colour?',k*(b-1)+1,'Imagine drawing '+(b-1)+' of every colour first.','Worst case '+k+' × '+(b-1)+'; one more guarantees a match.');
 }
 default:return null
 }
}
/* New application scenarios, separate from the introductory banks. */
const scenarios={
'Energy':[
 ['A cyclist slows down when braking. Where does much of the lost kinetic energy go?','Thermal energy in brakes and surroundings','It disappears|It all becomes light|It becomes gravitational energy','Think about friction.'],
 ['A ball rolls up a ramp and slows. Which energy increases?','Gravitational potential energy','Kinetic energy|Sound only|Chemical energy','The ball gains height.'],
 ['A stretched spring launches a toy car. What energy change starts the motion?','Elastic potential to kinetic','Thermal to chemical|Kinetic to electrical|Light to sound','Energy stored in deformation is released.']],
'Elements and compounds':[
 ['A laboratory sample contains only identical H₂O molecules. How is it classified?','Compound','Element|Mixture|Two separate elements','Hydrogen and oxygen are chemically bonded.'],
 ['Two pure metals are physically combined without a chemical reaction. Which classification fits?','Mixture','One element|A pure compound|A new atom','The composition can vary.'],
 ['A substance is separated into two elements only by a chemical reaction. What was it?','Compound','Mixture of sand and water|Element|Pure proton','The elements were chemically bonded.']],
'Matter':[
 ['A sealed syringe contains air. Pushing the plunger reduces its volume. Why?','Gas particles have space between them','Particles become smaller|Particles turn into solids immediately|Particles disappear','Think of the gaps between gas particles.'],
 ['A puddle disappears without reaching boiling point. What process occurred?','Evaporation','Freezing|Condensation|Melting','Particles escape from the liquid surface.'],
 ['Water droplets form on the outside of a cold glass. What process explains this?','Condensation','Melting|Sublimation|Evaporation','Water vapour cools into liquid droplets.']],
'Separating mixtures':[
 ['You need to collect pure water from a salt solution. Which method is best?','Distillation','Filtration|Magnetism|Sedimentation only','Evaporate water and then condense it.'],
 ['A mixture contains iron filings and sand. What is the simplest first method?','Use a magnet','Boil the mixture|Freeze the mixture|Use evaporation','Iron is attracted to a magnet.'],
 ['A filter removes sand from a salt solution. What is still in the filtrate?','Dissolved salt and water','Sand only|All three solids|Pure salt crystals','Dissolved particles pass through ordinary filter paper.']],
'Chemical change':[
 ['A candle melts and its wax later hardens. What kind of change is melting?','Physical','Chemical|Nuclear|Biological','The wax remains the same substance.'],
 ['Vinegar and bicarbonate produce bubbles of a new gas. What is the strongest evidence of a chemical change?','A new substance forms','The container is transparent|The liquid is poured|The mixture is stirred','Gas production can indicate a new product.'],
 ['Iron rusts after being exposed to moisture and oxygen. Why is this chemical?','New iron compounds form','Only the shape changes|No atoms are involved|Iron merely melts','Rust is chemically different from iron metal.']],
'Cells':[
 ['A plant cell loses its chloroplasts. Which process is directly affected?','Photosynthesis','Cell membrane transport only|Blood circulation|Hearing','Chloroplasts capture light energy.'],
 ['A cell membrane is damaged. What function is most directly affected?','Regulating materials entering and leaving','Making an organism taller instantly|Holding bones together|Producing sunlight','The membrane is the cell boundary.'],
 ['Why can a plant cell keep a more rigid shape than a typical animal cell?','It has a cell wall','It has no membrane|It has no DNA|It contains blood','The rigid wall supports the cell.']],
'Photosynthesis':[
 ['Two identical plants receive equal water and carbon dioxide, but one receives less light. Which is likely to photosynthesise less?','The plant with less light','The one with more light|Both must stop immediately|Neither uses light','Light provides energy for making glucose.'],
 ['A green leaf produces a sugar during photosynthesis. What happens to light energy?','It is stored as chemical energy in glucose','It is destroyed|It becomes only sound|It turns into oxygen atoms','Glucose stores chemical energy.'],
 ['A plant has plenty of light and water but almost no carbon dioxide. What is likely?','Photosynthesis becomes limited','Photosynthesis increases without limit|Respiration stops permanently|Water becomes a mineral','Carbon dioxide is a reactant.']],
'Respiration':[
 ['During a race, muscle cells need more usable energy. Which process increases to meet this demand?','Cellular respiration','Photosynthesis|Condensation|Evaporation','Cells release energy from glucose.'],
 ['Which pair of substances is used in aerobic respiration?','Glucose and oxygen','Carbon dioxide and oxygen|Glucose and water only|Light and chlorophyll','Aerobic means using oxygen.'],
 ['What connects breathing and cellular respiration?','Breathing supplies oxygen used in aerobic respiration','Breathing makes glucose directly|Respiration happens only in lungs|They are identical processes','Gas exchange supplies cells with oxygen.']],
'Ecosystems':[
 ['A food chain is grass → grasshopper → bird. What might happen to birds if grasshoppers become scarce?','Birds may have less food','Birds become producers|Grasshoppers increase immediately|Energy no longer exists','Trace food supply along the chain.'],
 ['Fallen leaves decompose on the forest floor. What returns to the ecosystem?','Nutrients','Only sunlight|New rocks immediately|Only oxygen','Decomposers recycle matter.'],
 ['Which direction should an arrow point between a plant and a rabbit that eats it?','Plant to rabbit','Rabbit to plant|Both to the Sun|Neither direction','Arrows represent energy transfer.']],
'Living systems':[
 ['While running, heart rate rises. Why does this help muscles?','More oxygen and nutrients can be delivered','Bones stop moving|Lungs stop exchanging gases|Muscles no longer need glucose','The circulatory system transports materials.'],
 ['Food is broken into small molecules in digestion. Why is this useful?','They can be absorbed into the blood','They become oxygen directly|They replace all blood cells|They cannot move through tissues','Small molecules can be absorbed.'],
 ['What is the main link between lungs and the circulatory system?','Oxygen enters blood and carbon dioxide leaves it','They both digest starch|They both make bone|The lungs pump blood','Think about gas exchange.']],
'Earth structure':[
 ['S waves cannot pass through one deep Earth layer. Which observation supports that layer being liquid?','S waves do not travel through liquids','P waves never travel through rock|Earth has no mantle|All waves stop at the crust','Recall the properties of seismic waves.'],
 ['Which part of Earth is mostly solid but can deform and flow over geological time?','Mantle','Air|Ocean|Liquid outer core','Rock can flow slowly under high pressure and temperature.'],
 ['A model shows four concentric Earth layers. Which belongs between the mantle and inner core?','Outer core','Crust|Hydrosphere|Lithosphere','Arrange the layers from outside to centre.']],
'Plate tectonics':[
 ['Two plates move away from a mid-ocean ridge. What happens at this type of boundary?','New oceanic crust can form','All crust vanishes|Plates are stationary|The boundary is transform','Divergent boundaries allow magma to rise and cool.'],
 ['Oceanic crust descends beneath another plate. Which process is described?','Subduction','Divergence|Condensation|Erosion only','A plate sinks beneath another.'],
 ['Two plates slide past one another without creating new crust. Which hazard is likely?','Earthquakes','Only tidal waves every day|No hazard is possible|Only rainfall','Stress can build and release along faults.']],
'Earthquakes':[
 ['A seismograph detects a fast wave followed by a slower shear wave. Which arrives first?','P wave','S wave|Both always together|Ocean wave','Compressional P waves usually travel faster.'],
 ['Which observation helps infer a liquid outer core?','S waves are absent through the liquid layer','S waves travel faster through all liquids|The Moon stops moving|All waves travel identically','Shear waves need solid material.'],
 ['Why can a fault remain still for a long time before an earthquake?','Stress builds while rocks are stuck, then releases','Earth’s plates never move|Gravity disappears|Rocks gradually turn into air','Think of strain building and sudden motion.']],
'Rock cycle':[
 ['Sediment accumulates and is compressed and cemented. What rock type forms?','Sedimentary','Igneous|Metamorphic|Liquid magma','Sediments become rock through compaction and cementation.'],
 ['Buried rock experiences heat and pressure without melting. What may form?','Metamorphic rock','Only igneous rock|New sediment only|Water vapour','Rock changes without complete melting.'],
 ['Lava cools at the surface. Which process produces the resulting rock?','Solidification','Condensation|Compaction only|Photosynthesis','Molten rock becomes igneous rock.']],
'Water cycle':[
 ['Rain falls on soil and enters spaces between grains. Which process is occurring?','Infiltration','Condensation|Evaporation|Precipitation only','Water moves into the ground.'],
 ['Warm water vapour cools and forms cloud droplets. Which process?','Condensation','Melting|Infiltration|Runoff','Vapour becomes liquid.'],
 ['A large paved area replaces grass. What can happen during rain?','More surface runoff and less infiltration','All precipitation stops|More soil pores form instantly|Water cannot move','Paving reduces the water entering soil.']],
'Solar system':[
 ['A place on Earth turns towards the Sun. What happens there?','It experiences daylight','It always experiences winter|Lunar eclipse occurs|Earth stops orbiting','Earth rotates on its axis.'],
 ['A crescent Moon is visible. Which explanation is correct?','We see only part of the Moon’s sunlit half','The Moon has physically shrunk|Earth shadows it every month in this way|The Sun has turned off','Moon phases depend on viewing geometry.'],
 ['Why does Earth take roughly a year to complete one orbit?','It travels around the Sun','It spins only once per year|The Moon circles Earth once a year|The Sun orbits Earth daily','Distinguish rotation and revolution.']],
'Weather and climate':[
 ['A town has unusually cold weather today. Does this alone establish a change in climate?','No; climate requires long-term evidence','Yes; one day defines climate|Yes; cold means climate never changes|No; weather never varies','Compare timescales.'],
 ['A student compares 30 years of monthly rainfall. What is being studied?','Climate patterns','Only tomorrow’s weather|Earth’s core|Moon phases','Long-term conditions are climate.'],
 ['Which data would best compare climates of two regions?','Typical temperature and rainfall over decades','One afternoon’s temperature|One photo of rain|One football game','Use consistent long-term measurements.']],
'Earth spheres':[
 ['A river wears away rock. Which two spheres interact most directly?','Hydrosphere and geosphere','Biosphere and atmosphere only|Atmosphere and biosphere only|Hydrosphere and biosphere only','Water acts on solid Earth.'],
 ['Plants take in carbon dioxide from air. Which spheres interact?','Biosphere and atmosphere','Hydrosphere and geosphere|Geosphere and biosphere only|Hydrosphere and atmosphere only','Living organisms exchange gas with air.'],
 ['Rain from a cloud enters a lake. Which broad process moves water between atmosphere and hydrosphere?','Precipitation','Photosynthesis|Earthquake|Rock melting','Water falls from the atmosphere.']],
'WWI causes':[
 ['Several states promise to support one another if a partner is attacked. Which long-term factor is illustrated?','Alliances','Nationalism only|Industrial farming|Weather','Look for commitments between states.'],
 ['Rival powers compete for overseas territories and resources. Which factor is illustrated?','Imperial rivalry','Climate|Literacy|Neutrality','Think competing empires.'],
 ['A country increases arms spending because it fears a rival’s growing military. Which factor is illustrated?','Militarism','Migration only|Geography only|Historical sources','Competition in military strength.']],
'WWI impacts':[
 ['A family experiences grief and financial uncertainty during a war. Which perspective does this represent?','Civilian and home-front experience','Only battlefield tactics|Only diplomatic agreements|An unrelated natural event','War affects people beyond armies.'],
 ['A historian studies workers, families and soldiers to understand war. Why is this useful?','It shows different social experiences','It guarantees all memories agree|It removes the need for evidence|Only one experience matters','Consider multiple perspectives.'],
 ['A community builds a memorial after a war. What is one likely purpose?','To remember and reflect on experiences and losses','To prove every source is unbiased|To prevent all future disagreements|To replace history lessons','Memorials preserve remembrance.']],
'Historical sources':[
 ['A newspaper printed during WWI reports an event. What type of source is it for that period?','Primary source','Modern secondary source|Fiction by definition|A source with no context','When was it produced?'],
 ['A recruitment poster presents service as exciting. Why should historians compare it with other evidence?','Its persuasive purpose may omit other experiences','All posters are false|Primary sources never have bias|Only the colour matters','Evaluate purpose and limitations.'],
 ['Two independent letters describe a similar experience. What can comparing them provide?','Corroboration','A guarantee that every claim is true|A replacement for all evidence|A new date without evidence','Compare agreement and differences.']],
'Social change':[
 ['A new bus route allows more students to reach a library. Which is a likely consequence?','Improved access to books','The route was invented because of the consequence|Libraries immediately disappear|Every student reads the same book','Distinguish cause and result.'],
 ['A historian studies how a change affects groups differently. Which question is most useful?','Who benefited, who faced difficulties, and why?','What is the shortest answer?|Did everyone have the same view?|Was every source colourful?','Consider multiple viewpoints.'],
 ['A school policy changes now but influences future routines for years. What distinction matters?','Short-term and long-term effects','Only the original wording|The weather|Whether the page is long','Compare timescales.']],
'Punctuation':[
 ['Choose the sentence a coach could write after a match.','Well done, team!','well done team!|Well done team|Well done team?','Look for a capital, direct address and ending punctuation.'],
 ['Two players own the bags. Which shows plural possession?','The players’ bags','The player’s bags|The players bag’s|The players bags','Apostrophe follows the plural s.'],
 ['Choose the correctly separated list.','We packed water, boots, socks and a ball.','We packed water boots socks and a ball.|We packed, water boots socks.|We packed water and, socks.','Use commas between list items.']],
'Grammar':[
 ['Choose the consistent past-tense sentence.','The team warmed up and played well.','The team warms up and played well.|The team warmed up and plays well.|The team warm up and played well.','Both actions are finished.'],
 ['Choose the sentence with correct subject–verb agreement.','Each player has a drink.','Each player have a drink.|Each player are having a drink.|Each player were ready.','Each player is singular.'],
 ['Choose the correct verb: The children ___ their bags yesterday.','Carried','Carry|Carries|Carrying','Yesterday requires past tense.']],
'Spelling':[
 ['Which prefix means “not” in unhappy?','Un-','Re-|Pre-|Mis-','Un- often reverses the meaning.'],
 ['Choose the correct spelling for the action of getting something.','Receiving','Recieving|Receving|Receivving','Look at the order of e and i.'],
 ['Which word means “read again”?','Reread','Unreader|Reading|Preread','Re- means again.']],
'Sentence structure':[
 ['Choose the sentence that joins two contrasting ideas correctly.','Although it rained, the team played.','Although it rained.|It rained the team played.|The team although played.','Use a complete main clause.'],
 ['Which sentence has a clear cause and effect?','We stayed indoors because the pitch was flooded.','Because the pitch was flooded.|We stayed indoors the pitch was flooded.|The pitch because indoors.','Because explains why.'],
 ['Which is a complete sentence?','The children finished their training before lunch.','Before lunch.|Running through the park.|Although they were tired.','Find a subject and complete thought.']],
'Word choice':[
 ['Which sentence best helps a reader hear the scene?','The whistle shrieked above the cheering crowd.','The sound was nice.|The match was there.|It happened.','Choose specific sounds and verbs.'],
 ['Which verb describes a cautious movement most precisely?','Crept','Went|Did|Got','Imagine moving quietly and carefully.'],
 ['Which phrase creates a clearer picture?','The damp grass sparkled in the morning sun.','The grass was good.|There was grass.|It was there.','Choose sensory details.']],
'Figurative language':[
 ['Which sentence personifies the ocean?','The waves whispered to the shore.','The waves were high.|The waves were blue.|The waves moved.','A non-human thing performs a human action.'],
 ['Which sentence is a metaphor?','The stadium was a sea of faces.','The stadium was large.|The stadium was like a bowl.|The people sat.','A metaphor compares directly.'],
 ['What does “my legs were jelly” most likely mean?','They felt weak and shaky','They were made of food|They felt cold only|They disappeared','Interpret the comparison, not the literal words.']],
'Paragraphs':[
 ['Which detail best supports “Teamwork improves performance”?','Players pass accurately and cover teammates.','The kit is orange.|The grass is wet.|The stadium is large.','Choose a reason linked to teamwork.'],
 ['Which sentence best concludes a paragraph about practising a new skill?','Regular practice helps me become more confident.','My lunch is in a box.|The weather changes.|There is a chair.','Return to the main idea.'],
 ['Which topic sentence fits a paragraph about summer safety?','Planning ahead helps us enjoy summer safely.','My ball is round.|The sky is blue.|The shop sells hats.','A topic sentence introduces the whole idea.']],
'Persuasion':[
 ['Which reason supports longer sports practice at school?','Students can build fitness and teamwork.','The ball is round.|The field is green.|The school is near a road.','Choose a relevant benefit.'],
 ['Which opening suits a request to the school principal?','I would like to suggest a new outdoor reading club.','Give me this now!|Hey, do it.|Whatever.','Match the audience and purpose.'],
 ['Which evidence would strengthen a proposal for a library club?','A survey showing many students would join','The colour of the door|A random football score|A joke about books','Evidence should support a claim.']],
'Editing':[
 ['Which revision fixes the tense and punctuation?','Yesterday we went to the beach.','yesterday we goed to the beach|Yesterday we go to the beach.|Yesterday we went to the beach','Look at the first word, past tense and final punctuation.'],
 ['Which sentence avoids unnecessary repetition?','The striker scored the winning goal.','The striker scored a goal goal.|The striker did score scored.|The striker striker scored.','Remove repeated words.'],
 ['Which edit makes the meaning clearer?','After training, we returned home and ate lunch.','After training we and then.|Training returned lunch.|We went and did it.','Use specific actions and a clear sequence.']],
'Verbal reasoning':[
 ['Complete: book is to reading as calculator is to…','Calculating','Cooking|Running|Painting','Match an object to its main use.'],
 ['Which pair has the same relationship as “puppy : dog”?','Kitten : cat','Tree : leaf|Shoe : foot|Bird : nest','A young animal and its adult form.'],
 ['Which word is closest in meaning to reluctant?','Unwilling','Excited|Rapid|Careful','Think of someone who does not want to do something.']],
'Logic':[
 ['Every player on a team has a blue shirt. Mia has a blue shirt. Does this prove Mia is on the team?','No, others may also wear blue','Yes, always|Yes, if the shirt fits|No one wears blue','The rule only states one direction.'],
 ['A is before B, and B is before C. What must follow?','A is before C','C is before A|A and C are equal|Nothing can be inferred','Combine the two relations.'],
 ['All squares have four sides. A shape has three sides. Can it be a square?','No','Yes, if small|Yes, if coloured|Cannot tell','Apply the necessary property.']]
};
function scenarioQ(t,row,l,format){let [q,a,wrong,h]=row;return symbolic(t,q,a,wrong.split('|'),h,'Correct answer: '+a+'. '+h,l,format)}
const baseCache={};
function originalBank(k,senior=false){const key=k+'|'+senior;return baseCache[key]??=(banks[k]?.(senior)||[])}
function topicList(k,senior=false){if(k==='reading')return ['Reading'];if(k==='memory')return ['Number memory','Word memory','Visual memory','Reverse recall'];return [...new Set(originalBank(k,senior).map(q=>q.topic))].sort()}
function conceptPool(k,t,senior){const base=originalBank(k,senior).filter(q=>q.topic===t),extra=(scenarios[t]||[]).map(r=>scenarioQ(t,r,2,'choice'));
 return [...base,...extra].filter(q=>q.opts&&q.opts.length>=2)}
function exactFrom(q,l,format){if(format==='choice')return {...q,level:l,opts:shuffle(q.opts)};return {...q,level:l,opts:null,kind:'exact',accept:[q.a]}}
function combinedConcept(k,t,l,format,senior){
 let pool=conceptPool(k,t,senior);
 if(!pool.length)return null;
 // Challenge questions combine distinct parts: anchor this topic, and choose
 // another relevant concept from the same subject when the narrow bank is small.
 let count=l===4?3:2, parts=shuffle(pool).slice(0,Math.min(count,pool.length));
 let related=topicList(k,senior).filter(x=>x!==t).flatMap(x=>conceptPool(k,x,senior));
 if(parts.length===count && related.length && R(0,2)===0 && (count===2||parts.length>2))parts.pop();
 for(let item of shuffle(related)){if(parts.length>=count)break;if(!parts.some(x=>x.q===item.q))parts.push(item)}
 if(parts.length<2)return null;
 parts=shuffle(parts);count=parts.length;
 let correct=parts.map(x=>x.a),bad=parts.map(x=>chooseOne(x.opts.filter(o=>o!==x.a))),variants=[];
 for(let bit=1;bit<Math.min(1<<count,8);bit++){variants.push(parts.map((x,i)=>bit&(1<<i)?bad[i]:correct[i]).join(' / '))}
 let prompt='Review '+count+' situations and '+(l===4?'choose the complete set of correct answers. Explain the links between the ideas.':'choose the answer pair that is correct for both.')+'\n'+parts.map((q,i)=>(i+1)+'. '+q.q).join('\n');
 if(format==='typed'){
  // Give a clear response format. These short answers are objectively checked
  // when exact; alternative phrasing can be sent to a parent.
  prompt='Answer each part in order, separating answers with a slash. Explain your reasoning.\n'+parts.map((q,i)=>(i+1)+'. '+q.q).join('\n');
  let q=openQ(t,prompt,correct.join(' / '),'Think about each part individually. '+parts[0].h,l);q.ex=parts.map((q,i)=>(i+1)+'. '+q.ex).join('\n');return q;
 }
 return symbolic(t,prompt,correct.join(' / '),shuffle(variants).slice(0,3),'Solve each part separately before comparing options.',parts.map((q,i)=>(i+1)+'. '+q.ex).join('\n'),l,'choice')
}
function conceptAdaptive(k,t,l,format,senior,seen){
 let base=originalBank(k,senior).filter(q=>q.topic===t),extra=(scenarios[t]||[]).map(r=>scenarioQ(t,r,l,'choice')),pool=[];
 if(l===1)pool=[...base.filter(q=>q.opts),...extra];
 else if(l===2)pool=[...extra,...base.filter(q=>!q.opts)];
 else if(format==='typed'&&R(0,2)===0){pool=base.filter(q=>!q.opts).map(q=>({...q,q:'Apply what you know. '+q.q,level:l}));}
 if(format==='choice')pool=pool.filter(q=>q.opts).map(q=>exactFrom(q,l,'choice'));
 else pool=pool.map(q=>q.opts?exactFrom(q,l,'typed'):{...q,level:l});
 let fresh=pool.filter(q=>!seen.has(q.q));
 if(fresh.length&&l<=2)return chooseOne(fresh);
 if(fresh.length&&l>2&&R(0,3)===0)return chooseOne(fresh);
 if(l<=2){
  let candidates=conceptPool(k,t,senior),source=candidates.length?chooseOne(candidates):null;
  if(source){let incorrect=chooseOne(source.opts.filter(x=>x!==source.a)),pos=R(0,1),incorrectTask=R(0,1)===1,answerCorrect=pos?'B':'A',a=incorrectTask?(pos?'A':'B'):answerCorrect,prompt=source.q+'\nTwo learners suggest these answers:\nA. '+(pos?incorrect:source.a)+'\nB. '+(pos?source.a:incorrect)+'\n'+(incorrectTask?'Whose response needs correction?':'Whose response is correct?')+(format==='typed'?' Type A or B, then explain.':' Explain why.');if(!seen.has(prompt))return symbolic(t,prompt,a,[a==='A'?'B':'A'],source.h,source.ex,l,format);}
 }
 let combo=combinedConcept(k,t,l,format,senior);
 if(combo)return combo;
 if(pool.length)return chooseOne(pool);
 return base.length?{...chooseOne(base),level:l}:null;
}
const readingContexts=[
 ['The school football banner','football banner','a pencil sketch with tiny letters','bold paint and larger letters','the team could not read the slogan from the sideline','the slogan was easy to read at a distance','the contrast made the words clearer','ask players to read the banner from different distances','clear communication and creative design'],
 ['A home for the birds','bird shelter','a box in an exposed corner','a box under a sheltered branch','the box shook in the wind','the box remained stable','the branch provided protection from the wind','observe the shelter without disturbing the wildlife','careful observation and conservation'],
 ['A puzzle for the team','puzzle challenge','trying to solve every clue alone','sharing clues and listening to each other','several important clues were overlooked','the group solved the puzzle more efficiently','each person noticed a different detail','try another puzzle and compare the teamwork','cooperation and persistence'],
 ['The summer craft stall','craft stall','placing every object in a crowded pile','arranging the objects in small labelled groups','visitors hesitated to pick anything up','visitors gradually began exploring the display','clear organisation made the choices easier to understand','ask visitors which labels were most helpful','organisation and thoughtful design'],
 ['The lost water bottle','school lost-property display','looking through a mixed box of objects','sorting the items by type and adding labels','the volunteers struggled to recognise the objects','the group quickly found the correct bottle','the labels narrowed down the options','help other students find their belongings','using information to solve everyday problems'],
 ['A smoother cycle track','model cycle track','a steep cardboard ramp','a gentler ramp with a smooth surface','the toy bicycle slid and fell','the bicycle travelled steadily to the finish','the gentler slope made the movement easier to control','compare distances with the same starting position','fair testing and deliberate improvement'],
 ['The shade experiment','shade experiment','placing a container in full sunlight','placing an identical container beneath a shelter','the water became noticeably warmer','the shaded water stayed cooler','the shelter reduced direct sunlight','repeat the experiment at the same time each day','using evidence to understand the environment'],
 ['The music rehearsal','music rehearsal','playing the unfamiliar piece at full speed','practising slowly in short sections','the group lost its place in the music','the players stayed together more consistently','short sections helped the musicians recognise the patterns','gradually increase the speed after each accurate rehearsal','building confidence through practice'],
 ['A kite that would not fly','kite','thick cardboard','lightweight paper','barely lifted from the grass','rose steadily in the wind','heavy material made it difficult to lift','test one change at a time','designing and testing improvements'],
 ['The passing drill','passing drill','long, hurried passes','short, controlled passes','several passes missed their targets','more passes reached teammates','shorter passes allowed more control','count accurate passes during each drill','practice and thoughtful adjustments'],
 ['The community garden','garden','watering at midday','watering early in the morning','the soil dried quickly','the soil stayed moist longer','cooler morning conditions reduced evaporation','measure soil moisture at the same time each day','careful observation and teamwork'],
 ['The paper bridge','model bridge','a single flat sheet','a folded sheet','the bridge bent under a small load','the bridge supported more coins','folds helped distribute the load','add one coin at a time','learning through fair testing'],
 ['A quiet reading corner','reading corner','a seat beside the busy doorway','a seat farther from the doorway','readers were interrupted frequently','readers were able to concentrate longer','less noise and movement reduced distractions','ask readers to describe their experiences','small environmental changes'],
 ['The beach clean-up','beach clean-up','one large group','smaller groups with assigned areas','some areas were cleaned twice while others were missed','each group completed its assigned area','clear roles helped organise the activity','compare the areas collected by each group','planning and cooperation'],
 ['The obstacle course','obstacle course','a rushed run','a steady, planned run','several cones were knocked over','more cones were passed successfully','careful movement improved accuracy','repeat both approaches under similar conditions','accuracy rather than speed'],
 ['The school fundraiser','fundraiser','a sign with only the price','a sign explaining the cause and price','few visitors stopped','more visitors asked questions','information helped visitors understand the purpose','compare visitor responses at similar times','clear communication and evidence'],
 ['The model boat','model boat','placing all coins at one end','spreading coins evenly','the boat tilted','the boat stayed balanced','a more even distribution improved balance','add equal weights in a controlled test','experimentation and balance'],
 ['The library display','library display','a pile of mixed books','books arranged by topic','readers struggled to find a book','readers found books more easily','clear organisation helped people navigate','ask readers how quickly they found a book','organisation and helpful design']
];
const firstNames=['Amir','Mia','Hana','Noah','Ella','Finn','Aroha','Leo','Maia','Sam','Luca','Tama','Sophie','Ben','Zoe','Ivy','Max','Nina'];
function readingAdaptivePassage(profile,contextTitle){
 let ctx=readingContexts.find(c=>c[0]===contextTitle)||chooseOne(readingContexts),names=shuffle(firstNames),[title,project,initial,change,first,result,cause,next,theme]=ctx,name=names[0],friend=names[1],day=chooseOne(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']),duration=R(10,30);
 let text=name+' and '+friend+' worked on their '+project+' during the holidays. On '+day+', '+name+' tried '+initial+'. After '+duration+' minutes, they compared their observations: '+first+'. '+name+' sighed, but '+friend+' suggested that the result could help them improve.\n\nThey changed to '+change+' and repeated their trial. This time, '+result+'. '+name+' thought '+cause+'. '+friend+' agreed that the idea seemed promising, but pointed out that one result was not enough to be certain. They recorded what happened in a notebook and decided their next step would be to '+next+'.\n\nBy the end of the session, they were proud of the progress they had made. They had discovered that mistakes can be useful clues when you pay attention to what they teach you.';
 let id=title+'|'+name+'|'+friend+'|'+day+'|'+duration;
 let M=(l,q,a,wrong,h,e)=>symbolic('Reading',q,a,wrong,h,e,l,'choice'),W=(l,q,a,h)=>openQ('Reading',q,a,h,l),E=(l,q,a,h)=>({...symbolic('Reading',q,a,[],h,a,l,'typed'),kind:'exact'});
 let qs=[
 M(1,'Who worked with '+name+'?',friend,names.slice(2,5),'Read the first sentence.','The first sentence names both learners.'),
 M(1,'On which day did '+name+' first try the project?',day,['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].filter(x=>x!==day).slice(0,3),'Look at the first paragraph.','The text gives the day directly.'),
 M(1,'What did they try first?',initial,[change,'writing a speech','buying new shoes'],'Look at the first attempt.','The first paragraph states the approach.'),
 M(1,'What happened during the first trial?',first,[result,'nothing changed','they stopped without testing'],'Find the first result.','The observation appears in the first paragraph.'),
 E(1,'How many minutes passed before they compared observations? Type the number.',String(duration),'Find the number in paragraph one.'),
 W(1,'Write down one observation from the first trial.',first,'Find what they observed before making a change.'),
 M(2,'What does '+name+'’s sigh most likely suggest?', 'Disappointment about the first result',['Excitement about a prize','Anger at the weather','Pride in winning'],'Think about what happened just before the sigh.','The result was not what they wanted.'),
 M(2,'Why did '+friend+' suggest repeating the trial with '+change+'?','To see whether a change could improve the result',['To stop learning','To ignore the first observation','To make the project fail'],'Connect the first problem with the second attempt.','The change was designed to improve the outcome.'),
 M(2,'What does promising mean in paragraph two?','Likely to lead to a good result',['A guaranteed prize','Impossible to do','Already finished forever'],'Use the context of an improvement.','Promising suggests potential, not certainty.'),
 M(2,'Which action best demonstrates persistence?','Changing the approach and testing again',['Ignoring the outcome','Leaving the project immediately','Refusing to record anything'],'Find the action following disappointment.','They continued after a setback.'),
 W(2,'Why did '+name+' keep working after the initial result?','The observation helped identify a possible improvement, and '+friend+' encouraged another trial.','Explain using a clue from the first paragraph.'),
 W(2,'What can you infer about '+friend+' from the suggestion to test again?','They are thoughtful and want stronger evidence before reaching a conclusion.','Look at what '+friend+' says about one result.'),
 M(3,'Which sentence best summarises the passage?','The learners used an initial setback to test a better approach and plan further investigation.',['The learners never changed their approach.','The learners competed for a prize.','The learners proved every result from one observation.'],'Include problem, response and outcome.','The central events are attempt, change, improvement and further testing.'),
 M(3,'Which evidence best supports the claim that the second approach improved the project?',result,[first,'they worked during holidays','they used a notebook'],'Find the comparative outcome.','The second observation is direct evidence of improvement.'),
 M(3,'How is the passage mainly organised?','Problem, response and outcome',['Alphabetical order','A list of definitions','A debate with no outcome'],'Trace the events in order.','The first trial created a problem; the change and result followed.'),
 W(3,'Explain in two sentences how the two attempts differed and why the second result might have improved.',initial+' led to '+first+'; changing to '+change+' led to '+result+'. A possible explanation is that '+cause+'.','Compare the observations and use the proposed explanation.'),
 W(3,'Explain how the author develops the idea of '+theme+'. Use two details.', 'Use the first setback, the change, the improved outcome and the decision to investigate further.','Connect actions to the larger idea.'),
 M(4,'Which interpretation is best supported by the whole passage?','The learners made progress but recognised the need for stronger evidence.',['The second result proves the idea in every situation.','The first result was useless.','The friend did not want to improve.'],'Compare the second result and the final plan.','The friend explicitly warns that one result is not enough.'),
 M(4,'Why does the author include '+friend+'’s warning that one result is not enough?','To show the difference between a promising idea and a reliable conclusion',['To suggest all trials should be avoided','To prove the first attempt was perfect','To distract from the project'],'Think about why evidence needs repetition.','The warning encourages careful evaluation.'),
 M(4,'Which next action would most strengthen the conclusion?','Repeat a fair comparison and record several results',['Change every factor at once','Record only successful trials','Assume the improvement always happens'],'Think about reliability and fair tests.','Repeating with consistent conditions improves evidence.'),
 W(4,'Evaluate the learners’ proposed explanation. What supports it, and what should they investigate next?', 'The change and improved result support the explanation that '+cause+', but one trial is insufficient. They should '+next+' and compare repeated results.','Use evidence from both the outcome and planned next step.'),
 W(4,'Explain the meaning of “mistakes can be useful clues” in this passage and connect it to a different situation.', 'The first setback supplied evidence that helped improve the '+project+'. A clear example should show how feedback can guide a change rather than simply indicate failure.','Link the quotation to the text and a new example.')
 ];
 return {id,title:title+' · '+name+' and '+friend,text,qs}
}
function readingQuestion(pass,l,format,seen){
 let pool=pass.qs.filter(q=>q.level===l&&(format==='choice'?q.opts:!q.opts));let fresh=pool.filter(q=>!seen.has(pass.id+'|'+q.q));return fresh.length?chooseOne(fresh):null;
}
// Once single-concept variants are exhausted, practise the same focus skill with
// fresh combinations of short questions. Other facts come from the same subject.
function freshReviewPair(k,t,l,format,senior,seen){
 const distinct=rows=>[...new Map(rows.filter(q=>q.opts?.some(o=>o!==q.a)).map(q=>[q.q,q])).values()];
 const own=distinct(conceptPool(k,t,senior)),all=distinct([ ...own,...topicList(k,senior).filter(x=>x!==t).flatMap(x=>conceptPool(k,x,senior)) ]);
 const anchors=shuffle(own), companions=shuffle(all);
 for(const a of anchors)for(const b of companions){
  if(a.q===b.q) continue;
  const prompt= 'Practise two short ideas. The first is your focus skill.\n1. '+a.q+'\n2. '+b.q+'\n'+(format==='choice'?'Choose the correct pair of answers.':'Write both answers, separated by a slash.');
  if(seen.has(prompt))continue;
  const correct=a.a+' / '+b.a, w1=chooseOne(a.opts.filter(o=>o!==a.a)),w2=chooseOne(b.opts.filter(o=>o!==b.a));
  const clue=a.h+' Then: '+b.h,ex='1. '+a.ex+'\n2. '+b.ex;
  return format==='choice'?symbolic(t,prompt,correct,[w1+' / '+b.a,a.a+' / '+w2,w1+' / '+w2],clue,ex,l,format):{...openQ(t,prompt,correct,clue,l),ex};
 }
 return null;
}
function freshMathPair(t,l,format,senior,seen){
 for(let i=0;i<80;i++){
  const a=mathAdaptive(t,l,'choice',senior),b=mathAdaptive(t,l,'choice',senior);
  if(!a||!b||!a.opts||!b.opts)return null;if(a.q===b.q)continue;
  const prompt='Practise the same skill in two short steps.\n1. '+a.q+'\n2. '+b.q+'\n'+(format==='choice'?'Choose the answer pair.':'Type the two answers separated by a semicolon (;).');
  if(seen.has(prompt))continue;
  const correct=a.a+'; '+b.a, w1=chooseOne(a.opts.filter(o=>o!==a.a)),w2=chooseOne(b.opts.filter(o=>o!==b.a));
  return symbolic(t,prompt,correct,[w1+'; '+b.a,a.a+'; '+w2,w1+'; '+w2],a.h+' Then: '+b.h,'1. '+a.ex+'\n2. '+b.ex,l,format);
 }
 return null
}
function generateAdaptive(k,t,l,fmt,senior,seen){
 let last=null;
 for(let i=0;i<45;i++){
  let q=mathAdaptive(t,l,fmt,senior)||conceptAdaptive(k,t,l,fmt,senior,seen);
  if(!q)break;q.level=l;q.key=q.q;
  if(!last)last=q;
  if(!seen.has(q.key)){q.repeated=false;return q}
 }
 // Exhaust alternate combinations before offering an explicitly labelled review.
 const fresh=freshMathPair(t,l,fmt,senior,seen)||freshReviewPair(k,t,l,fmt,senior,seen);if(fresh)return {...fresh,key:fresh.q,repeated:false};
 if(last){last.repeated=true;return last}
 return null
}
function normalExact(s){return String(s??'').toLowerCase().replace(/[−–]/g,'-').replace(/[’‘]/g,"'").replace(/\s+/g,'').replace(/[.!?]$/,'')}
function correctAnswer(q,input){
 let a=String(input).trim(),b=String(q.a).trim();
 if(q.kind==='choice')return a===b;
 if(q.kind==='number'){let cleaned=a.replace(/,/g,'');return /^[-+−]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)&&Math.abs(Number(cleaned.replace('−','-'))-Number(b))<1e-7}
 if(q.kind==='exact'){
  if((q.accept||[b]).some(v=>normalExact(a)===normalExact(v)))return true;
  if(['Expressions','Factorising'].includes(q.topic)&&equivalentExpression(a,b,q.topic==='Factorising'))return true;
  // Fraction questions explicitly request simplified fractions.
  if(/^-?\d+\/\d+$/.test(normalExact(b))&&/^-?\d+\/\d+$/.test(normalExact(a))){let [x,y]=normalExact(a).split('/').map(Number),[u,v]=normalExact(b).split('/').map(Number);return y>0&&gcd(Math.abs(x),y)===1&&x*v===u*y}
 }
 return false
}

// Safe, limited arithmetic parser for algebra answers. No eval or code execution.
function expressionValue(src,x){
 const v=normalExact(src).replace(/²/g,'^2').replace(/×/g,'*').replace(/÷/g,'/');let tok=v.match(/\d+(?:\.\d+)?|x|[()+*\/^-]/g)||[];if(tok.join('')!==v||tok.length>80)throw Error();let i=0;
 const atom=()=>{let t=tok[i++];if(t==='('){let out=add();if(tok[i++]!==')')throw Error();return out}if(t==='x')return x;if(t&&/^\d/.test(t))return Number(t);throw Error()};
 const power=()=>{let z=atom();if(tok[i]==='^'){i++;let exp=tok[i++];if(!['2','3'].includes(exp))throw Error();z=z**Number(exp)}return z};
 const unary=()=>{if(tok[i]==='+'){i++;return unary()}if(tok[i]==='-'){i++;return -unary()}return power()};
 const mul=()=>{let z=unary();while(i<tok.length){let t=tok[i];if(t==='*'||t==='/'){i++;let a=unary();z=t==='*'?z*a:z/a}else if(t==='('||t==='x'||/^\d/.test(t))z*=unary();else break}return z};
 const add=()=>{let z=mul();while(tok[i]==='+'||tok[i]==='-'){let t=tok[i++];let a=mul();z=t==='+'?z+a:z-a}return z};let val=add();if(i!==tok.length||!Number.isFinite(val))throw Error();return val;
}
function equivalentExpression(a,b,factor){try{if(factor&&!/^[-+]?\d*x?\(/.test(normalExact(a)))return false;return [-3,-1,0,1,2,5].every(x=>Math.abs(expressionValue(a,x)-expressionValue(b,x))<1e-7)}catch(e){return false}}
