// When a card comes back. A record: d = due day, i = gap in days, e = ease, n = answers, c = right answers,
// l = lapses, f = first day seen, m = {country clicked by mistake: times}
const dayNo=(t=new Date())=>Math.floor((t.getTime()-t.getTimezoneOffset()*6e4)/864e5);
// which waiting cards to take first: the ones that are latest for the gap they have, then the ones missed most
const mostDue=(a,b,today=dayNo())=>(today-b.d+1)/b.i-(today-a.d+1)/a.i||b.l-a.l;
function schedule(prev,grade,today=dayNo(),rnd=Math.random){ // grade: 'good' | 'guess' | 'easy' | 'wrong'
  const p=prev?{...prev,m:{...prev.m}}:{i:0,e:2.4,n:0,c:0,l:0,f:today,m:{}};
  const first=!p.i;
  if(first)p.f??=today;
  p.n++;
  if(grade=='wrong'){p.l++;p.e=Math.max(1.3,p.e-.2);p.i=1}
  else{
    p.c++;
    if(grade=='guess'){p.e=Math.max(1.3,p.e-.1);p.i=1}
    else{
      // a card answered late but still known has earned the longer gap
      const real=first?0:Math.max(p.i,p.i+(today-p.d)/2);
      p.i=first?(grade=='easy'?5:3):p.i<=1?(grade=='easy'?6:3):Math.round(real*p.e*(grade=='easy'?1.4:1));
      if(grade=='easy')p.e=Math.min(3,p.e+.1);
      if(p.i>4)p.i=Math.max(4,Math.round(p.i*(.93+rnd()*.14)));
      p.i=Math.min(p.i,365);
    }
  }
  p.d=today+p.i;return p}
