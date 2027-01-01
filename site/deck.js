// Starter deck. Each row: [id, deck, answers, visual or null, question, note]
// Visuals are drawn by the page: s = sign text, p = number plate, r = road markings [edge, centre, dashed centre, dashed edge]
const S=(t,c='white')=>({s:t,c}), P=(t,bg,fg,l,r)=>({p:t,bg,fg,l,r}), R=(edge,centre,dash=true,edgeDash=false)=>({r:[edge,centre,dash,edgeDash]});
const STARTER=[
// stop signs and road words
['w-alto','Road words','MX GT CR PA',S('ALTO','red'),'Where do stop signs say ALTO?','Mexico and Central America. South America writes PARE.'],
['w-pare','Road words','BR AR CL CO PE EC UY PY BO DO PR',S('PARE','red'),'Where do stop signs say PARE?','South America, plus the Dominican Republic and Puerto Rico. Spain writes STOP.'],
['w-dur','Road words','TR',S('DUR','red'),'Where do stop signs say DUR?','Türkiye.'],
['w-bh','Road words','MY',S('BERHENTI','red'),'Where do stop signs say BERHENTI?','Malaysia. Indonesia writes STOP.'],
['w-max','Road words','CA',S('MAXIMUM 80','white'),'Where do speed signs say MAXIMUM?','Canada, in km/h. The United States writes SPEED LIMIT, in mph.'],
// number plates
['p-yel','Number plates','NL LU',P('12-ABC-3','#f5c400','#111','#0a4ba0'),'Yellow plates on the front and the back, with a blue strip on the left','The Netherlands and Luxembourg both do this. Dutch plates have dashes between the groups.'],
['p-gb','Number plates','GB',P('AB12 CDE','#f5c400','#111'),'Yellow plate on the back, white plate on the front, driving on the left','United Kingdom.'],
['p-two','Number plates','IT FR AL',P('AB 123 CD','#fff','#111','#0a4ba0','#0a4ba0'),'White plates with a blue strip at both ends','Italy, France and Albania. Older cars in all three can differ.'],
['p-co','Number plates','CO',P('ABC 123','#f5c400','#111'),'South America, with yellow plates on private cars','Colombia, front and back.'],
['p-il','Number plates','IL',P('12·345·67','#f5c400','#111','#0a4ba0'),'Long yellow plates outside Europe, with only digits','Israel. The digits are split by dots or dashes.'],
['p-my','Number plates','MY SG',P('WAB 1234','#111','#fff'),'Black plates with white characters, driving on the left','Malaysia, and many cars in Singapore. Indonesia also had black plates until it began to switch to white.'],
['p-bt','Number plates','BT',P('BP-1-A1234','#c1121f','#fff'),'Red plates with white text on private cars','Bhutan.'],
// lines, sides of the road
['r-no','Roads','NO',R('#fff','#f5c400'),'Western Europe, with a yellow centre line and white edges','Norway. Most of Europe paints the centre line white.'],
['r-ie','Roads','IE',R('#f5c400','#fff',true,true),'Driving on the left, with dashed yellow lines along the edge of the road','Ireland. The United Kingdom has white edge lines.'],
['r-za','Roads','ZA BW NA LS SZ',R('#f5c400','#fff'),'Southern Africa, with solid yellow edge lines and a white centre line','South Africa and its neighbours Botswana, Namibia, Lesotho and Eswatini.'],
['r-us','Roads','US CA',R('#fff','#f5c400',false),'Yellow centre lines, white edge lines, very wide roads and English signs','United States and Canada. Check whether speeds are in mph or km/h.'],
['l-eu','Roads','GB IE MT CY',null,'Where in Europe do they drive on the left?','Four island countries: the United Kingdom, Ireland, Malta and Cyprus. The Isle of Man, Jersey and Guernsey do too.','GB IE MT CY IM JE GG'],

['l-sea','Roads','TH MY SG ID',null,'Where in Southeast Asia do they drive on the left?','Thailand, Malaysia, Singapore and Indonesia.'],
['y-speed','Roads','SE FI IS',null,'Speed limit signs with a yellow face inside the red ring','Sweden, Finland and Iceland. Most of Europe uses a white face.'],
// google car
['c-ke','Street View car','KE',null,'A black snorkel sticks up at the front corner of the Street View car','Kenya.'],
['c-low','Street View car','JP CH LI',null,'The camera sits noticeably lower than normal','Japan, Switzerland and Liechtenstein.'],
// landscape
['v-ph','Street scenes','PH',null,'Long, brightly decorated jeepneys carry passengers','The Philippines.'],
['v-bd','Street scenes','BD',null,'Green three-wheeled "CNG" taxis with cage doors, on crowded roads','Bangladesh.'],
];
const STARTER_CARDS=[...LANG_CARDS,...STARTER.map(([id,k,a,v,t,n,ok])=>({id:'st-'+id,k,a:a.split(' '),ok:ok?ok.split(' '):undefined,v,t,n,st:1}))];
