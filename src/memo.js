// A single set of instructions is used in the simulator and in the printable handout.
const sources={
  ut:'https://nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/turning',
  sig:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/giving-signals',
  stop:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/giving-way/driving-up-to-an-intersection',
  guide:'https://www.nzta.govt.nz/assets/resources/driver-licence-test-guides/restricted-test-guide.pdf',
  round:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/giving-way/giving-way-at-roundabouts',
  shoulder:'https://www.nzta.govt.nz/driver-licences/sit-a-driving-test/practical-tests/driving-skills-syllabus/7-moving-off-from-the-kerb',
  lane:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/using-lanes-correctly',
  reverse:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/reversing',
  park:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/stopping-and-parking/where-not-to-park',
  side:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/keeping-left',
  follow:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/following-distance',
  bridge:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/giving-way/giving-way-on-one-lane-bridges',
  walk:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-other-road-users/sharing-the-road/sharing-the-road-with-pedestrians',
  speed:'https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-limits/speed-limits'
}
const refs=list=>'<div class="nzRefs"><strong>新西兰交通局 NZTA</strong>'+list.map(([id,title,page])=>
  `<a href="${sources[id]}${page?'#page='+page:''}" target="_blank" rel="noopener noreferrer">${title}</a>`).join('')+'</div>'

function sheet(page,title,tip,content,links){
  return `<section class="nzSheet" aria-label="${title}">
    <div class="nzKicker"><span>新西兰南岛自驾　/　新手备忘录</span><span>0${page}　/　02</span></div>
    <h2 class="nzTitle">${title}</h2>
    <div class="nzLead">${tip}</div>
    ${content}
    ${refs(links)}
  </section>`
}
function items(rows){
  return '<dl class="nzSteps">'+rows.map(([title,details])=>
    `<div><dt>${title}</dt><dd>${details}</dd></div>`).join('')+'</dl>'
}
const note=(title,body)=>`<div class="nzAside"><strong>${title}</strong>${body}</div>`
function circle(id,title,instruction){
  // Approach from the bottom, driving clockwise on the left.
  const paths=[
    ['M42 94V82Q42 58 18 58H11','24,50 10,58 24,66'],
    ['M42 94V81C42 70 25 69 25 50S42 30 42 19V10','34,24 42,10 50,24'],
    ['M42 94V81C42 70 25 69 25 50A25 25 0 0 1 72 38Q74 42 84 42H90','76,34 90,42 76,50']
  ]
  const [line,end]=paths[id]
  return `<div><svg viewBox="0 0 100 100" width="80" height="80" aria-hidden="true">
    <path d="M50 0V100M0 50H100" stroke="#c7dcdb" stroke-width="31"/>
    <circle cx="50" cy="50" r="37" fill="#c7dcdb"/>
    <circle cx="50" cy="50" r="13" fill="#f8fbf9" stroke="#81a6a0"/>
    <path d="${line}" stroke="#006b62" stroke-width="6" stroke-linecap="round" fill="none"/>
    <polygon points="${end}" fill="#006b62"/>
    <circle cx="42" cy="93" r="4.5" fill="#df8229" stroke="white" stroke-width="1.6"/>
    </svg><div><strong>${title}</strong>${instruction}</div></div>`
}

export function beginnerMemo(){
  const page1=sheet(1,'看过后视镜，还要查盲区','看镜，打灯至少 3 秒。横移前快速回头查同侧盲区，目光回到行驶方向，确认安全再动。',
    items([
      ['从左侧路边起步','看内镜、右镜，打右灯。<b>起步前从右肩回头看</b>，让直行车和骑车人先过。等车后再看一遍，别靠刚才的印象并入。'],
      ['变道','先找前后都够大的空隙。向左变道看左后方，向右变道看右后方。<b>确认后再移动车身</b>，一次换一条车道，完成后关灯。'],
      ['左转和右转','左转前查左后方，防止切到贴着车身直行的自行车。右转前查右后方，留意超车。<b>转入前看清目标道路</b>，留意过街行人。'],
      ['靠边和倒车','先读停车牌、箭头和时段，路边黄色虚线处禁停。向左靠边前看镜、打左灯、查左后。倒车前绕车检查，倒车时直接回头看，兼顾车头摆动。看不清就停。'],
      ['刹车和跟车','准备减速前留意后车，遇险立即制动。<b>正常至少留 2 秒</b>，雨天至少留 <b>4 秒</b>。前车过路牌后开始数，数完前别到那块牌。']
    ])+
    `<h3 class="nzSub">到路口，先读牌再决定要不要停</h3>
    <div class="nzPair">
      <div><strong>STOP　完全停稳</strong>在停车线前完全停住，看清各方并让行。即使没车也要停。实际规则未设固定秒数。</div>
      <div><strong>GIVE WAY　减速让行</strong>必要时停车。T 字口先看信号和标志。无其他控制时，路到尽头的一方让主路车辆。</div>
    </div>`+
    note('模拟器操作','<b>Z / X / C</b> 看左镜、内镜、右镜，再按同键回正。<b>J / K / L</b> 看左后、正后、右后。<b>Q / E</b> 打左灯、右灯。同一动作看一次内镜或相应外镜即可记入，回头单独判定。实际路况有变要重新观察。')+
    note('三秒加练','STOP 从完全停稳起连续计满 3 秒，提前挪动车辆重计。打灯与停车分开计时，关灯或换向后重新计灯。时间够了也要等到安全。')+
    `<div class="nzRehearse"><strong>上车前试一遍　/　从左侧路边驶出</strong><div>按 X 看内镜，再按 X 回正。按 E 打右灯，等满 3 秒。轻点 L 查右后盲区。<b>这时若有车跟上来怎么办？</b> 留在原位让它先过，重新观察后再起步。</div></div>`,
    [['shoulder','路边起步'],['lane','变道'],['ut','转弯'],['sig','打灯'],['reverse','倒车'],['park','停车'],['follow','跟车'],['stop','路口让行'],['guide','路考观察',20]])
  const page2=sheet(2,'转过去，仍然靠左','从停车场出来、休息后重新上路、驶入空旷小路时，先找中线和车道箭头。双向道路上，确认自己在中线左边。',
    `<h3 class="nzSub">顺时针走环岛，先看箭头选车道</h3>
    <div class="nzIntro">入环岛前，让右方驶来、会穿过你路线的车先走。下图从橙点出发，示意常见四岔环岛。</div>
    <div class="nzCircles">${circle(0,'第一出口左转','进岛前打左灯<br>保持至驶出')}${circle(1,'直行','入岛不打灯<br>过前一出口打左灯')}${circle(2,'超过半圈','进岛前打右灯<br>过前一出口换左灯')}</div>`+
    note('别抢打左灯','经过前一出口时尽快打左灯。小环岛可能给不满 3 秒，按实际空间尽早示意。模拟加练要求满 3 秒，进岛前先减速。不要为了凑时间误导他人或在岛内急停。')+
    items([
      ['右转穿过对向车道','同等优先权下，右转让对向直行和左转车。留意摩托车可能被大车遮住。转完再确认靠左，别顺手开到对向车道。'],
      ['U 形掉头','先确认允许、视野好、空间够。看镜、打右灯，查右后盲区，双向都安全才转。在高速公路（motorway）或有禁掉头标志的地方禁止掉头。'],
      ['单车道桥','红圈牌上的小红箭头朝前，先让对向车。蓝牌大白箭头表示己方优先，仍要看清桥上有无车辆。桥没空就等在桥外。'],
      ['山路和窄路','弯前减速。没有中线或车道划分、可能迎面会车时，车速要低到能在<b>前方可见畅通距离的一半</b>内停住。风景再好，也先找安全停车处。'],
      ['斑马线和校车','斑马线前留意正在等候和已经上横道的行人，停车让行。校车停下让孩子上下车时，<b>两个方向</b>经过都不得超过 <b>20 km/h</b>。']
    ])+
    note('模拟路考','本路线最后加练 U 形掉头。新西兰小客车限制驾照路考中，缺少合适的倒车侧方泊位时，考官可改考三点掉头。三点掉头要按要求分步完成，不能用一次 U 形掉头代替。'),
    [['side','靠左'],['round','环岛'],['stop','让行'],['ut','掉头'],['bridge','单车道桥'],['speed','车速'],['walk','行人和校车'],['guide','三点掉头',29]])
  return '<article class="nzMemo" lang="zh-CN">'+page1+page2+'</article>'
}
export function memoDocument(css){
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>新西兰南岛自驾新手备忘录</title><style>${css}</style></head>
    <body class="nzDocument"><div class="nzToolbar"><span>行前或安全停车后阅读</span><button type="button" onclick="window.print()">打印或保存 PDF</button></div>
    <main>${beginnerMemo()}</main></body></html>`
}
