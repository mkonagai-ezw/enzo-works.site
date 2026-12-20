import { createGuide } from './guide.js?v=flight-3';
import { createTour } from './tour.js?v=flight-3';

const gallery = document.querySelector('.showroom');
const screens = gallery.querySelector('.screens');
const openWork = gallery.querySelector('.open-work');
const description = gallery.querySelector('.work-title');
const cards = [...document.querySelectorAll('.sandbox-card')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const guide = document.querySelector('.guide');
const seat = guide.parentElement;
let current = Math.max(0, cards.findIndex(card => card.id === 'toaru-ie-game'));
let renderer;

function selectWork(index) {
    current = (index + cards.length) % cards.length;
    const selected = cards[current];
    const link = selected.querySelector('a');
    const title = selected.querySelector('h3').textContent;
    openWork.href = link.href;
    openWork.target = link.target;
    openWork.rel = link.rel;
    openWork.textContent = link.hostname.endsWith('youtube.com') ? 'YouTubeで開く ↗' : '作品を開く ↗';
    description.textContent = title;
    const keep = new Set();
    for (const [side, offset] of [['left',-1],['center',0],['right',1]]) {
        const card = cards[(current + offset + cards.length) % cards.length];
        let panel = screens.querySelector('[data-work="' + card.id + '"]');
        if (!panel) {
            panel = document.createElement('a');
            panel.dataset.work = card.id;
            panel.className = 'screen';
            const image = card.querySelector('img').cloneNode();
            image.alt = '';
            image.draggable = false;
            panel.append(image);
            const source = card.querySelector('a');
            panel.href = source.href;
            panel.target = source.target;
            panel.rel = source.rel;
            panel.addEventListener('click', event => {
                if (panel.dataset.side === 'center') return;
                event.preventDefault();
                selectWork(cards.indexOf(card));
            });
            screens.append(panel);
        }
        panel.dataset.side = side;
        panel.tabIndex = offset ? -1 : 0;
        panel.setAttribute('aria-label',card.querySelector('h3').textContent);
        keep.add(panel);
    }
    for (const panel of [...screens.children]) if (!keep.has(panel)) panel.remove();
    renderer?.react(selected.id);
}

gallery.hidden = false;
selectWork(current);
gallery.querySelector('.previous-work').onclick = () => selectWork(current-1);
gallery.querySelector('.next-work').onclick = () => selectWork(current+1);
gallery.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selectWork(current + (event.key === 'ArrowRight' ? 1 : -1));
    if (screens.contains(event.target)) screens.querySelector('[data-side="center"]').focus({preventScroll:true});
});
let touch;
screens.addEventListener('touchstart', event => { touch=event.touches[0]; },{passive:true});
screens.addEventListener('touchend', event => {
    if (!touch) return;
    const end=event.changedTouches[0], dx=end.clientX-touch.clientX;
    if (Math.abs(dx)>42 && Math.abs(dx)>Math.abs(end.clientY-touch.clientY)) {
        event.preventDefault();
        selectWork(current + (dx<0 ? 1 : -1));
    }
    touch=null;
},{passive:false});

// The guide has one viewport for the entire trip. Keep the seat as a static fallback.
let tour, loading=false;
async function syncTour() {
    if (motion.matches || navigator.connection?.saveData || (!renderer && loading)) {
        tour?.stop();
        document.documentElement.classList.remove('touring');
        renderer?.setScene('');
        if (guide.parentElement!==seat) seat.append(guide);
        return;
    }
    if (!renderer) {
        loading=true;
        // Establish the scroll distances before the browser resolves deep links.
        document.documentElement.classList.add('touring');
        try {
            renderer=await createGuide(guide);
            tour=createTour(guide,renderer,()=>cards[current].id);
        } catch (error) {
            document.documentElement.classList.remove('touring');
            console.warn('Using the lightweight ENZO portrait.',error);
            return;
        }
        if (motion.matches) return;
    }
    document.body.append(guide);
    tour.start();
}
motion.addEventListener('change',syncTour);
guide.querySelector('canvas').addEventListener('webglcontextlost',()=>{
    renderer=null;
    syncTour();
});
syncTour();
guide.addEventListener('click',()=>{
    if (renderer && guide.classList.contains('live')) renderer.wave();
    else location.hash='enzo-works-chan-film';
});
