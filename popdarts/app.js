'use strict';

const TARGET = 21;
const POINTS = { marker: 10, closest: 3, other: 1 };
const STORAGE_KEY = 'popdarts-game';

// One paint is a solid dart, two is a swirl. "shine" gives gold and silver a metallic look.
const COLORS = [
    { id: 'purple', name: 'Purple', paint: ['#7b35c4'] },
    { id: 'yellow', name: 'Yellow', paint: ['#ffe11a'] },
    { id: 'gold', name: 'Gold', paint: ['#b07d1e'], shine: '#f0d68a' },
    { id: 'silver', name: 'Silver', paint: ['#8d969c'], shine: '#f2f5f6' },
    { id: 'gray-white', name: 'Gray/white swirl', paint: ['#7d868c', '#ffffff'] },
    { id: 'purple-yellow', name: 'Purple/yellow swirl', paint: ['#7b35c4', '#ffe11a'] },
    { id: 'black-blue', name: 'Black/blue swirl', paint: ['#15171a', '#1f7ae0'] },
    { id: 'pink-white', name: 'Pink/white swirl', paint: ['#f0569f', '#ffffff'] },
    { id: 'pink-teal', name: 'Pink/teal swirl', paint: ['#f0569f', '#16b3ac'] },
    { id: 'green-blue', name: 'Green/blue swirl', paint: ['#35b34a', '#1f6fe0'] },
];
const colorOf = id => COLORS.find(color => color.id === id);
const nameOf = id => colorOf(id).name;
const wrappingName = id => nameOf(id).replace('/', '/<wbr>'); // lets long names break in narrow cards

/* ---------- Scoring ---------- */

// A round is { throws: { colorId: { marker, other } }, closest: colorId or null }.
const emptyRound = players => ({
    throws: Object.fromEntries(players.map(id => [id, { marker: 0, other: 0 }])),
    closest: null,
});

const markerHit = round => Object.values(round.throws).some(t => t.marker > 0);

// A dart on the marker is the closest dart, and already scores 10 instead of 3.
const closestIn = round => (markerHit(round) ? null : round.closest);

function roundTotal(round, id) {
    const { marker, other } = round.throws[id];
    return marker * POINTS.marker + other * POINTS.other + (closestIn(round) === id ? POINTS.closest : 0);
}

// Cancellation scoring: the best total scores its lead over the next best.
function roundResult(round, players) {
    const ranked = players
        .map(id => ({ id, total: roundTotal(round, id) }))
        .sort((a, b) => b.total - a.total);
    const points = ranked[0].total - ranked[1].total;
    return { winner: points > 0 ? ranked[0].id : null, points };
}

function gameStatus({ players, rounds }) {
    const scores = Object.fromEntries(players.map(id => [id, 0]));
    let holder = null; // the last round winner, who places the Target Marker
    for (const round of rounds) {
        const { winner, points } = roundResult(round, players);
        if (winner) {
            scores[winner] += points;
            holder = winner;
        }
    }
    return { scores, holder, champion: players.find(id => scores[id] >= TARGET) || null };
}

/* ---------- State ---------- */

const newState = (players = []) => ({ playing: false, players, rounds: [], draft: null });

function isValidRound(round, players) {
    const isCount = n => Number.isInteger(n) && n >= 0;
    return players.every(id => isCount(round.throws[id].marker) && isCount(round.throws[id].other))
        && (round.closest === null || players.includes(round.closest));
}

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        const valid = saved.players.every(colorOf)
            && (!saved.playing || (saved.players.length >= 2
                && [...saved.rounds, saved.draft].every(round => isValidRound(round, saved.players))));
        if (valid) return saved;
    } catch (error) {
        // Nothing saved, unreadable, or storage is blocked: start fresh.
    }
    return newState();
}

function save() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
        // Storage is blocked or full: the game still works until the page closes.
    }
}

let state = load();

function startGame() {
    state.playing = true;
    state.rounds = [];
    state.draft = emptyRound(state.players);
}

const actions = {
    toggle(id) {
        state.players = state.players.includes(id)
            ? state.players.filter(player => player !== id)
            : [...state.players, id];
    },
    start: startGame,
    rematch: startGame,
    step(id, { kind, by }) {
        const counts = state.draft.throws[id];
        counts[kind] = Math.max(0, counts[kind] + Number(by));
    },
    closest(id) {
        state.draft.closest = state.draft.closest === id ? null : id;
    },
    score() {
        state.draft.closest = closestIn(state.draft);
        state.rounds.push(state.draft);
        state.draft = emptyRound(state.players);
    },
    // Puts the last round back into the entry controls so it can be corrected.
    undo() {
        state.draft = state.rounds.pop();
    },
    new() {
        const unfinished = state.rounds.length > 0 && !gameStatus(state).champion;
        if (unfinished && !confirm('End this game and pick new colors?')) return;
        state = newState(state.players);
    },
};

/* ---------- Drawing ---------- */

function swirlPath() {
    const arms = 3, twist = 2.4, steps = 14, radius = 19;
    const point = (r, angle) => `${(20 + r * Math.cos(angle)).toFixed(1)} ${(20 + r * Math.sin(angle)).toFixed(1)}`;
    let path = '';
    for (let arm = 0; arm < arms; arm++) {
        const start = (arm * 2 * Math.PI) / arms;
        const width = Math.PI / arms;
        const edge = offset => Array.from({ length: steps + 1 },
            (_, i) => point((radius * i) / steps, start + offset + (twist * i) / steps));
        path += `M${edge(0).join('L')}A${radius} ${radius} 0 0 1 ${edge(width).reverse().join('L')}Z`;
    }
    return path;
}
const SWIRL = swirlPath();

function dart(id) {
    const { paint, shine } = colorOf(id);
    let detail = '';
    if (paint[1]) detail = `<path d="${SWIRL}" fill="${paint[1]}"/>`;
    if (shine) detail = `<path d="M5 26 26 5a16.5 16.5 0 0 1 7 5L10 33a16.5 16.5 0 0 1-5-7Z" fill="${shine}"/>`;
    return `<svg class="dart" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="${paint[0]}"/>${detail}
        <circle class="rim" cx="20" cy="20" r="19" fill="none" stroke-width="1.5"/>
    </svg>`;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function setupView() {
    const { players } = state;
    const ready = players.length >= 2;
    return `
        <h1>Who's playing?</h1>
        <p class="muted">Pick a dart color for each player or team.</p>
        <div class="colors">${COLORS.map(({ id }) => `
            <button type="button" class="color" data-action="toggle" data-id="${id}" aria-pressed="${players.includes(id)}">
                ${dart(id)}<span>${wrappingName(id)}</span>
            </button>`).join('')}
        </div>
        <div class="bar">
            <p class="result" role="status">${ready ? plural(players.length, 'player') : 'Pick at least 2 colors'}</p>
            <button type="button" class="primary" data-action="start" ${ready ? '' : 'disabled'}>Start game</button>
        </div>`;
}

function stepper(id, kind, label) {
    const count = state.draft.throws[id][kind];
    const button = (by, symbol, verb) => `<button type="button" data-action="step" data-id="${id}" data-kind="${kind}" data-by="${by}"
        aria-label="${verb}: ${nameOf(id)}, ${label.toLowerCase()}" ${by < 0 && count === 0 ? 'disabled' : ''}>${symbol}</button>`;
    return `
        <div class="entry">
            <div class="label"><span>${label}</span><span class="muted">${POINTS[kind]} pt${POINTS[kind] === 1 ? '' : 's'}</span></div>
            <div class="stepper">${button(-1, '&minus;', 'Remove')}<output>${count}</output>${button(1, '+', 'Add')}</div>
        </div>`;
}

function playerCard(id, score, entering) {
    const { draft } = state;
    const isClosest = closestIn(draft) === id;
    return `
        <section class="player" aria-label="${nameOf(id)}">
            <div class="who">${dart(id)}<strong>${wrappingName(id)}</strong></div>
            <p class="score">${score}</p>
            <div class="track"><div style="width:${Math.min(100, (score / TARGET) * 100)}%"></div></div>
            ${entering ? `
                ${stepper(id, 'marker', 'On marker')}
                <div class="entry">
                    <div class="label"><span>Closest dart</span><span class="muted">${POINTS.closest} pts</span></div>
                    <button type="button" class="closest" data-action="closest" data-id="${id}" aria-pressed="${isClosest}"
                        aria-label="${nameOf(id)} has the closest dart" ${markerHit(draft) ? 'disabled' : ''}>${isClosest ? 'Closest' : 'Set closest'}</button>
                </div>
                ${stepper(id, 'other', 'Other stuck')}
                <p class="subtotal">This round: <strong>${roundTotal(draft, id)}</strong></p>` : ''}
        </section>`;
}

function roundPreview() {
    const { draft, players } = state;
    const { winner, points } = roundResult(draft, players);
    const anyOther = players.some(id => draft.throws[id].other > 0);
    const headline = winner ? `${nameOf(winner)} +${points}` : 'No points this round';
    let note = '';
    if (markerHit(draft)) note = 'Marker hit, so no closest-dart points';
    else if (anyOther && !draft.closest) note = 'Closest dart not set yet';
    return `${headline}${note ? `<small>${note}</small>` : ''}`;
}

function historyView() {
    const { rounds, players } = state;
    if (!rounds.length) return '';
    const items = rounds.map((round, index) => {
        const { winner, points } = roundResult(round, players);
        const totals = players.map(id => `${nameOf(id)} ${roundTotal(round, id)}`).join(', ');
        return `<li><strong>Round ${index + 1}: ${winner ? `${nameOf(winner)} +${points}` : 'no points'}</strong><p class="muted">${totals}</p></li>`;
    });
    return `
        <section class="history">
            <div class="history-head"><h2>Rounds</h2><button type="button" class="link" data-action="undo">Undo last round</button></div>
            <ol>${items.reverse().join('')}</ol>
        </section>`;
}

function gameView() {
    const { players, rounds } = state;
    const { scores, holder, champion } = gameStatus(state);
    const cards = `<div class="players">${players.map(id => playerCard(id, scores[id], !champion)).join('')}</div>`;

    if (champion) {
        return `
            <div class="winner" role="status">${dart(champion)}<div><h1>${nameOf(champion)} wins!</h1>
                <p class="muted">${scores[champion]} points in ${plural(rounds.length, 'round')}</p></div></div>
            ${cards}
            <div class="finish">
                <button type="button" class="primary" data-action="rematch">Rematch</button>
                <button type="button" data-action="new">Change colors</button>
            </div>
            ${historyView()}`;
    }
    return `
        <h1>Round ${rounds.length + 1}</h1>
        <p class="muted">${holder ? `${nameOf(holder)} places the Target Marker.` : `First to ${TARGET} wins. Stand back at least 10 ft.`}</p>
        ${cards}
        <div class="bar">
            <p class="result" role="status">${roundPreview()}</p>
            <button type="button" class="primary" data-action="score">Score round</button>
        </div>
        ${historyView()}`;
}

function render() {
    document.getElementById('main').innerHTML = state.playing ? gameView() : setupView();
    document.getElementById('new-game').hidden = !state.playing;
}

document.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { action, id, ...options } = button.dataset;
    actions[action](id, options);
    save();
    render();

    // Rendering replaces the buttons, so put keyboard focus back on the same one.
    const same = [...document.querySelectorAll('button[data-action]')].find(other =>
        ['action', 'id', 'kind', 'by'].every(key => other.dataset[key] === button.dataset[key]));
    if (same) same.focus({ preventScroll: true });
    if (['start', 'rematch', 'score', 'undo', 'new'].includes(action)) window.scrollTo(0, 0);
});

render();
