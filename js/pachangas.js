// ============================================================
// pachangas.js — Datos, render y registro de Pachangas
// Sustituye los datos de ejemplo por la carga desde base de datos.
// ============================================================
(function () {
    const TEAM_A = 'TEAM 2000';
    const TEAM_B = 'TEAM 2002';
    let rankFilter = 'all';

    // Carga de datos directamente desde Google Sheets (sin datos de ejemplo ni caché local)
    async function loadPachangasData() {
        const data = {
            matches: [],
            players: [],
            desapariciones: []
        };

        function ensureTeamStats(pl) {
            if (!pl.teamStats) pl.teamStats = {};
            if (pl.team && !pl.teamStats[pl.team]) {
                pl.teamStats[pl.team] = { appearances: pl.appearances || 0, goals: pl.goals || 0 };
            }
            if (!pl.teamStats[TEAM_A]) pl.teamStats[TEAM_A] = { appearances: 0, goals: 0 };
            if (!pl.teamStats[TEAM_B]) pl.teamStats[TEAM_B] = { appearances: 0, goals: 0 };
        }

        let saved = [];
        if (window.PicaroAuth && PicaroAuth.API_URL) {
            const res = await fetch(PicaroAuth.API_URL + '?action=pachangas_list');
            const json = await res.json();
            if (json && json.ok && Array.isArray(json.pachangas)) {
                saved = json.pachangas;
            }
        }
        saved.forEach(sp => {
            data.matches.push({
                id: sp.id, date: sp.date, teamA: sp.teamA, teamB: sp.teamB,
                goalsA: sp.goalsA, goalsB: sp.goalsB
            });
            const teamAPlayers = sp.playersA || [];
            const teamBPlayers = sp.playersB || [];
            const getPlayer = (name) => {
                let pl = data.players.find(p => p.name.toLowerCase() === String(name).toLowerCase());
                if (!pl) {
                    pl = { name, team: null, appearances: 0, goals: 0, teamStats: {} };
                    data.players.push(pl);
                    ensureTeamStats(pl);
                }
                return pl;
            };
            const addAppearance = (name, team) => {
                const pl = getPlayer(name);
                ensureTeamStats(pl);
                pl.appearances += 1;
                pl.teamStats[team].appearances += 1;
            };
            teamAPlayers.forEach(n => addAppearance(n, TEAM_A));
            teamBPlayers.forEach(n => addAppearance(n, TEAM_B));
            (sp.scorers || []).forEach(sc => {
                const pl = getPlayer(sc.name);
                ensureTeamStats(pl);
                const team = normalizeTeam(sc.team) === normalizeTeam(TEAM_B) ? TEAM_B : TEAM_A;
                pl.goals += sc.goals || 0;
                pl.teamStats[team].goals += sc.goals || 0;
            });
        });
        return data;
    }

    // ---------- Helpers ----------
    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function formatDate(iso) {
        if (!iso) return '';
        const d = new Date(iso + 'T00:00:00');
        if (isNaN(d)) return iso;
        return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function normalizeTeam(name) {
        return String(name || '').trim().toUpperCase();
    }

    function todayISO() {
        const d = new Date();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${m}-${day}`;
    }

    // ---------- Cálculos ----------
    function rivalryStats(matches, a, b) {
        a = normalizeTeam(a);
        b = normalizeTeam(b);
        let winsA = 0, winsB = 0, draws = 0, goalsA = 0, goalsB = 0;
        let last = null;
        (matches || []).forEach(m => {
            const ta = normalizeTeam(m.teamA);
            const tb = normalizeTeam(m.teamB);
            // Solo enfrentamientos directos entre TEAM 2000 y TEAM 2002
            if (!((ta === a && tb === b) || (ta === b && tb === a))) return;
            const aIsHome = ta === a;
            const ga = aIsHome ? m.goalsA : m.goalsB;
            const gb = aIsHome ? m.goalsB : m.goalsA;
            goalsA += ga;
            goalsB += gb;
            if (ga > gb) winsA++;
            else if (gb > ga) winsB++;
            else draws++;
            if (!last || new Date(m.date) > new Date(last.date)) {
                last = { date: m.date, teamA: a, teamB: b, goalsA: ga, goalsB: gb };
            }
        });
        return { winsA, winsB, draws, goalsA, goalsB, total: winsA + winsB + draws, last };
    }

    function renderRivalry(container, matches) {
        const data = rivalryStats(matches, TEAM_A, TEAM_B);
        const total = data.total || 1;
        const pctA = Math.round((data.winsA / total) * 100);
        const pctB = 100 - pctA;

        const lastHtml = data.last ? `
            <div class="rivalry-last">
                <span>Último enfrentamiento · ${esc(formatDate(data.last.date))}</span>
                <span class="rivalry-last-score">${esc(TEAM_A)} ${data.last.goalsA} - ${data.last.goalsB} ${esc(TEAM_B)}</span>
            </div>
        ` : '';

        container.innerHTML = `
            <div class="rivalry-card">
                <div class="team-box team-a">
                    <div class="team-badge">00</div>
                    <div class="team-name">${esc(TEAM_A)}</div>
                    <div class="team-wins">${data.winsA}</div>
                    <div class="team-wins-label">Victorias</div>
                </div>
                <div class="rivalry-vs"><strong>VS</strong>${data.total ? data.total + ' partidos' : ''}</div>
                <div class="team-box team-b">
                    <div class="team-badge">02</div>
                    <div class="team-name">${esc(TEAM_B)}</div>
                    <div class="team-wins">${data.winsB}</div>
                    <div class="team-wins-label">Victorias</div>
                </div>
            </div>
            <div class="rivalry-bar" role="img" aria-label="${pctA}% victorias ${esc(TEAM_A)}, ${pctB}% ${esc(TEAM_B)}">
                <div class="rivalry-bar-a" style="width:${pctA}%"></div>
                <div class="rivalry-bar-b" style="width:${pctB}%"></div>
            </div>
            <div class="rivalry-summary">
                <span><strong>${esc(TEAM_A)}</strong>: ${data.goalsA} goles a favor</span>
                <span>Empates: ${data.draws}</span>
                <span><strong>${esc(TEAM_B)}</strong>: ${data.goalsB} goles a favor</span>
            </div>
            ${lastHtml}
        `;
    }

    function teamDotClass(team) {
        return normalizeTeam(team) === TEAM_B ? 'team-2002' : 'team-2000';
    }

    function statsFor(p, team, valueKey) {
        if (!team || team === 'all') return p[valueKey] || 0;
        const ts = p.teamStats && p.teamStats[team];
        if (ts) return ts[valueKey] || 0;
        // Compatibilidad: jugador sin desglose por equipo
        return normalizeTeam(p.team) === normalizeTeam(team) ? (p[valueKey] || 0) : 0;
    }

    function renderRankings(container, players) {
        const filter = rankFilter;
        let list = Array.isArray(players) ? players.slice() : [];
        if (filter !== 'all') {
            // Un jugador aparece en el equipo si tiene participación o goles en él
            list = list.filter(p => statsFor(p, filter, 'appearances') > 0 || statsFor(p, filter, 'goals') > 0);
        }
        const byParticipation = list.slice().sort((a, b) => statsFor(b, filter, 'appearances') - statsFor(a, filter, 'appearances'));
        const byGoals = list.slice().sort((a, b) => statsFor(b, filter, 'goals') - statsFor(a, filter, 'goals'));

        const maxPart = Math.max(1, ...byParticipation.map(p => statsFor(p, filter, 'appearances')));
        const maxGoals = Math.max(1, ...byGoals.map(p => statsFor(p, filter, 'goals')));

        function rows(items, valueKey, max) {
            if (!items.length) return `<li class="rank-empty">Todavía no hay datos.</li>`;
            return items.map((p, i) => {
                const val = statsFor(p, filter, valueKey);
                const dotTeam = filter !== 'all' ? filter : p.team;
                return `
                <li class="rank-item ${i < 3 ? 'top' : ''}">
                    <span class="rank-pos">${i + 1}</span>
                    <span class="rank-team-dot ${dotTeam ? teamDotClass(dotTeam) : 'team-neutral'}" title="${esc(dotTeam || 'Comodín')}"></span>
                    <span class="rank-name">${esc(p.name)}</span>
                    <span class="rank-meter"><span style="width:${Math.round((val / max) * 100)}%"></span></span>
                    <span class="rank-value">${val}</span>
                </li>
            `;
            }).join('');
        }

        container.innerHTML = `
            <div class="rank-card">
                <div class="rank-card-head">
                    <span class="rank-card-icon">🏃</span>
                    <div>
                        <div class="rank-card-title">Ranking de participación</div>
                        <div class="rank-card-sub">De más a menos pachangas jugadas</div>
                    </div>
                </div>
                <ol class="rank-list">${rows(byParticipation, 'appearances', maxPart)}</ol>
            </div>
            <div class="rank-card">
                <div class="rank-card-head">
                    <span class="rank-card-icon">⚽</span>
                    <div>
                        <div class="rank-card-title">Ranking de goles</div>
                        <div class="rank-card-sub">De más a menos goles marcados</div>
                    </div>
                </div>
                <ol class="rank-list">${rows(byGoals, 'goals', maxGoals)}</ol>
            </div>
        `;
    }

    function renderDesaparecidos(container, desapariciones) {
        const list = Array.isArray(desapariciones) ? desapariciones : [];
        if (!list.length) {
            container.innerHTML = `<div class="rank-empty">Nadie se ha desaparecido todavía... o eso creemos.</div>`;
            return;
        }
        container.innerHTML = list.map(d => `
            <article class="desaparecido-card">
                <div class="desaparecido-head">
                    <span class="desaparecido-avatar">${esc((d.name || '?').charAt(0).toUpperCase())}</span>
                    <div>
                        <div class="desaparecido-name">${esc(d.name)}</div>
                        <div class="desaparecido-meta">${esc(d.team || '')} · ${d.appearances || 0} pachanga${(d.appearances || 0) === 1 ? '' : 's'} · Última vez: ${esc(d.lastSeen || 'desconocida')}</div>
                    </div>
                </div>
                <span class="desaparecido-tag">${esc(d.tag || 'Desaparecido')}</span>
                <p class="desaparecido-chiste">${esc(d.chiste || 'Se le busca desde hace tiempo. Si lo ves, avisa.')}</p>
            </article>
        `).join('');
    }

    let currentData = null;

    function updateRankFilterButtons() {
        document.querySelectorAll('[data-rank-team]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-rank-team') === rankFilter);
        });
    }

    function bindRankFilters() {
        document.querySelectorAll('[data-rank-team]').forEach(btn => {
            btn.addEventListener('click', () => {
                rankFilter = btn.getAttribute('data-rank-team');
                updateRankFilterButtons();
                const rankingsEl = document.getElementById('rankings-content');
                if (rankingsEl && currentData) renderRankings(rankingsEl, currentData.players || []);
            });
        });
    }

    // ---------- Render principal ----------
    async function renderAll() {
        const rivalryEl = document.getElementById('rivalry-content');
        const rankingsEl = document.getElementById('rankings-content');
        const desaparecidosEl = document.getElementById('desaparecidos-content');
        if (!rivalryEl) return;

        try {
            const data = await loadPachangasData();
            currentData = data;
            const matches = (data && data.matches) || [];
            const players = (data && data.players) || [];
            const desapariciones = (data && data.desapariciones) || [];

            renderRivalry(rivalryEl, matches);
            renderRankings(rankingsEl, players);
            renderDesaparecidos(desaparecidosEl, desapariciones);
            updateRankFilterButtons();
        } catch (err) {
            rivalryEl.innerHTML = `<p class="rank-empty">No se pudieron cargar los datos de Pachangas.</p>`;
            rankingsEl.innerHTML = '';
            desaparecidosEl.innerHTML = '';
        }
    }

    // ============================================================
    // PANEL: REGISTRAR NUEVA PACHANGA
    // ============================================================
    const reg = {
        overlay: null,
        step: 1,
        teamA: [],   // [{id, name}]
        teamB: [],
        events: []   // [{id, team:'A'|'B', name}]
    };

    function appUsers() {
        if (window.PicaroAuth && typeof PicaroAuth.getUsers === 'function') {
            return PicaroAuth.getUsers().map(u => ({
                id: u.id || ('u-' + u.name),
                name: u.name,
                role: u.role
            }));
        }
        return [];
    }

    async function openRegisterPanel() {
        if (window.PicaroAuth && typeof PicaroAuth.canEdit === 'function' && !PicaroAuth.canEdit('pachangas')) return;
        reg.overlay = document.getElementById('pachanga-overlay');
        if (!reg.overlay) return;
        reg.step = 1;
        reg.teamA = [];
        reg.teamB = [];
        reg.events = [];
        reg.overlay.classList.add('open');
        document.body.classList.add('modal-open');
        if (window.PicaroAuth && typeof PicaroAuth.syncUsersFromAPI === 'function') {
            await PicaroAuth.syncUsersFromAPI();
        }
        renderRegisterPanel();
    }

    function closeRegisterPanel() {
        if (reg.overlay) reg.overlay.classList.remove('open');
        document.body.classList.remove('modal-open');
    }

    function renderRegisterPanel() {
        if (!reg.overlay) return;
        if (reg.step === 1) renderStepTeams();
        else renderStepLive();
    }

    // ----- Paso 1: equipos -----
    function renderStepTeams() {
        const users = appUsers();

        const assigned = (team) => team.some(p => p.name.toLowerCase() === u.name.toLowerCase());
        const teamListHtml = (list, key) => {
            if (!list.length) return `<li class="rp-empty">Nadie asignado todavía.</li>`;
            return list.map(p => `
                <li class="rp-member">
                    <span class="rp-member-name">${esc(p.name)}</span>
                    <button type="button" class="rp-remove" data-remove="${key}" data-name="${esc(p.name)}" aria-label="Quitar">✕</button>
                </li>
            `).join('');
        };

        const usersHtml = users.length ? users.map(u => {
            const inA = reg.teamA.some(p => p.name.toLowerCase() === u.name.toLowerCase());
            const inB = reg.teamB.some(p => p.name.toLowerCase() === u.name.toLowerCase());
            const roleLabel = (window.PicaroAuth && PicaroAuth.ROLES && PicaroAuth.ROLES[u.role]) ? PicaroAuth.ROLES[u.role].label : '';
            return `
                <li class="rp-user">
                    <div class="rp-user-info">
                        <span class="rp-user-avatar" style="${window.PicaroAuth && PicaroAuth.ROLES && PicaroAuth.ROLES[u.role] ? 'background:' + PicaroAuth.ROLES[u.role].color : ''}">${esc((u.name || '?').charAt(0).toUpperCase())}</span>
                        <div>
                            <div class="rp-user-name">${esc(u.name)}</div>
                            <div class="rp-user-role">${esc(roleLabel)}</div>
                        </div>
                    </div>
                    <div class="rp-user-actions">
                        <button type="button" class="rp-team-btn rp-team-a" data-add="A" data-index="${u.id}" ${inA ? 'disabled' : ''}>${inA ? '✓ 2000' : '→ 2000'}</button>
                        <button type="button" class="rp-team-btn rp-team-b" data-add="B" data-index="${u.id}" ${inB ? 'disabled' : ''}>${inB ? '✓ 2002' : '→ 2002'}</button>
                    </div>
                </li>
            `;
        }).join('') : `<li class="rp-empty">No hay usuarios registrados en la aplicación.</li>`;

        reg.overlay.innerHTML = `
            <div class="rp-panel" role="dialog" aria-modal="true" aria-label="Registrar nueva pachanga">
                <div class="rp-head">
                    <div>
                        <span class="rp-step">Paso 1 de 2</span>
                        <h3>Registrar nueva pachanga</h3>
                    </div>
                    <button type="button" class="rp-close" id="rp-close" aria-label="Cerrar">✕</button>
                </div>
                <div class="rp-body">
                    <p class="rp-hint">Elige los jugadores de cada equipo. Se cogen de los usuarios registrados en la aplicación.</p>
                    <div class="rp-teams-pick">
                        <div class="rp-team-col">
                            <h4 class="rp-team-title team-a-title">TEAM 2000 <span>${reg.teamA.length}</span></h4>
                            <ul class="rp-members">${teamListHtml(reg.teamA, 'A')}</ul>
                        </div>
                        <div class="rp-team-col">
                            <h4 class="rp-team-title team-b-title">TEAM 2002 <span>${reg.teamB.length}</span></h4>
                            <ul class="rp-members">${teamListHtml(reg.teamB, 'B')}</ul>
                        </div>
                    </div>
                    <h4 class="rp-subtitle">Usuarios de la aplicación</h4>
                    <ul class="rp-users">${usersHtml}</ul>
                    <h4 class="rp-subtitle">Añadir invitado (ocasional)</h4>
                    <form id="rp-add-guest" class="rp-add-player">
                        <input type="text" id="rp-guest-name" placeholder="Nombre del invitado" maxlength="30" required>
                        <select id="rp-guest-team">
                            <option value="A">${esc(TEAM_A)}</option>
                            <option value="B">${esc(TEAM_B)}</option>
                        </select>
                        <button type="submit" class="rp-team-btn rp-team-a">Añadir invitado</button>
                    </form>
                </div>
                <div class="rp-foot">
                    <button type="button" class="btn-secondary" id="rp-cancel">Cancelar</button>
                    <button type="button" class="btn-primary rp-primary" id="rp-next" ${(reg.teamA.length && reg.teamB.length) ? '' : 'disabled'}>Continuar al directo →</button>
                </div>
            </div>
        `;

        bindCommonPanel();
        const panel = reg.overlay.querySelector('.rp-panel');

        panel.querySelectorAll('[data-add]').forEach(btn => {
            btn.addEventListener('click', () => {
                const team = btn.getAttribute('data-add');
                const id = btn.getAttribute('data-index');
                const list = team === 'A' ? reg.teamA : reg.teamB;
                const other = team === 'A' ? reg.teamB : reg.teamA;
                const u = appUsers().find(x => x.id === id);
                if (!u) return;
                if (other.some(p => p.name.toLowerCase() === u.name.toLowerCase())) return;
                if (!list.some(p => p.name.toLowerCase() === u.name.toLowerCase())) {
                    list.push({ id: u.id, name: u.name });
                }
                renderStepTeams();
            });
        });

        panel.querySelectorAll('[data-remove]').forEach(btn => {
            btn.addEventListener('click', () => {
                const team = btn.getAttribute('data-remove');
                const name = btn.getAttribute('data-name');
                if (team === 'A') reg.teamA = reg.teamA.filter(p => p.name !== name);
                else reg.teamB = reg.teamB.filter(p => p.name !== name);
                renderStepTeams();
            });
        });

        panel.querySelector('#rp-add-guest').addEventListener('submit', (e) => {
            e.preventDefault();
            const input = panel.querySelector('#rp-guest-name');
            const teamSel = panel.querySelector('#rp-guest-team');
            const name = input.value.trim();
            if (!name) return;
            const key = teamSel.value;
            const list = key === 'A' ? reg.teamA : reg.teamB;
            const other = key === 'A' ? reg.teamB : reg.teamA;
            if (other.some(p => p.name.toLowerCase() === name.toLowerCase())) return;
            if (!list.some(p => p.name.toLowerCase() === name.toLowerCase())) {
                list.push({ id: 'inv-' + Date.now(), name });
            }
            renderStepTeams();
        });

        panel.querySelector('#rp-next').addEventListener('click', () => {
            if (!reg.teamA.length || !reg.teamB.length) return;
            reg.step = 2;
            renderStepLive();
        });
    }

    // ----- Paso 2: marcador en directo -----
    function score(teamKey) {
        return reg.events.filter(e => e.team === teamKey).length;
    }

    function playerGoalCount(name) {
        return reg.events.filter(e => e.name === name).length;
    }

    function renderStepLive() {
        const goalsA = score('A');
        const goalsB = score('B');

        const teamPlayersHtml = (list, key) => list.map(p => {
            const count = playerGoalCount(p.name);
            return `
                <button type="button" class="rp-player" data-goal="${key}" data-name="${esc(p.name)}">
                    <span class="rp-player-name">${esc(p.name)}</span>
                    <span class="rp-player-goals">${count ? '⚽ ' + count : ''}</span>
                    <span class="rp-player-plus">+ Gol</span>
                </button>
            `;
        }).join('');

        const eventsHtml = reg.events.length ? reg.events.slice().reverse().map(ev => {
            const teamList = ev.team === 'A' ? reg.teamA : reg.teamB;
            const options = teamList.map(p =>
                `<option value="${esc(p.name)}" ${p.name === ev.name ? 'selected' : ''}>${esc(p.name)}</option>`
            ).join('');
            return `
                <li class="rp-event">
                    <span class="rank-team-dot ${ev.team === 'A' ? 'team-2000' : 'team-2002'}"></span>
                    <select class="rp-event-select" data-event="${ev.id}" aria-label="Cambiar goleador">${options}</select>
                    <span class="rp-event-team">${ev.team === 'A' ? esc(TEAM_A) : esc(TEAM_B)}</span>
                    <button type="button" class="rp-event-del" data-del-event="${ev.id}" aria-label="Borrar gol">🗑</button>
                </li>
            `;
        }).join('') : `<li class="rp-empty">Todavía no hay goles.</li>`;

        reg.overlay.innerHTML = `
            <div class="rp-panel" role="dialog" aria-modal="true" aria-label="Marcador en directo">
                <div class="rp-head">
                    <div>
                        <span class="rp-step">Paso 2 de 2 · En directo</span>
                        <h3>Marcador de la pachanga</h3>
                    </div>
                    <button type="button" class="rp-close" id="rp-close" aria-label="Cerrar">✕</button>
                </div>
                <div class="rp-body">
                    <div class="rp-scoreboard">
                        <div class="rp-score-team rp-score-a">
                            <div class="team-badge">00</div>
                            <div class="team-name">${esc(TEAM_A)}</div>
                        </div>
                        <div class="rp-score-numbers">
                            <span class="rp-score-num rp-score-num-a">${goalsA}</span>
                            <span class="rp-score-sep">-</span>
                            <span class="rp-score-num rp-score-num-b">${goalsB}</span>
                        </div>
                        <div class="rp-score-team rp-score-b">
                            <div class="team-badge">02</div>
                            <div class="team-name">${esc(TEAM_B)}</div>
                        </div>
                    </div>

                    <div class="rp-live-grid">
                        <div class="rp-live-col">
                            <h4 class="rp-team-title team-a-title">Jugadores ${esc(TEAM_A)}</h4>
                            <div class="rp-players">${teamPlayersHtml(reg.teamA, 'A')}</div>
                        </div>
                        <div class="rp-live-col">
                            <h4 class="rp-team-title team-b-title">Jugadores ${esc(TEAM_B)}</h4>
                            <div class="rp-players">${teamPlayersHtml(reg.teamB, 'B')}</div>
                        </div>
                    </div>

                    <h4 class="rp-subtitle">Goles (modifica o borra si hace falta)</h4>
                    <ul class="rp-events">${eventsHtml}</ul>

                    <h4 class="rp-subtitle">Añadir participante que ha llegado ahora</h4>
                    <form id="rp-add-player" class="rp-add-player">
                        <input type="text" id="rp-new-name" placeholder="Nombre del participante" maxlength="30" required>
                        <select id="rp-new-team">
                            <option value="A">${esc(TEAM_A)}</option>
                            <option value="B">${esc(TEAM_B)}</option>
                        </select>
                        <button type="submit" class="rp-team-btn rp-team-a">Añadir</button>
                    </form>
                </div>
                <div class="rp-foot">
                    <button type="button" class="btn-secondary" id="rp-back">← Volver a equipos</button>
                    <button type="button" class="btn-primary rp-primary" id="rp-save">Finalizar y guardar</button>
                </div>
            </div>
        `;

        bindCommonPanel();
        const panel = reg.overlay.querySelector('.rp-panel');

        panel.querySelectorAll('[data-goal]').forEach(btn => {
            btn.addEventListener('click', () => {
                const team = btn.getAttribute('data-goal');
                const name = btn.getAttribute('data-name');
                reg.events.push({ id: 'ev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), team, name });
                renderStepLive();
            });
        });

        panel.querySelectorAll('.rp-event-select').forEach(sel => {
            sel.addEventListener('change', () => {
                const id = sel.getAttribute('data-event');
                const ev = reg.events.find(e => e.id === id);
                if (ev) {
                    ev.name = sel.value;
                    renderStepLive();
                }
            });
        });

        panel.querySelectorAll('[data-del-event]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-del-event');
                reg.events = reg.events.filter(e => e.id !== id);
                renderStepLive();
            });
        });

        panel.querySelector('#rp-add-player').addEventListener('submit', (e) => {
            e.preventDefault();
            const input = document.getElementById('rp-new-name');
            const teamSel = document.getElementById('rp-new-team');
            const name = input.value.trim();
            if (!name) return;
            const key = teamSel.value;
            const list = key === 'A' ? reg.teamA : reg.teamB;
            const other = key === 'A' ? reg.teamB : reg.teamA;
            // Si ya está en el otro equipo, no se duplica
            if (other.some(p => p.name.toLowerCase() === name.toLowerCase())) return;
            if (!list.some(p => p.name.toLowerCase() === name.toLowerCase())) {
                list.push({ id: 'u-new-' + Date.now(), name });
                // Registrar también como usuario de la app si no existe
                if (window.PicaroAuth && typeof PicaroAuth.getUsers === 'function') {
                    const users = PicaroAuth.getUsers();
                    if (!users.some(u => u.name.toLowerCase() === name.toLowerCase())) {
                        users.push({ id: 'u-' + Date.now(), name, role: 'usuario_externo' });
                        PicaroAuth.saveUsers(users);
                    }
                }
            }
            renderStepLive();
        });

        panel.querySelector('#rp-back').addEventListener('click', () => {
            reg.step = 1;
            renderStepTeams();
        });

        panel.querySelector('#rp-save').addEventListener('click', saveCurrentPachanga);
    }

    async function saveCurrentPachanga() {
        const scorersMap = {};
        reg.events.forEach(ev => {
            const key = ev.team + '::' + ev.name;
            scorersMap[key] = scorersMap[key] || { name: ev.name, team: ev.team === 'A' ? TEAM_A : TEAM_B, goals: 0 };
            scorersMap[key].goals += 1;
        });
        const entry = {
            id: 'p-' + Date.now(),
            date: todayISO(),
            teamA: TEAM_A,
            teamB: TEAM_B,
            goalsA: score('A'),
            goalsB: score('B'),
            playersA: reg.teamA.map(p => p.name),
            playersB: reg.teamB.map(p => p.name),
            scorers: Object.values(scorersMap)
        };
        if (window.PicaroAuth && typeof PicaroAuth.apiRequest === 'function') {
            await PicaroAuth.apiRequest({ action: 'pachanga_add', pachanga: entry });
        }
        closeRegisterPanel();
        renderAll();
    }

    function bindCommonPanel() {
        const panel = reg.overlay.querySelector('.rp-panel');
        if (!panel) return;
        const closeBtn = panel.querySelector('#rp-close');
        if (closeBtn) closeBtn.addEventListener('click', closeRegisterPanel);
        const cancelBtn = panel.querySelector('#rp-cancel');
        if (cancelBtn) cancelBtn.addEventListener('click', closeRegisterPanel);
        reg.overlay.onclick = (e) => {
            if (e.target === reg.overlay) closeRegisterPanel();
        };
    }

    // ---------- Video de portada ----------
    function initHeroVideo() {
        const video = document.getElementById('pach-hero-video');
        const muteBtn = document.getElementById('pach-hero-mute');
        if (!video) return;

        const syncMuteBtn = () => {
            if (!muteBtn) return;
            muteBtn.textContent = video.muted ? '🔇 Activar sonido' : '🔊 Silenciar';
            const label = video.muted ? 'Activar sonido' : 'Silenciar vídeo';
            muteBtn.setAttribute('aria-label', label);
            muteBtn.setAttribute('title', label);
        };

        const startLoopMuted = () => {
            video.muted = true;
            video.loop = true;
            video.play().catch(() => { });
            syncMuteBtn();
        };

        // Al terminar el primer pase completo, se repite en bucle y sin sonido
        video.addEventListener('ended', startLoopMuted);
        video.addEventListener('volumechange', syncMuteBtn);

        if (muteBtn) {
            muteBtn.addEventListener('click', () => {
                const willBeMuted = !video.muted;
                video.muted = willBeMuted;
                if (willBeMuted) {
                    video.loop = true;
                }
                // Si el autoplay estaba bloqueado, este clic sirve para arrancar
                if (video.paused) {
                    video.play().catch(() => { });
                }
                syncMuteBtn();
            });
        }
        syncMuteBtn();

        // Intentar reproducir con sonido nada más llegar
        video.muted = false;
        video.loop = false;
        video.currentTime = 0;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                // El navegador bloqueó el autoplay con sonido: el vídeo arranca en silencio y se activa el sonido en la primera interacción
                startLoopMuted();
                const resumeWithSound = () => {
                    document.removeEventListener('pointerdown', resumeWithSound, true);
                    document.removeEventListener('keydown', resumeWithSound, true);
                    if (video.muted) {
                        video.muted = false;
                        video.loop = false;
                        video.play().catch(() => { });
                    }
                    syncMuteBtn();
                };
                document.addEventListener('pointerdown', resumeWithSound, true);
                document.addEventListener('keydown', resumeWithSound, true);
            });
        }
    }

    // ---------- Inicio ----------
    function init() {
        initHeroVideo();
        bindRankFilters();
        renderAll();
        const btn = document.getElementById('btn-nueva-pachanga');
        if (btn) btn.addEventListener('click', openRegisterPanel);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeRegisterPanel();
        });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
