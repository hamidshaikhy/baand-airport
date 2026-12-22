export const LANGS = ['en', 'fa'] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (s: string): s is Lang => (LANGS as readonly string[]).includes(s);
export const dirOf = (l: Lang) => (l === 'fa' ? 'rtl' : 'ltr') as 'rtl' | 'ltr';

type Step = 'read' | 'fog' | 'pick' | 'move' | 'plan' | 'apply' | 'planNone' | 'day';
const en = {
  title: 'Baand, control room of Morvarid Airport',
  description: 'Find a parking spot for every aircraft at a busy island airport. Bring fog, move flights and replay the whole day.',
  name: 'Baand', other: 'باند', airport: 'Morvarid Airport',
  /** Planes are called by the city they come from. */
  plane: {
    from: (c: string) => `Plane from ${c}`, to: (c: string) => `to ${c}`, that: (c: string) => `the plane from ${c}`, another: 'another plane',
    taken: (t: string, g: string, b: string) => `It arrives at ${t} and should park at ${g}, but ${b} is still there.`, leaves: (t: string) => `That one leaves at ${t}.`,
    queue: (t: string, g: string) => `It arrives at ${t} and should park at ${g}, but planes lining up to take off block the way.`, shut: (t: string, g: string) => `It arrives at ${t} and should park at ${g}, but that spot is closed.`,
    cost: (n: string) => `If you do nothing, it waits ${n} minutes.`, forever: 'If you do nothing, it waits all day.', short: (t: string) => `Arrives ${t}`,
    ask: 'Where should it park?', looking: 'Looking for free spots…', free: 'Free by then', still: (n: string) => `Still waits ${n} min`, others: 'makes another plane wait', bus: 'passengers take a bus', none: 'There is no better spot. It has to wait.',
    trip: { from: (c: string) => `Comes from ${c}`, here: 'Parks here, at Morvarid Airport', to: (c: string) => `Goes on to ${c}`, home: (c: string) => `Flies home to ${c} at the end`, night: 'Stays here overnight' },
    next: 'Arriving next', goes: (g: string) => `parks at ${g}`,
  },
  stats: { onTime: 'On time', conflicts: 'Problems', ground: 'On the ground', saved: 'Delay avoided', min: (n: string) => `${n} min`,
    onTimeTip: 'Departures around this hour that leave at most 15 minutes late', conflictsTip: 'Planes whose spot will still be taken when they arrive', groundTip: 'Planes on the ground right now', savedTip: 'Minutes of delay your changes have avoided, compared with doing nothing' },
  fog: { on: 'Bring fog', off: 'Clear the fog', band: 'Fog', tip: 'Closes the runway at the top of the map for 90 minutes' },
  lang: 'فارسی', langLabel: 'نمایش فارسی',
  help: 'Help', close: 'Close',
  time: { play: 'Play', pause: 'Pause', speed: 'Speed', speedTip: (n: string) => `One real minute is ${n} airport minutes`, live: 'Back to now', day: 'Whole day', dayTip: 'Drag back to see what happened, forward to see what is expected', past: (t: string) => `You are looking at the past, ${t}.`, future: (t: string) => `You are looking at the forecast for ${t}.`, replay: 'Past', forecast: 'Forecast', liveNow: 'Now', readOnly: 'You are looking at another time. Go back to now to change something.' },
  map: { label: 'Live map of the airport', in: 'Zoom in', out: 'Zoom out', fit: 'Whole airport', loading: 'Preparing the airport…' },
  board: { label: 'Parking timetable', now: 'Back to now', free: 'Free', busy: (n: string) => `Taken for ${n} min`, small: 'Too small', closed: 'Closed', gateTip: 'Show this spot', hint: 'Each row is a parking spot (gate), each bar a plane. Drag a bar to another row to move the plane.',
    key: { next: 'Not here yet', here: 'Parked now', done: 'Left', late: 'Leaves late', wait: 'Waits for its spot' },
    wide: 'for large planes', bus: 'by bus', waits: (n: string) => `waits ${n} min`, zoomIn: 'Show fewer hours', zoomOut: 'Show more hours' },
  panel: {
    attention: 'These planes have no spot', attentionText: 'Click one to choose another spot for it.', calm: 'Every plane has a spot', calmText: 'Nothing to do right now. Bring fog to close a runway and make it harder.',
    solve: 'Suggest a fix for all', solving: 'Working on it…', plan: (n: string) => `Suggestion: move ${n} planes`, planOne: 'Suggestion: move 1 plane', planNone: 'No move makes this better. They have to wait until a spot is free.', planText: (a: string, b: string, s: string) => `Problems drop from ${a} to ${b}, with ${s} minutes less delay.`, apply: 'Do it', dismiss: 'No thanks', more: (n: string) => `and ${n} more`,
    arrival: 'Arrives', departure: 'Leaves', planned: 'Planned', expected: 'Expected', overnight: 'Stays overnight', pax: 'passengers', narrow: 'Small plane', wideBody: 'Large plane',
    turn: 'Work on the plane', other: 'Move it to another spot', saves: (n: string) => `all delays: ${n} min less`, costs: (n: string) => `all delays: ${n} min more`, same: 'all delays: no change', best: 'Best', next: (n: string) => `Next problem (${n} left)`,
    gateNarrow: 'Spot for small planes', gateWide: 'Spot for large planes', bridge: 'Passengers walk over a bridge', byBus: 'Passengers take a bus', nowHere: 'Now', nextHere: 'Next', nobody: 'Empty', none: 'No more planes today', shut: 'Close for an hour', open: 'Open it again', shutText: 'Planes that should park here will have to wait or move.', isShut: (t: string) => `Closed until ${t}`,
    line: (a: string, code: string) => `${a}, flight ${code}`, sinceNight: 'Since last night', back: 'Back to the list', locked: 'This plane is already on its way to its spot, so it cannot be moved.', follow: 'Follow on the map', unfollow: 'Stop following',
  },
  phase: { inbound: 'In the air', landing: 'Landing', 'taxi-in': 'On the way to its spot', bay: 'Waiting for its spot', gate: 'Parked', push: 'Backing out', 'taxi-out': 'On the way to the runway', queue: 'In line to take off', takeoff: 'Taking off', gone: 'Gone' },
  task: { deboard: 'Getting off', unload: 'Bags out', cater: 'Food', clean: 'Cleaning', fuel: 'Fuel', load: 'Bags in', board: 'Getting on', close: 'Doors' },
  say: { moved: (c: string, g: string) => `The plane from ${c} will park at ${g}.`, undone: 'Last change undone', fog: 'Fog has closed the runway at the top. All planes now share the other one.', clear: 'The fog is gone.', closed: (g: string) => `${g} is closed for an hour`, opened: (g: string) => `${g} is open again`, planned: (n: string) => `${n} moved`, late: (c: string, n: string) => `The plane from ${c} will be ${n} minutes late` },
  undo: 'Undo',
  tip: { route: (a: string, b: string) => `From ${a}, on to ${b}, then home to ${a}`, stays: (a: string) => `From ${a}, stays overnight`, gate: (g: string, a: string, b: string) => `Parks at ${g}, ${a} to ${b}`, from: (g: string, a: string) => `Parks at ${g} from ${a}`, until: (g: string, b: string) => `Parked at ${g} until ${b}`, waits: (n: string) => `Has to wait ${n} min for its spot`, late: (n: string) => `Leaves ${n} min late`, drag: 'Drag its bar to move it' },
  guide: {
    title: 'You decide where planes park', text: 'This is Morvarid Airport, on a small island. Every plane that lands needs a parking spot, which airports call a gate. Usually its spot is free. Sometimes another plane is still there, and then you find it a new one. Time runs by itself.',
    start: 'Show me, step by step', alone: 'I will start on my own',
    one: 'Each row is a parking spot. Each bar is a plane: it comes from one city, parks here, and flies on to another.', two: 'Red: the spot is still taken, so the plane has to wait.', three: 'Move it to a free spot and the red is gone.',
    practise: 'Practise step by step', restarts: 'Practice starts the day again from 16:40.', next: 'Next', skip: 'Skip', finish: 'Done', of: (a: number, b: number) => `Step ${a} of ${b}`,
    steps: {
      read: ['This bar is a plane', 'The row shows where it is parked. The left end is when it arrived, the right end is when it leaves. The yellow line is now.'],
      fog: ['Now make some trouble', 'Press this button. Fog closes one runway and planes run late.'],
      pick: ['These planes have nowhere to park', 'Click the first one.'],
      move: ['Choose another spot', 'Free spots are green here, on the map and in the timetable. Click the first one, it is the best.'],
      plan: ['One solved', 'You do not have to do the rest one by one. Ask for a suggestion.'],
      apply: ['This is the suggestion', 'The dashed bars below show the new places. Click to do it.'],
      planNone: ['Nothing better right now', 'The planes that are left have to wait a little.'],
      day: ['See any time of the day', 'Drag to the left for the past, to the right for the forecast.'],
    } as Record<Step, [string, string]>,
  },
  helpText: { c: 'Drag the day bar to see the past or the forecast. Point at a plane to see what it is.', keysTitle: 'Keyboard', keys: [['Space', 'play or pause'], ['↑ ↓', 'move the selected plane to the next free spot'], ['← →', 'previous or next plane'], ['F', 'bring or clear fog'], ['P', 'suggest a fix'], ['Ctrl Z', 'undo'], ['L', 'back to now'], ['+ −', 'zoom the map'], ['Esc', 'clear the selection']] as [string, string][], foot: 'Airport, airlines and flights are invented. Nothing is sent anywhere.' },
  end: { title: 'The day is over', text: (a: string, s: string) => `${a} of planes left on time. You avoided ${s} minutes of delay.`, again: 'Start again' },
  credit: 'Designed and built by Hamid Shaikhy',
};
export type Dict = typeof en;

const fa: Dict = {
  title: 'باند، اتاق کنترل فرودگاه مروارید',
  description: 'برای هواپیماهای یک فرودگاه شلوغ جزیره‌ای جای پارک پیدا کن. مه بیاور، پروازها را جابه‌جا کن و کل روز را دوباره ببین.',
  name: 'باند', other: 'Baand', airport: 'فرودگاه مروارید',
  plane: {
    from: (c) => `هواپیمای ${c}`, to: (c) => `به ${c}`, that: (c) => `هواپیمای ${c}`, another: 'یک هواپیمای دیگر',
    taken: (t, g, b) => `ساعت ${t} می‌رسد و باید در ${g} پارک کند، ولی ${b} هنوز آنجاست.`, leaves: (t) => `آن یکی ساعت ${t} می‌رود.`,
    queue: (t, g) => `ساعت ${t} می‌رسد و باید در ${g} پارک کند، ولی هواپیماهایی که منتظر بلند شدن‌اند راه را بسته‌اند.`, shut: (t, g) => `ساعت ${t} می‌رسد و باید در ${g} پارک کند، ولی آنجا بسته است.`,
    cost: (n) => `اگر کاری نکنی، ${n} دقیقه معطل می‌شود.`, forever: 'اگر کاری نکنی، تا آخر روز معطل می‌ماند.', short: (t) => `ساعت ${t} می‌رسد`,
    ask: 'کجا پارک کند؟', looking: 'دارم جای خالی پیدا می‌کنم…', free: 'تا آن موقع خالی است', still: (n) => `باز هم ${n} دقیقه معطل می‌شود`, others: 'یک هواپیمای دیگر معطل می‌شود', bus: 'مسافرها با اتوبوس می‌روند', none: 'جای بهتری نیست. باید کمی صبر کند.',
    trip: { from: (c) => `از ${c} می‌آید`, here: 'اینجا در فرودگاه مروارید پارک می‌کند', to: (c) => `بعد به ${c} می‌رود`, home: (c) => `آخرش به ${c} برمی‌گردد`, night: 'شب همین‌جا می‌ماند' },
    next: 'هواپیماهای بعدی', goes: (g) => `می‌رود به ${g}`,
  },
  stats: { onTime: 'سر وقت', conflicts: 'مشکل', ground: 'روی زمین', saved: 'تأخیر کم‌شده', min: (n) => `${n} دقیقه`,
    onTimeTip: 'چند درصد پروازهای این ساعت‌ها سر وقت می‌روند. تأخیر تا ۱۵ دقیقه حساب نمی‌شود.', conflictsTip: 'هواپیماهایی که وقتی می‌رسند، جایشان هنوز پر است', groundTip: 'هواپیماهایی که الان روی زمین‌اند', savedTip: 'تغییرهای تو چند دقیقه از تأخیرها کم کرده است' },
  fog: { on: 'مه بیاور', off: 'مه را ببر', band: 'مه', tip: 'باند بالای نقشه را ۹۰ دقیقه می‌بندد. باند جایی است که هواپیما می‌نشیند و بلند می‌شود.' },
  lang: 'English', langLabel: 'Switch to English',
  help: 'راهنما', close: 'بستن',
  time: { play: 'ادامه', pause: 'توقف', speed: 'سرعت', speedTip: (n) => `هر یک دقیقه‌ی واقعی برابر ${n} دقیقه‌ی فرودگاه است`, live: 'برگشت به الان', day: 'کل روز', dayTip: 'به چپ بکش تا گذشته را ببینی، به راست بکش تا آینده را ببینی', past: (t) => `داری گذشته را می‌بینی، ساعت ${t}.`, future: (t) => `داری پیش‌بینی ساعت ${t} را می‌بینی.`, replay: 'گذشته', forecast: 'پیش‌بینی', liveNow: 'الان', readOnly: 'داری ساعت دیگری را می‌بینی. برای تغییر دادن، به الان برگرد.' },
  map: { label: 'نقشه‌ی زنده‌ی فرودگاه', in: 'نزدیک‌تر', out: 'دورتر', fit: 'کل فرودگاه', loading: 'فرودگاه دارد آماده می‌شود…' },
  board: { label: 'جدول جاهای پارک', now: 'برگشت به الان', free: 'خالی', busy: (n) => `${n} دقیقه پر است`, small: 'کوچک است', closed: 'بسته', gateTip: 'دیدن این جای پارک', hint: 'هر ردیف یک جای پارک (گیت) است و هر نوار یک هواپیما. نوار را به ردیف دیگری بکش تا جایش عوض شود.',
    key: { next: 'هنوز نرسیده', here: 'پارک کرده', done: 'رفته', late: 'دیر می‌رود', wait: 'منتظر خالی شدن جا' },
    wide: 'برای هواپیمای بزرگ', bus: 'با اتوبوس', waits: (n) => `${n} دقیقه معطل`, zoomIn: 'نمایش ساعت‌های کمتر', zoomOut: 'نمایش ساعت‌های بیشتر' },
  panel: {
    attention: 'این هواپیماها جا ندارند', attentionText: 'روی یکی بزن تا جای دیگری برایش انتخاب کنی.', calm: 'همه‌ی هواپیماها جا دارند', calmText: 'فعلاً کاری نداری. اگر می‌خواهی سخت‌تر شود، مه بیاور تا یک باند بسته شود.',
    solve: 'برای همه پیشنهاد بده', solving: 'دارم حساب می‌کنم…', plan: (n) => `پیشنهاد: ${n} هواپیما جابه‌جا شوند`, planOne: 'پیشنهاد: ۱ هواپیما جابه‌جا شود', planNone: 'هیچ جابه‌جایی‌ای کمک نمی‌کند. باید صبر کنند تا جا خالی شود.', planText: (a, b, s) => `تعداد مشکل‌ها از ${a} به ${b} می‌رسد و ${s} دقیقه تأخیر کم می‌شود.`, apply: 'انجام بده', dismiss: 'نه، ممنون', more: (n) => `و ${n} تای دیگر`,
    arrival: 'می‌رسد', departure: 'می‌رود', planned: 'طبق برنامه', expected: 'در عمل', overnight: 'شب می‌ماند', pax: 'مسافر', narrow: 'هواپیمای کوچک', wideBody: 'هواپیمای بزرگ',
    turn: 'آماده شدن برای پرواز بعدی', other: 'ببرش جای دیگر', saves: (n) => `کل تأخیرها ${n} دقیقه کم می‌شود`, costs: (n) => `کل تأخیرها ${n} دقیقه زیاد می‌شود`, same: 'کل تأخیرها عوض نمی‌شود', best: 'بهترین', next: (n) => `مشکل بعدی (${n} تا مانده)`,
    gateNarrow: 'برای هواپیمای کوچک', gateWide: 'برای هواپیمای بزرگ', bridge: 'مسافرها از پل سوار می‌شوند', byBus: 'پل ندارد، مسافرها با اتوبوس می‌روند', nowHere: 'الان', nextHere: 'بعدی', nobody: 'خالی', none: 'امروز هواپیمای دیگری ندارد', shut: 'یک ساعت ببندش', open: 'دوباره بازش کن', shutText: 'هواپیماهایی که باید اینجا پارک کنند معطل می‌شوند یا جای دیگری می‌خواهند.', isShut: (t) => `تا ${t} بسته است`,
    line: (a, code) => `شرکت ${a}، پرواز ${code}`, sinceNight: 'از دیشب', back: 'برگشت به فهرست', locked: 'این هواپیما دارد به جایش می‌رود و دیگر نمی‌شود جابه‌جایش کرد.', follow: 'دنبالش کن', unfollow: 'دیگر دنبالش نکن',
  },
  phase: { inbound: 'هنوز در آسمان است', landing: 'دارد می‌نشیند', 'taxi-in': 'دارد به جایش می‌رود', bay: 'منتظر خالی شدن جا', gate: 'پارک کرده', push: 'دارد از جایش بیرون می‌آید', 'taxi-out': 'دارد به باند می‌رود', queue: 'منتظر بلند شدن', takeoff: 'دارد بلند می‌شود', gone: 'رفته' },
  task: { deboard: 'پیاده شدن', unload: 'تخلیه‌ی بار', cater: 'غذا', clean: 'نظافت', fuel: 'سوخت', load: 'بارگیری', board: 'سوار شدن', close: 'بستن درها' },
  say: { moved: (c, g) => `هواپیمای ${c} در ${g} پارک می‌کند.`, undone: 'آخرین تغییر برگردانده شد', fog: 'مه، باند بالای نقشه را بست. حالا همه‌ی هواپیماها از یک باند استفاده می‌کنند.', clear: 'مه رفت.', closed: (g) => `${g} یک ساعت بسته شد`, opened: (g) => `${g} دوباره باز شد`, planned: (n) => `${n} هواپیما جابه‌جا شد`, late: (c, n) => `هواپیمای ${c} با ${n} دقیقه تأخیر می‌رسد` },
  undo: 'برگردان',
  tip: { route: (a, b) => `از ${a} می‌آید، به ${b} می‌رود و آخرش به ${a} برمی‌گردد`, stays: (a) => `از ${a} می‌آید و شب می‌ماند`, gate: (g, a, b) => `از ${a} تا ${b} در ${g} می‌ماند`, from: (g, a) => `از ${a} در ${g} می‌ماند`, until: (g, b) => `تا ${b} در ${g} می‌ماند`, waits: (n) => `${n} دقیقه باید منتظر جا بماند`, late: (n) => `${n} دقیقه دیر می‌رود`, drag: 'برای جابه‌جایی، نوارش را بکش' },
  guide: {
    title: 'تو می‌گویی هواپیماها کجا پارک کنند', text: 'اینجا فرودگاه مروارید است، در یک جزیره‌ی کوچک. هر هواپیمایی که می‌نشیند یک جای پارک می‌خواهد. در فرودگاه به آن «گیت» می‌گویند. معمولاً جایش خالی است. ولی گاهی هواپیمای قبلی هنوز آنجاست و تو باید جای دیگری پیدا کنی. زمان هم خودش جلو می‌رود.',
    start: 'قدم‌به‌قدم نشانم بده', alone: 'خودم شروع می‌کنم',
    one: 'هر ردیف یک جای پارک است. هر نوار یک هواپیماست: از شهری می‌آید، اینجا پارک می‌کند و به شهر دیگری می‌رود.', two: 'قرمز یعنی جایش هنوز پر است و هواپیما باید معطل شود.', three: 'هواپیما را به یک جای خالی ببر تا قرمزی از بین برود.',
    practise: 'تمرین قدم‌به‌قدم', restarts: 'تمرین، روز را از ساعت ۱۶:۴۰ دوباره شروع می‌کند.', next: 'بعدی', skip: 'رد کن', finish: 'تمام', of: (a, b) => `قدم ${a} از ${b}`,
    steps: {
      read: ['این نوار یک هواپیماست', 'اسم ردیف می‌گوید کجا پارک کرده. سمت چپ نوار ساعت رسیدن است و سمت راستش ساعت رفتن. خط زرد عمودی یعنی همین الان.'],
      fog: ['حالا یک دردسر درست کن', 'این دکمه را بزن. مه یکی از دو باند را می‌بندد و هواپیماها دیر می‌رسند. باند جایی است که هواپیما می‌نشیند و بلند می‌شود.'],
      pick: ['این هواپیماها جای پارک ندارند', 'روی اولی بزن.'],
      move: ['یک جای دیگر انتخاب کن', 'جاهای خوب سبزند: اینجا، روی نقشه و در جدول. اولی از همه بهتر است، همان را بزن.'],
      plan: ['یکی حل شد', 'لازم نیست بقیه را یکی‌یکی حل کنی. یک پیشنهاد بگیر.'],
      apply: ['این پیشنهاد است', 'نوارهای خط‌چین پایین صفحه، جاهای تازه‌اند. بزن تا انجام شود.'],
      planNone: ['فعلاً راه بهتری نیست', 'هواپیماهای مانده باید کمی صبر کنند.'],
      day: ['هر ساعتی از روز را ببین', 'به چپ بکش تا گذشته را ببینی، به راست بکش تا پیش‌بینی را ببینی.'],
    },
  },
  helpText: { c: 'نوار «کل روز» را بکش تا گذشته یا پیش‌بینی را ببینی. موس را روی هر هواپیما نگه دار تا بگوید چیست.', keysTitle: 'میان‌برهای صفحه‌کلید', keys: [['Space', 'ادامه یا توقف'], ['↑ ↓', 'بردن هواپیمای انتخاب‌شده به جای خالی بعدی'], ['← →', 'هواپیمای قبلی یا بعدی'], ['F', 'آوردن یا بردن مه'], ['P', 'پیشنهاد گرفتن'], ['Ctrl Z', 'برگرداندن'], ['L', 'برگشت به الان'], ['+ −', 'دور و نزدیک کردن نقشه'], ['Esc', 'پاک کردن انتخاب']], foot: 'فرودگاه، شرکت‌ها و پروازها خیالی‌اند. هیچ اطلاعاتی هم جایی فرستاده نمی‌شود.' },
  end: { title: 'روز تمام شد', text: (a, s) => `${a} هواپیماها سر وقت رفتند. تو ${s} دقیقه از تأخیرها کم کردی.`, again: 'دوباره شروع کن' },
  credit: 'طراحی و ساخت: حمید شیخی',
};
export const DICT: Record<Lang, Dict> = { en, fa };

const FA = '۰۱۲۳۴۵۶۷۸۹';
export const digits = (s: string | number, l: Lang) => (l === 'fa' ? String(s).replace(/\d/g, (c) => FA[Number(c)]) : String(s));
export const clock = (t: number, l: Lang) => { const m = Math.max(0, Math.floor(t + 1e-6)); return digits(`${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, l); };
