import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const wide = '(min-width: 1024px) and (min-height: 620px)';

// Display corners in hero-devices.webp, before the CSS crop. The right edge is
// foreshortened. Rectify that plane, rather than zooming the entire composite
// about its centre (which also moves the display and the phone to the right).
function displayPlane() {
  const [x0, y0] = [160, 600], [x1, y1] = [1012, 648];
  const [x2, y2] = [1075, 1268], [x3, y3] = [221, 1302];
  const a = x1 - x2, b = x3 - x2, c = y1 - y2, d = y3 - y2;
  const dx = x0 - x1 + x2 - x3, dy = y0 - y1 + y2 - y3;
  const g = (d * dx - b * dy) / (a * d - b * c);
  const h = (a * dy - c * dx) / (a * d - b * c);
  return new DOMMatrix([
    x1 * (1 + g) - x0, y1 * (1 + g) - y0, 0, g,
    x3 * (1 + h) - x0, y3 * (1 + h) - y0, 0, h,
    0, 0, 1, 0,
    x0, y0, 0, 1,
  ]).inverse();
}

function openLaptop(root: HTMLElement) {
  const opening = root.querySelector<HTMLElement>('[data-opening]')!;
  const slot = opening.querySelector<HTMLElement>('[data-device-slot]')!;
  const camera = slot.querySelector<HTMLElement>('[data-camera]')!;
  const product = camera.querySelector<HTMLElement>('[data-product]')!;
  const image = product.querySelector('img')!;
  const steps = opening.querySelector<HTMLElement>('[data-steps]')!;
  const panel = steps.querySelector<HTMLElement>('[data-panel]')!;
  const laptop = panel.querySelector<HTMLElement>('[data-laptop]')!;
  const screen = laptop.firstElementChild!;
  const dashboard = laptop.querySelector<HTMLElement>('[data-dashboard]')!;
  const progress = steps.querySelector<HTMLElement>('[data-progress]')!;

  // Extend the natural sticky area to the first viewport. The live screen
  // occupies its final resting place even before it becomes visible.
  gsap.set(steps, { '--prelude': '0px' });
  gsap.set([image, laptop], { '--plane': 'none' });
  gsap.set(dashboard, { display: 'block' });
  const plane = displayPlane();
  const identity = new DOMMatrix().toFloat64Array();
  let end = identity, start = identity;
  const lens = { amount: 0 };
  function render() {
    // All four corners follow the same continuous path in either direction.
    // Avoid GSAP rounding the small perspective coefficients to four digits.
    const { amount } = lens;
    const project = (matrix: Float64Array, t: number) => t === 0 ? 'none' :
      'matrix3d(' + identity.map((v, i) => v + (matrix[i] - v) * t).join(',') + ')';
    image.style.setProperty('--plane', project(end, amount));
    laptop.style.setProperty('--plane', project(start, 1 - amount));
  }
  function measure() {
    const origin = opening.getBoundingClientRect().top;
    steps.style.setProperty('--prelude', origin - steps.getBoundingClientRect().top + 'px');
    laptop.style.setProperty('--plane', 'none');
    const frame = screen.getBoundingClientRect();
    const source = slot.getBoundingClientRect();
    const dock = parseFloat(getComputedStyle(panel).top);
    const x = frame.left - source.left - image.offsetLeft;
    const y = dock + frame.top - panel.getBoundingClientRect().top - (source.top - origin) - image.offsetTop;
    const target = new DOMMatrix().translate(x, y).scale(frame.width, frame.height)
      .multiply(plane).scale(2752 / image.offsetWidth, 1916 / image.offsetHeight);
    // The full-resolution dashboard follows the same plane from the other
    // coordinate system. The two screens coincide for the entire zoom.
    const bezel = laptop.getBoundingClientRect();
    const left = x + bezel.left - frame.left, top = y + bezel.top - frame.top;
    end = target.toFloat64Array();
    start = new DOMMatrix().translate(-left, -top).multiply(target.inverse())
      .translate(left, top).toFloat64Array();
    render();
  }
  measure();
  const scene = gsap.timeline({ defaults: { ease: 'sine.inOut' } })
    .to(slot.querySelector('figcaption'), { opacity: 0, duration: .1 }, 0)
    .to(camera.querySelector('[data-notices]'), { y: -18, opacity: 0, duration: .21 }, .025)
    .to(lens, { amount: 1, duration: .47, onUpdate: render }, .015)
    .fromTo(laptop, { autoAlpha: 0 }, { autoAlpha: 1, duration: .24 }, .09)
    .to(product, { opacity: 0, duration: .32 }, .14)
    .fromTo(screen, { '--view': '100%' }, { '--view': '0%', duration: .34 }, .45)
    .to(dashboard.firstElementChild, { xPercent: -14, duration: .34 }, .45)
    .fromTo(progress, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .24 }, .53)
    .to({}, { duration: .12 }, .88);
  ScrollTrigger.create({
    trigger: opening, start: 'top top', endTrigger: steps, end: 'top top',
    animation: scene, pin: camera, pinSpacing: false, scrub: .26, onRefresh: measure,
  });
}

// The last panel stops sticking at the bottom of the grid. From that exact
// scroll position the laptop and the first comparison share a moving centre.
// All measurements come from untransformed parents, including on resize.
function foldOrder(root: HTMLElement) {
  const steps = root.querySelector<HTMLElement>('[data-steps]')!;
  const panel = steps.querySelector<HTMLElement>('#underlag + [data-panel]')!;
  const laptop = panel.querySelector<HTMLElement>('[data-laptop]')!;
  const screen = laptop.firstElementChild!;
  const table = root.querySelector<HTMLElement>('[data-compare]')!;
  const row = table.firstElementChild as HTMLElement;
  const dx = () => table.getBoundingClientRect().left + row.offsetWidth / 2 -
    panel.getBoundingClientRect().left - laptop.offsetLeft - laptop.offsetWidth / 2;
  const dy = () => table.getBoundingClientRect().top + row.offsetHeight / 2 -
    steps.getBoundingClientRect().bottom + panel.offsetHeight - laptop.offsetTop - laptop.offsetHeight / 2;
  const fold = gsap.timeline({
    defaults: { ease: 'sine.inOut' },
    scrollTrigger: {
      trigger: steps, start: () => 'bottom ' + (parseFloat(getComputedStyle(panel).top) + panel.offsetHeight),
      endTrigger: table, end: 'top 31%', scrub: true, invalidateOnRefresh: true,
    },
  });
  // Unfold the two pieces of the answer on the white display before its
  // bezel dissolves. Keep the actual type undistorted throughout the fold.
  fold.set(laptop, { transformOrigin: '50% 50%' }, 0)
    .fromTo(laptop, { y: 0 }, { y: dy, ease: 'none', duration: 1 }, 0)
    .fromTo(row, { y: () => -dy() }, { y: 0, ease: 'none', duration: 1 }, 0)
    .fromTo(laptop, { x: 0 }, { x: dx, duration: .62 }, .24)
    .fromTo(row, { x: () => -dx() }, { x: 0, duration: .62 }, .24)
    .fromTo(screen.lastElementChild, { clipPath: 'inset(0 0 0% 0)' },
      { clipPath: 'inset(0 0 100% 0)', duration: .20 }, .21)
    .to(screen.firstElementChild, { opacity: 0, duration: .17 }, .37)
    .to(laptop, { scaleX: () => (row.offsetWidth + 36) / laptop.offsetWidth,
      scaleY: () => row.offsetHeight / laptop.offsetHeight, duration: .46 }, .40)
    .fromTo(laptop, { '--base': 1 }, { '--base': 0, duration: .28 }, .31)
    .fromTo(row, { scale: () => (laptop.offsetWidth - 80) / row.offsetWidth },
      { scale: 1, duration: .49 }, .49)
    .fromTo(row, { yPercent: 95 }, { yPercent: 0, duration: .23 }, .25)
    // Hide both halves before the stagger starts, including on reverse.
    // Otherwise the answer briefly shows through the last invoice line.
    .set(row.children, { clipPath: 'inset(0 0 100% 0)' }, 0)
    .fromTo(row, { opacity: 0 }, { opacity: 1, duration: .10 }, .30)
    .to(row.children, { clipPath: 'inset(0 0 0% 0)', duration: .15, stagger: .035 }, .315)
    .fromTo(row, { '--stroke': 0, borderColor: 'transparent' },
      { '--stroke': 1, borderColor: '#d7dfe9', duration: .29 }, .71)
    .to(laptop, { opacity: 0, duration: .21 }, .69);
}

// Use local triggers so a short viewport never has to finish a long timeline.
function enter(trigger: Element, start = 'top 96%', end = 'top 68%') {
  return gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger, start, end, scrub: true } });
}

// Only the hardware tilts. The notifications stay on a separate, readable plane.
function phoneEvents(team: HTMLElement) {
  const handset = team.querySelector<HTMLElement>('[data-handset]')!;
  const notice = team.querySelector<HTMLElement>('[data-shared] figure div[aria-hidden]')!;
  const events = team.querySelector<HTMLElement>('[data-events]')!;
  enter(handset, 'top 68%', 'top 17%')
    .fromTo(handset, { '--tilt': 1 }, { '--tilt': 0, ease: 'sine.inOut' });

  [events.firstElementChild!, notice, events.lastElementChild!].forEach((card, i) => {
    enter(card, 'top 93%', 'top 76%').from(card, {
      x: i === 0 ? -18 : 18, y: 12, scale: .93, opacity: 0, ease: 'power2.out',
    });
  });
}

function returnToOffice(root: HTMLElement, desktop: boolean) {
  const relay = root.querySelector<HTMLElement>('[data-relay]')!;
  const devices = relay.querySelector<HTMLElement>('[data-shared]')!;
  const [phone] = devices.querySelectorAll('figure');
  const notice = phone.querySelector('div[aria-hidden]')!;
  const line = devices.querySelector('[data-signal]')!;
  const update = devices.querySelector('[data-office-update]')!;

  if (desktop) {
    const machine = update.querySelector('div')!;
    // The spacer is part of the server layout. Pin just long enough for the
    // QR event to reach the office, without changing the document height.
    const extra = () => relay.offsetHeight - devices.offsetHeight;
    enter(relay, 'top 94%', 'top 38%').from(phone, { x: -40, y: 55, scale: .86 });
    const handoff = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: devices, start: 'center 54%', end: () => '+=' + extra(),
        pin: devices, pinSpacing: false, scrub: .18, invalidateOnRefresh: true,
      },
    });
    handoff
      .fromTo(notice, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .35 }, 0)
      .fromTo(line, { '--sync': 0 }, { '--sync': 1, duration: .46 }, .23)
      .fromTo(update.querySelector('p span')!, { opacity: 0 }, { opacity: 1, duration: .18 }, .55)
      .fromTo(machine, { '--pulse': 0 }, { '--pulse': 1, duration: .19 }, .61)
      .fromTo(machine.querySelector('span')!, { scale: .86, clipPath: 'inset(0 100% 0 0)' },
        { scale: 1, clipPath: 'inset(0 0% 0 0)', duration: .18 }, .70)
      .from(update.lastElementChild!, { y: 8, opacity: 0, duration: .21 }, .79);
  } else {
    enter(phone, 'top 98%', 'top 62%').from(phone, { y: 18 });
    enter(notice).from(notice, { y: 12, opacity: .4 });
    enter(line).fromTo(line, { '--sync': 0 }, { '--sync': 1 });
    enter(update).from(update, { y: 12 });
  }
}

// The last comparison becomes the top of the statistics panel. The stationary
// list and grid give us reliable endpoints even halfway through a resize.
function questionToChart(root: HTMLElement, desktop: boolean) {
  const list = root.querySelector<HTMLElement>('[data-compare]')!;
  const row = list.lastElementChild as HTMLElement;
  const grid = root.querySelector<HTMLElement>('#statistik')!;
  const stage = grid.querySelector<HTMLElement>('[data-stage]')!;
  const frame = stage.querySelector<HTMLElement>('[data-surface]')!;
  const ratio = () => row.offsetWidth / stage.offsetWidth;
  const header = () => row.offsetHeight / ratio();
  const trim = () => Math.max(0, (stage.offsetHeight - header()) / 2);
  const dx = () => grid.getBoundingClientRect().right - stage.offsetWidth / 2 -
    list.getBoundingClientRect().left - row.offsetWidth / 2;
  const dy = () => grid.getBoundingClientRect().top + stage.offsetHeight / 2 -
    list.getBoundingClientRect().bottom + 1 + row.offsetHeight / 2;
  const dock = () => desktop ? parseFloat(getComputedStyle(stage).top) :
    Math.max(82, (innerHeight - stage.offsetHeight) / 2);
  const scene = gsap.timeline({
    defaults: { ease: 'sine.inOut' },
    scrollTrigger: {
      trigger: list, start: () => 'bottom ' + (innerHeight * .59 + row.offsetHeight / 2),
      endTrigger: grid, end: () => 'top ' + dock(), scrub: true, invalidateOnRefresh: true,
    },
  });

  // Both elements share one centre while the rules round into a frame.
  scene.fromTo(row, { y: 0 }, { y: dy, ease: 'none', duration: 1 }, 0)
    .fromTo(stage, { y: () => -dy() }, { y: 0, ease: 'none', duration: 1 }, 0)
    .fromTo(row, { x: 0 }, { x: dx, duration: .43 }, 0)
    .fromTo(stage, { x: () => -dx() }, { x: 0, duration: .43 }, 0)
    .fromTo(row, { scale: 1 }, { scale: () => .91 / ratio(), duration: .31 }, 0)
    .fromTo(stage, { scale: ratio }, { scale: 1, duration: .31 }, 0)
    .to(list, { borderColor: 'transparent', duration: .08 }, 0)
    .fromTo(row, { '--rule-opacity': 1 }, { '--rule-opacity': 0, borderColor: 'transparent', duration: .18 }, 0)
    .fromTo(frame, { borderRadius: 0, opacity: 0 }, { borderRadius: 20, opacity: 1, duration: .18 }, 0);

  // Uncover the chart directly below the text. Then move the question and
  // the chart up together inside the open frame, like a single sheet.
  scene.fromTo(frame, { '--trim': () => trim() + 'px' }, { '--trim': '0px', duration: .66 }, .25)
    .fromTo(row, { yPercent: 0 }, { yPercent: () => -100 * trim() / row.offsetHeight, duration: .66 }, .25)
    .fromTo(frame, { '--head': () => header() + 'px' }, { '--head': '0px', duration: .37 }, .53)
    .fromTo(row, { '--slide': '0px' }, { '--slide': () => -header() + 'px', duration: .37 }, .53)
    .to(row, { opacity: 0, duration: .12 }, .53);
}

// Keep the right column in place as statistics roll into the equipment view.
function fleetStage(root: HTMLElement) {
  const section = root.querySelector<HTMLElement>('#statistik')!;
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const surface = stage.querySelector<HTMLElement>('[data-surface]')!;
  const drawings = stage.querySelector<HTMLElement>('[data-drawings]')!;
  const vehicles = drawings.querySelectorAll<HTMLElement>('[data-vehicle]');
  const choices = section.querySelectorAll('[data-industries] a');
  const replace = enter(section.querySelector('#branscher')!, 'top 78%', 'top 31%');
  replace.to(stage.querySelector('figure'), { yPercent: -100, duration: 1, ease: 'sine.inOut' }, 0)
    .fromTo(drawings, { opacity: 1, yPercent: 100 }, { yPercent: 0, duration: 1, ease: 'sine.inOut' }, 0)
    .from(vehicles[0], { xPercent: -38, duration: .8 }, .2)
    .from(vehicles[0].querySelector('.truck-lift')!, { y: 12, duration: .48 }, .52);

  choices.forEach((choice, i) => {
    if (!i) return;
    const change = enter(choice, 'top 65%', 'top 52%');
    const before = vehicles[i - 1], after = vehicles[i];
    // The scan travels along the floor, replacing the drawing in one pass.
    change.to(before, { clipPath: 'inset(-10% -10% -10% 110%)', duration: 1 }, 0)
      .fromTo(after, { clipPath: 'inset(-10% 110% -10% -10%)' },
        { clipPath: 'inset(-10% -10% -10% -10%)', duration: 1 }, 0)
      .fromTo(drawings, { '--sweep': 0 }, { '--sweep': 1, duration: 1 }, 0);
    if (i === 1) {
      change.from(after.querySelector('[data-boom]')!, { rotation: 13, transformOrigin: '7% 55%', duration: .78 }, .22);
    } else {
      change.from(after.querySelector('[data-scissors]')!, { scaleY: .38, transformOrigin: 'bottom', duration: .78 }, .22)
        .from(after.querySelector('[data-cage]')!, { y: 15, duration: .78 }, .22);
    }
  });

  // At the end of the sticky area the screen changes over to the order list.
  // Align the centre of the two rectangles until the second pin takes over.
  const relay = root.querySelector<HTMLElement>('[data-relay]')!;
  const devices = relay.querySelector<HTMLElement>('[data-shared]')!;
  const office = devices.querySelector<HTMLElement>('figure:last-of-type')!;
  const dx = () => devices.getBoundingClientRect().left + office.offsetLeft + office.offsetWidth / 2 -
    section.getBoundingClientRect().right + stage.offsetWidth / 2;
  const dy = () => relay.getBoundingClientRect().top + office.offsetHeight / 2 -
    section.getBoundingClientRect().bottom + stage.offsetHeight / 2;
  const shift = gsap.timeline({
    scrollTrigger: {
      trigger: section, start: () => 'bottom ' + (parseFloat(getComputedStyle(stage).top) + stage.offsetHeight),
      endTrigger: relay, end: () => 'top ' + (innerHeight * .54 - devices.offsetHeight / 2),
      scrub: true, invalidateOnRefresh: true,
    },
  });
  shift.fromTo(surface, { y: 0 }, { y: dy, ease: 'none', duration: 1 }, 0)
    .fromTo(office, { y: () => -dy() }, { y: 0, ease: 'none', duration: 1 }, 0)
    .to(surface, { x: dx, duration: .65, ease: 'sine.inOut' }, .3)
    .from(office, { x: () => -dx(), duration: .65, ease: 'sine.inOut' }, .3)
    .to(surface, { scale: .87, duration: .44 }, .15)
    .to(surface, { opacity: 0, duration: .19, ease: 'sine.inOut' }, .46)
    .fromTo(office, { opacity: 0, scale: () => .87 * stage.offsetWidth / office.offsetWidth },
      { opacity: 1, duration: .15 }, .42)
    .to(office, { scale: 1, duration: .4, ease: 'sine.inOut' }, .60);
}

function statistics(root: HTMLElement, layout: 'phone' | 'tablet' | 'desktop') {
  const section = root.querySelector<HTMLElement>('#statistik')!;
  const metrics = section.querySelector<HTMLElement>('[data-metrics]')!;
  const plot = section.querySelector<HTMLElement>('[data-plot]')!;
  const figure = plot.parentElement!;
  const rows = [...metrics.children];
  // On phones the chart follows the explanations in normal document flow.
  // Start the outline's travel when the chart itself enters the viewport.
  const sequence = layout === 'phone' ? enter(figure, 'top 85%', 'top 28%')
    : layout === 'tablet' ? enter(section, 'top 49%', 'top 8%')
    : enter(metrics, 'top 64%', 'bottom 58%');

  // The original screenshot has four equal cells. Keep the numbers still
  // and move one outline across them as the matching explanation passes.
  gsap.set(plot, { '--metric-width': '23.1%' });
  rows.forEach((row, i) => {
    if (i > 0) sequence.to(plot, {
      '--metric-x': i * 104.5 + '%', duration: .58, ease: 'power2.inOut',
    }, i - .29);
    sequence.fromTo(row, { '--focus': 0 }, { '--focus': 1, duration: .36 }, i);
    if (i < rows.length - 1) sequence.to(row, { '--focus': 0, duration: .36 }, i + .77);
  });
  if (layout !== 'phone') questionToChart(root, layout === 'desktop');
  if (layout === 'desktop') fleetStage(root);
  sequence.from(figure.querySelector('em')!, { color: '#33455f', duration: .6 }, 1.94);
}

function registration(root: HTMLElement) {
  const photo = root.querySelector<HTMLElement>('[data-registration]')!;
  const caption = photo.querySelector('figcaption')!;
  const brackets = photo.firstElementChild!;
  enter(photo, 'top bottom', 'bottom top')
    .fromTo(photo.querySelector('img')!, { scale: 1.14, yPercent: -4 }, { scale: 1.08, yPercent: 3 });

  const read = enter(photo, 'top 63%', 'bottom 74%');
  read.fromTo(brackets, { opacity: 0, scale: 1.14 }, { opacity: 1, scale: 1, duration: .2 }, 0)
    .fromTo(brackets, { '--scan': 0 }, { '--scan': 1, duration: .38 }, .12)
    .to(brackets, { opacity: 0, duration: .24 }, .49)
    .from(caption, { y: 38, duration: .42, ease: 'power1.out' }, .17)
    .from(caption, { clipPath: 'inset(100% 0 0 0 round 14px)', duration: .15 }, .25);
  photo.querySelectorAll('dl > div').forEach((field, i) => {
    const at = .4 + i * .12;
    read.from(field, { y: 8, duration: .2 }, at)
      .fromTo(field, { '--readout': 0 }, { '--readout': 1, duration: .13 }, at)
      .to(field, { '--readout': 0, duration: .17 }, at + .13);
  });
}

// Draw from the three role descriptions into a single line. On narrow
// layouts, stop at the chapter mark before the vertical integration flow.
function teamToFlow(root: HTMLElement, hub: HTMLElement, desktop: boolean) {
  const roles = root.querySelector<HTMLElement>('[data-roles]')!;
  const ports = Array.from(roles.querySelectorAll('i'));
  const svg = root.querySelector<SVGSVGElement>('[data-role-links]')!;
  const routes = Array.from(svg.querySelectorAll('g'));
  const chapter = root.querySelector<HTMLElement>('[data-integration-label]')!;
  const target = desktop ? hub : chapter;
  function measure() {
    const origin = svg.getBoundingClientRect();
    const box = roles.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const x = box.left - origin.left + box.width * (desktop ? .74 : .93);
    const y = -12;
    const destX = end.left - origin.left + (desktop ? end.width / 2 : 15);
    const destY = end.top - origin.top + (desktop ? 6 : end.height / 2);
    const draw = (index: number, d: string) => {
      for (const path of routes[index].children) path.setAttribute('d', d);
    };
    ports.forEach((port, i) => {
      const pin = port.getBoundingClientRect();
      const left = pin.left - origin.left + pin.width / 2;
      const top = pin.top - origin.top + pin.height / 2;
      const turn = x + (1 - i) * Math.min(42, box.width * .045);
      const bend = top * .38;
      draw(i, `M${left} ${top} C${turn} ${top} ${turn} ${top} ${turn} ${bend}
        C${turn} ${bend * .5} ${x} ${bend * .5} ${x} ${y}`);
    });
    const corner = desktop ? destY - 76 : destY * .48;
    draw(3, `M${x} ${y} C${x} ${corner} ${x} ${corner} ${(x + destX) / 2} ${corner}
      S${destX} ${corner} ${destX} ${destY}`);
  }
  measure();
  const join = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: roles, start: 'top 81%', endTrigger: target, end: desktop ? 'top 49%' : 'top 36%',
      scrub: true, onRefresh: measure,
    },
  });
  const merge = .41;
  routes.forEach((group, i) => {
    const [line, tip] = group.children;
    const shared = i === ports.length;
    const start = shared ? merge : .02 + i * .05;
    const duration = (shared ? .67 : merge) - start;
    // Normalised SVG path lengths keep the light at the end of each stroke.
    join.fromTo(line, { attr: { 'stroke-dashoffset': 1 } },
      { attr: { 'stroke-dashoffset': 0 }, duration }, start)
      .fromTo(tip, { attr: { 'stroke-dashoffset': 0 } },
        { attr: { 'stroke-dashoffset': -1 }, duration }, start)
      .fromTo(tip, { opacity: 0 }, { opacity: 1, duration: .025 }, start)
      .to(tip, { opacity: 0, duration: .04 }, start + duration - .02);
  });
  // Keep the entire connection visible while the role names are still in
  // view. The two integration arrows remain independent of these lines.
  join.fromTo(svg, { opacity: 0 }, { opacity: 1, duration: .04 }, 0)
    .to(svg, { opacity: 0, duration: .16, ease: 'sine.inOut' }, .84);
}

function connections(root: HTMLElement, desktop: boolean) {
  const flow = root.querySelector<HTMLElement>('[data-flow]')!;
  const hub = flow.querySelector<HTMLElement>('[data-hub]')!;
  teamToFlow(root, hub, desktop);
  // Two separate journeys. Import finishes at FleetOS, the reviewed order
  // starts here later and travels in one direction to Fortnox.
  flow.querySelectorAll(':scope > div').forEach((arrow, i) => {
    const later = desktop && i === 1;
    const path = desktop ? enter(arrow, later ? 'top 41%' : 'top 63%', later ? 'top 28%' : 'top 45%') : enter(arrow);
    path.fromTo(arrow, { '--sent': 0 }, { '--sent': 1, duration: 1 }, 0)
      .fromTo(arrow, { '--travelling': 0 }, { '--travelling': 1, duration: .16 }, 0)
      .to(arrow, { '--travelling': 0, duration: .16 }, .84)
      .from(arrow.querySelector('svg')!, { opacity: 0, duration: .12 }, .87)
      .from(arrow.querySelector('strong')!, { y: 6, duration: .43 }, 0);
    if (!i) path.fromTo(hub, { '--arrived': 0 }, { '--arrived': 1, duration: .45 }, .68);
  });
}

// Match AnimateIn without adding wrappers to the sticky grids. Observe once,
// outside GSAP's breakpoint context, so resizing never replays the copy.
function revealCopy(root: HTMLElement) {
  const groups = new Map<Element, Element[]>();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      for (const item of groups.get(target)!) item.setAttribute('data-copy', 'shown');
    }
  }, { threshold: .08, rootMargin: '0px 0px -20px 0px' });

  function reveal(items: Element[], trigger = items[0]) {
    // Leave already visible content alone during hydration or history restoration.
    if (trigger.getBoundingClientRect().top < innerHeight) return;
    groups.set(trigger, items);
    observer.observe(trigger);
  }

  for (const heading of root.querySelectorAll('h2')) {
    const label = heading.previousElementSibling;
    const lead = heading.nextElementSibling;
    const items: Element[] = [heading];
    if (label?.matches('p')) items.unshift(label);
    if (lead?.matches('p')) items.push(lead);
    // The team label can disappear on resize, but its heading stays in view.
    reveal(items, heading.closest('#team') ? heading : items[0]);
  }
  for (const text of root.querySelectorAll<HTMLElement>([
    '[data-step] > h3', '[data-step] > p', '[data-step] > aside',
    '[data-metrics] > div', '#team div:has(> h2) + p',
    '[data-roles] h3', '[data-roles] li > span', '[data-flow] p', '[data-flow] + div + p',
    '#wts h3', '#wts p', '#how-it-works li > div',
    '[aria-labelledby="truckutbildning-rubrik"] p:not(h2 + p)',
    '[aria-labelledby="events-heading"] li h3', '[aria-labelledby="faq-heading"] h3',
    '[data-compare] > div:not(:first-child) > :is(dt, dd)', '[data-industries] :is(h3, p)',
  ].join(', '))) reveal([text]);

  for (const items of groups.values()) {
    for (const item of items) item.setAttribute('data-copy', 'waiting');
  }
  return () => {
    observer.disconnect();
    for (const items of groups.values()) {
      for (const item of items) item.removeAttribute('data-copy');
    }
  };
}

export function mountMotion(root: HTMLElement) {
  const media = gsap.matchMedia();
  const one = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));

  media.add({ desktop: wide, tabletUp: '(min-width: 640px)', any: 'all' }, context => {
    const desktop = Boolean(context.conditions?.desktop);
    if (desktop) {
      openLaptop(root);
      foldOrder(root);
    } else {
      const links = one('[data-steps]').nextElementSibling!;
      enter(links, 'top 93%', 'top 43%')
        .fromTo(links, { '--sheet': 0 }, { '--sheet': 1 });
      enter(one('[data-drawings]'), 'top bottom', 'top 65%')
        .from(all('[data-vehicle]'), { x: -40, scale: .76, stagger: .2 });
      if (context.conditions?.tabletUp) {
        enter(one('[data-device-slot]'), 'top 65%', 'bottom 28%')
          .to(one('[data-product]'), { y: -15, scale: 1.035 });
      }
    }

    const rows = all('[data-step]');
    const progress = one('[data-progress]');
    gsap.fromTo(progress, { '--travel': .05 }, {
      '--travel': 1, ease: 'none',
      scrollTrigger: { trigger: rows[0], start: 'top 70%', endTrigger: rows[3], end: 'top 52%', scrub: true },
    });
    rows.forEach((row, i) => {
      enter(row, 'top 84%', 'top 40%').fromTo(row, { '--travel': 0 }, { '--travel': 1 });
      if (!desktop) {
        const panel = row.nextElementSibling!;
        enter(panel).from(panel, { y: 20, scale: .98 });
      } else if (i > 0) {
        const details = row.nextElementSibling!.querySelectorAll('[data-log] li, [data-machine], [data-lines] > div');
        enter(row, 'top 55%', 'top 31%').from(details, { y: 9, stagger: .13 });
      }
    });

    const paper = one('[data-paper]');
    enter(paper, 'top bottom', 'top 56%').fromTo(paper, { '--lip': desktop ? '56px' : '24px' }, { '--lip': '0px' });
    const firstRow = one('[data-compare]').firstElementChild;
    for (const row of all('[data-compare] > div, [data-industries] a')) {
      if (desktop && row === firstRow) continue;
      const cue = enter(row, 'top 96%', 'top 62%');
      cue.fromTo(row, { '--stroke': 0 }, { '--stroke': 1, duration: 1 }, 0);
      const icon = row.querySelector('svg');
      if (icon) cue.from(icon, { scale: .72, opacity: .25, x: -9, duration: .55 }, .24);
    }
    statistics(root, desktop ? 'desktop' : context.conditions?.tabletUp ? 'tablet' : 'phone');
    const team = one('#team');
    enter(team, 'top bottom', 'top 62%').fromTo(team,
      { clipPath: 'inset(0 3% 0 3% round 36px)' },
      { clipPath: 'inset(0 0% 0 0% round 0px)' });
    if (context.conditions?.tabletUp) {
      returnToOffice(root, desktop);
      for (const item of all('[data-events] li')) enter(item).from(item, { y: 14 });
    } else {
      phoneEvents(team);
    }
    connections(root, desktop);
    registration(root);

    // The forks already rise on a CSS view timeline in globals.css.
    all('.truck-lineup li').forEach((item, index) => {
      const delay = desktop ? index * 2 : 0;
      enter(item, 'top ' + (99 - delay) + '%', 'top ' + (79 - delay) + '%')
        .from(item.querySelector('svg')!, { xPercent: -22, opacity: .35, ease: 'power2.out' });
    });

    const header = root.parentElement!.querySelector('header')!;
    gsap.fromTo(header, { '--read': 0 }, {
      '--read': 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true },
    });
  });
  const clearCopy = revealCopy(root);
  // Opening a FAQ answer changes the length of the header progress bar.
  const remeasure = () => ScrollTrigger.refresh();
  root.addEventListener('toggle', remeasure, true);
  return () => {
    root.removeEventListener('toggle', remeasure, true);
    clearCopy();
    media.revert();
  };
}
