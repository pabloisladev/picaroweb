// ============================================================
// auth.js — Roles, sesión ficticia, permisos, Cuadrilla y perfil
// ============================================================
(function () {
    const USERS_KEY = 'picaroweb_users';
    const SESSION_KEY = 'picaroweb_session';
    const GESTOR_KEY = 'picaroweb_gestor_sections';
    const GESTOR_PERMS_KEY = 'picaroweb_gestor_perms';
    const USER_PERMS_KEY = 'picaroweb_user_perms';
    const PAGE_PERMS_KEY = 'picaroweb_page_perms';
    const CUADRILLA_KEY = 'picaroweb_cuadrilla';

    // URL /exec de Google Apps Script
    const API_URL = 'https://script.google.com/macros/s/AKfycbyq3UN0vOc79suWFJ05yRRhy6Us02XFUKe0wuIKk05GDjCQ00p_qD73qUCZedNGnYwN/exec';

    async function apiRequest(payload) {
        if (!API_URL) return null;
        try {
            const opts = payload
                ? {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                }
                : { method: 'GET' };
            const res = await fetch(API_URL, opts);
            const data = await res.json();
            if (data && data.ok && Array.isArray(data.users)) {
                saveUsers(data.users);
                return data.users;
            }
            return data || null;
        } catch {
            return null;
        }
    }

    function syncUsersFromAPI() {
        return apiRequest(null);
    }

    async function fetchPendingRequests() {
        if (!API_URL) return [];
        try {
            const res = await fetch(API_URL + '?action=requests_list');
            const data = await res.json();
            return (data && data.ok && Array.isArray(data.requests)) ? data.requests : [];
        } catch {
            return [];
        }
    }

    const ROLES = {
        administrador: { label: 'Administrador', color: '#ff9f0a' },
        gestor_cuadrilla: { label: 'Gestor Cuadrilla', color: '#bf5af2' },
        gestor_externo: { label: 'Gestor Externo', color: '#da8fff' },
        usuario_cuadrilla: { label: 'Usuario Cuadrilla', color: '#2997ff' },
        usuario_externo: { label: 'Usuario Externo', color: '#5ac8fa' },
        invitado: { label: 'Invitado', color: '#8e8e93' }
    };

    const ALL_ROLE_KEYS = Object.keys(ROLES);

    const PAGES = [
        { id: 'index', label: 'Inicio', href: 'index.html' },
        { id: 'poker', label: 'Poker', href: 'poker.html' },
        { id: 'calzondor', label: "Calzón D'Or", href: 'calzondor.html' },
        { id: 'pachangas', label: 'Pachangas', href: 'pachangas.html' }
    ];

    function defaultPagePerms() {
        const out = {};
        PAGES.forEach(p => { out[p.id] = ALL_ROLE_KEYS.slice(); });
        return out;
    }

    function getPagePerms() {
        const stored = readJSON(PAGE_PERMS_KEY);
        const base = defaultPagePerms();
        if (!stored || typeof stored !== 'object') return base;
        PAGES.forEach(p => {
            if (Array.isArray(stored[p.id])) {
                const valid = stored[p.id].filter(r => ROLES[r]);
                if (!valid.includes('administrador')) valid.unshift('administrador');
                base[p.id] = valid;
            }
        });
        return base;
    }

    function setPagePerms(perms) {
        writeJSON(PAGE_PERMS_KEY, perms);
    }

    async function syncPagePermsFromAPI() {
        if (!API_URL) return null;
        try {
            const res = await fetch(API_URL + '?action=perms_list');
            const data = await res.json();
            if (data && data.ok && data.perms && typeof data.perms === 'object') {
                setPagePerms(data.perms);
                applyPermissionsToDOM();
                return data.perms;
            }
            return null;
        } catch {
            return null;
        }
    }

    function canViewPage(pageId) {
        const role = getRole();
        if (role === 'administrador') return true;
        const perms = getPagePerms();
        const allowed = perms[pageId];
        if (!Array.isArray(allowed)) return true;
        return allowed.includes(role);
    }

    const SECTIONS = [
        {
            id: 'poker', label: 'Poker', href: 'poker.html',
            parts: [
                { id: 'mesa', label: 'Mesa de juego' },
                { id: 'apuestas', label: 'Controles de apuestas' },
                { id: 'historial', label: 'Historial' }
            ]
        },
        {
            id: 'calzondor', label: "Calzón D'Or", href: 'calzondor.html',
            parts: [
                { id: 'juego', label: 'Juego' },
                { id: 'ranking', label: 'Ranking' }
            ]
        },
        {
            id: 'pachangas', label: 'Pachangas', href: 'pachangas.html',
            parts: [
                { id: 'contenido', label: 'Contenido' }
            ]
        }
    ];

    // ---------- Almacenamiento ----------
    function defaultUsers() {
        return [
            { id: 'u-admin', name: 'Administrador', role: 'administrador' },
            { id: 'u-gestor-cuadrilla', name: 'Gestor Cuadrilla', role: 'gestor_cuadrilla' },
            { id: 'u-gestor-externo', name: 'Gestor Externo', role: 'gestor_externo' },
            { id: 'u-user-cuadrilla', name: 'Usuario Cuadrilla', role: 'usuario_cuadrilla' },
            { id: 'u-user-externo', name: 'Usuario Externo', role: 'usuario_externo' },
            { id: 'u-invitado', name: 'Invitado', role: 'invitado' }
        ];
    }

    function getUsers() {
        try {
            const raw = localStorage.getItem(USERS_KEY);
            if (!raw) {
                const d = defaultUsers();
                localStorage.setItem(USERS_KEY, JSON.stringify(d));
                return d;
            }
            let list = JSON.parse(raw);
            if (!Array.isArray(list)) return defaultUsers();
            // Migrar roles antiguos
            const mapLegacy = { gestor: 'gestor_cuadrilla', usuario: 'usuario_cuadrilla' };
            let changed = false;
            list = list.map(u => {
                if (mapLegacy[u.role]) {
                    changed = true;
                    return { ...u, role: mapLegacy[u.role] };
                }
                if (!ROLES[u.role]) {
                    changed = true;
                    return { ...u, role: 'usuario_externo' };
                }
                return u;
            });
            if (changed) saveUsers(list);
            return list;
        } catch {
            return defaultUsers();
        }
    }

    function saveUsers(list) {
        try { localStorage.setItem(USERS_KEY, JSON.stringify(list)); } catch { }
    }

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const s = JSON.parse(raw);
            const legacy = { gestor: 'gestor_cuadrilla', usuario: 'usuario_cuadrilla' };
            if (s && legacy[s.role]) s.role = legacy[s.role];
            return s;
        } catch {
            return null;
        }
    }

    function setSession(session) {
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { }
    }

    function logout() {
        try { localStorage.removeItem(SESSION_KEY); } catch { }
    }

    function getSessionRole() {
        const s = getSession();
        return s && ROLES[s.role] ? s.role : null;
    }

    function getRole() {
        return getSessionRole() || 'invitado';
    }

    // ---------- Estructura de permisos ----------
    // perms = { sections: { id: {view, manage} }, parts: { 'seccion:parte': {view, manage} } }
    function buildPerms(fn) {
        const perms = { sections: {}, parts: {} };
        SECTIONS.forEach(s => {
            const sp = fn(s.id, null);
            perms.sections[s.id] = sp;
            (s.parts || []).forEach(p => {
                perms.parts[s.id + ':' + p.id] = fn(s.id, p.id);
            });
        });
        return perms;
    }

    function allPerms(view, manage) {
        return buildPerms(() => ({ view: view, manage: manage }));
    }

    function normalizePerms(perms) {
        if (!perms || typeof perms !== 'object') return null;
        return {
            sections: Object.assign({}, perms.sections || {}),
            parts: Object.assign({}, perms.parts || {})
        };
    }

    function readJSON(key) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function writeJSON(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { }
    }

    function getGestorPerms() {
        const stored = normalizePerms(readJSON(GESTOR_PERMS_KEY));
        if (stored) return mergeMissing(stored);
        // Compatibilidad con la configuración antigua por secciones
        const old = readJSON(GESTOR_KEY);
        const p = allPerms(true, false);
        if (Array.isArray(old)) {
            SECTIONS.forEach(s => {
                const on = old.includes(s.id);
                p.sections[s.id].view = on;
                (s.parts || []).forEach(pt => { p.parts[s.id + ':' + pt.id].view = on; });
            });
        }
        return p;
    }

    function setGestorPerms(perms) {
        writeJSON(GESTOR_PERMS_KEY, normalizePerms(perms));
    }

    function mergeMissing(perms) {
        const base = allPerms(true, false);
        const out = { sections: {}, parts: {} };
        SECTIONS.forEach(s => {
            out.sections[s.id] = Object.assign({}, base.sections[s.id], perms.sections[s.id] || {});
        });
        Object.keys(base.parts).forEach(k => {
            out.parts[k] = Object.assign({}, base.parts[k], perms.parts[k] || {});
        });
        return out;
    }

    function defaultUserPerms(role) {
        if (role === 'administrador') return allPerms(true, true);
        return allPerms(true, false);
    }

    function getUserPerms(userId) {
        const map = readJSON(USER_PERMS_KEY) || {};
        const stored = normalizePerms(map[userId]);
        if (stored) return mergeMissing(stored);
        const user = getUsers().find(u => u.id === userId);
        return mergeMissing(defaultUserPerms(user ? user.role : 'usuario_externo'));
    }

    function setUserPerms(userId, perms) {
        const map = readJSON(USER_PERMS_KEY) || {};
        map[userId] = normalizePerms(perms);
        writeJSON(USER_PERMS_KEY, map);
    }

    function getGestorSections() {
        const p = getGestorPerms();
        return SECTIONS.filter(s => p.sections[s.id].view).map(s => s.id);
    }

    function setGestorSections(ids) {
        const p = getGestorPerms();
        SECTIONS.forEach(s => {
            const on = ids.includes(s.id);
            p.sections[s.id].view = on;
            (s.parts || []).forEach(pt => { p.parts[s.id + ':' + pt.id].view = on; });
        });
        setGestorPerms(p);
    }

    function getEffectivePerms(session) {
        const s = session !== undefined ? session : getSession();
        const role = s && ROLES[s.role] ? s.role : 'invitado';
        if (role === 'administrador') return allPerms(true, true);
        if (role === 'gestor_cuadrilla' || role === 'gestor_externo') return mergeMissing(getGestorPerms());
        // Usuario o invitado con sesión: permisos por usuario si existe
        if (s) {
            const users = getUsers();
            const u = users.find(x => x.id === s.userId) ||
                users.find(x => x.name.toLowerCase() === String(s.name || '').toLowerCase() && x.role === role);
            if (u) return mergeMissing(getUserPerms(u.id));
        }
        return mergeMissing(defaultUserPerms(role));
    }

    // ---------- Permisos ----------
    function canManageUsers() {
        return getSessionRole() === 'administrador';
    }

    function isGestorRole(role) {
        return role === 'gestor_cuadrilla' || role === 'gestor_externo';
    }

    function canEdit(sectionId) {
        if (getSessionRole() === 'administrador') return true;
        const p = getEffectivePerms();
        if (sectionId) {
            return !!(p.sections[sectionId] && p.sections[sectionId].manage) ||
                Object.keys(p.parts).some(k => k.startsWith(sectionId + ':') && p.parts[k].manage);
        }
        return Object.keys(p.sections).some(k => p.sections[k].manage) ||
            Object.keys(p.parts).some(k => p.parts[k].manage);
    }

    function canToggleCuadrilla() {
        const r = getSessionRole();
        return r === 'administrador' || r === 'gestor_cuadrilla';
    }

    function canAccessSection(id) {
        if (!canViewPage(id)) return false;
        if (!SECTIONS.some(s => s.id === id)) return true;
        if (getSessionRole() === 'administrador') return true;
        const p = getEffectivePerms();
        return !!(p.sections[id] && p.sections[id].view);
    }

    function canManageSection(id) {
        if (getSessionRole() === 'administrador') return true;
        const p = getEffectivePerms();
        return !!(p.sections[id] && p.sections[id].manage);
    }

    function canViewPart(key) {
        if (getSessionRole() === 'administrador') return true;
        const p = getEffectivePerms();
        return !!(p.parts[key] && p.parts[key].view);
    }

    function canManagePart(key) {
        if (getSessionRole() === 'administrador') return true;
        const p = getEffectivePerms();
        return !!(p.parts[key] && p.parts[key].manage);
    }

    // ---------- Cuadrilla ----------
    function getCuadrilla() {
        try { return localStorage.getItem(CUADRILLA_KEY) === '1'; } catch { return false; }
    }

    function applyCuadrilla() {
        const on = getCuadrilla();
        document.body.classList.toggle('cuadrilla-on', on);
        document.documentElement.classList.toggle('cuadrilla-on', on);
        syncCuadrillaUI();
    }

    function setCuadrilla(on) {
        if (!canToggleCuadrilla()) return;
        try { localStorage.setItem(CUADRILLA_KEY, on ? '1' : '0'); } catch { }
        applyCuadrilla();
    }

    function syncCuadrillaUI() {
        const on = getCuadrilla();
        document.querySelectorAll('.cuadrilla-btn').forEach(btn => {
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.querySelectorAll('.cuadrilla-check').forEach(cb => {
            cb.checked = on;
        });
    }

    // ---------- Aplicar permisos al DOM ----------
    function applyPermissionsToDOM() {
        // Difuminar y bloquear enlaces a páginas sin permiso
        PAGES.forEach(p => {
            const allowed = canViewPage(p.id);
            if (!allowed) {
                document.querySelectorAll(`a[href="${p.href}"], [data-section="${p.id}"]`).forEach(el => {
                    el.classList.add('nav-link-blurred');
                    el.setAttribute('aria-disabled', 'true');
                    el.setAttribute('tabindex', '-1');
                    el.addEventListener('click', (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                    }, { capture: true });
                });
            }
        });
        document.querySelectorAll('[data-section]').forEach(el => {
            const id = el.getAttribute('data-section');
            if (!canAccessSection(id)) {
                el.classList.add('nav-link-blurred');
                el.setAttribute('aria-disabled', 'true');
            }
        });
        // Elementos con data-part="seccion:parte"
        document.querySelectorAll('[data-part]').forEach(el => {
            const key = el.getAttribute('data-part');
            if (!canViewPart(key)) el.style.display = 'none';
        });
        // Elementos editables con data-edit="seccion" o data-edit="seccion:parte"
        document.querySelectorAll('[data-edit]').forEach(el => {
            const v = el.getAttribute('data-edit');
            const allowed = v.includes(':') ? canManagePart(v) : canEdit(v);
            if (!allowed) {
                if ('disabled' in el) el.disabled = true;
                el.classList.add('perm-readonly');
            }
        });
    }

    // ---------- HTML helpers ----------
    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function sectionAllowed(activePage) {
        return canAccessSection(activePage);
    }

    // ---------- UI del perfil y nav ----------
    function mountNavUI(nav, mobileMenu, activePage) {
        applyCuadrilla();

        // Botón de perfil en la barra
        const inner = nav.querySelector('.nav-inner');
        const area = document.createElement('div');
        area.className = 'nav-user-area';
        area.innerHTML = `
            <button class="profile-btn" type="button" aria-label="Perfil de usuario">
                <span class="profile-avatar"></span>
            </button>
        `;

        // Mover el interruptor de tema a la zona derecha
        const themeItem = nav.querySelector('#nav-theme-item');
        if (themeItem) {
            themeItem.style.marginTop = '0';
            area.insertBefore(themeItem, area.firstChild);
        }

        inner.appendChild(area);

        const panel = document.createElement('div');
        panel.className = 'profile-panel';
        panel.id = 'profile-panel';
        document.body.appendChild(panel);

        const modal = document.createElement('div');
        modal.className = 'auth-modal-overlay';
        modal.id = 'auth-modal-overlay';
        modal.innerHTML = `<div class="auth-modal" id="auth-modal" role="dialog" aria-modal="true"></div>`;
        document.body.appendChild(modal);

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { closeModal(); panel.classList.remove('open'); }
        });

        renderProfileButton(area);
        renderPanel(panel);
        bindArea(area, panel);

        // Renderizar botón de perfil y panel
        applyPermissionsToDOM();
        enforcePageAccess(activePage);
        syncPagePermsFromAPI().then(() => {
            enforcePageAccess(activePage);
        });
    }

    function renderProfileButton(area) {
        const session = getSession();
        const avatar = area.querySelector('.profile-avatar');

        if (session && ROLES[session.role]) {
            avatar.textContent = (session.name || ROLES[session.role].label).trim().charAt(0).toUpperCase();
            avatar.style.background = ROLES[session.role].color;
            area.querySelector('.profile-btn').title = `${session.name} (${ROLES[session.role].label})`;
        } else {
            avatar.textContent = '👤';
            avatar.style.background = '';
            area.querySelector('.profile-btn').title = 'Iniciar sesión';
        }
    }

    function renderPanel(panel) {
        const session = getSession();
        const role = session && ROLES[session.role] ? session.role : null;
        const roleInfo = role ? ROLES[role] : null;
        const isAdmin = role === 'administrador';

        let html = '';
        if (session) {
            html += `
                <div class="profile-head">
                    <span class="profile-avatar" style="background:${roleInfo.color}">${esc((session.name || roleInfo.label).trim().charAt(0).toUpperCase())}</span>
                    <div>
                        <div class="profile-name">${esc(session.name || roleInfo.label)}</div>
                        <div class="profile-role" style="color:${roleInfo.color}">${esc(roleInfo.label)}</div>
                    </div>
                </div>
                <div class="profile-menu">
                    <button type="button" data-action="account">⚙️ Configuración de cuenta</button>
                    ${isAdmin ? '<button type="button" data-action="requests">📨 Solicitudes</button>' : ''}
                    ${isAdmin ? '<button type="button" data-action="users">👥 Gestionar usuarios</button>' : ''}
                    ${isAdmin ? '<button type="button" data-action="perms">🔐 Permisos de usuario</button>' : ''}
                </div>
                <div class="profile-foot">
                    <button type="button" class="profile-logout" data-action="logout">Cerrar sesión</button>
                </div>
            `;
        } else {
            html += `
                <div class="profile-head">
                    <span class="profile-avatar">👤</span>
                    <div>
                        <div class="profile-name">Invitado</div>
                        <div class="profile-role">Sin sesión</div>
                    </div>
                </div>
                <div class="profile-menu">
                    <a href="login.html" class="profile-login-link">🔑 Iniciar sesión</a>
                </div>
            `;
        }
        panel.innerHTML = html;
    }

    function bindArea(area, panel) {
        area.querySelector('.profile-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            renderPanel(panel);
            panel.classList.toggle('open');
        });

        panel.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const action = btn.getAttribute('data-action');
            if (action === 'account') { panel.classList.remove('open'); openAccountModal(); }
            else if (action === 'requests') { panel.classList.remove('open'); openRequestsModal(); }
            else if (action === 'users') { panel.classList.remove('open'); openUsersModal(); }
            else if (action === 'perms') { panel.classList.remove('open'); openPermsModal(); }
            else if (action === 'cuadrilla') {
                if (!canToggleCuadrilla()) return;
                setCuadrilla(!getCuadrilla());
                renderPanel(panel);
            }
            else if (action === 'logout') {
                logout();
                window.location.href = 'index.html';
            }
        });

        document.addEventListener('click', (e) => {
            if (!panel.contains(e.target) && !area.contains(e.target)) {
                panel.classList.remove('open');
            }
        });
    }

    // ---------- Modales ----------
    function openModal(title, bodyHtml, wide) {
        const overlay = document.getElementById('auth-modal-overlay');
        const modal = document.getElementById('auth-modal');
        if (!overlay || !modal) return;
        modal.classList.toggle('auth-modal-wide', !!wide);
        modal.innerHTML = `
            <div class="auth-modal-head">
                <h3>${esc(title)}</h3>
                <button type="button" class="auth-modal-close" aria-label="Cerrar">✕</button>
            </div>
            <div class="auth-modal-body">${bodyHtml}</div>
        `;
        modal.querySelector('.auth-modal-close').addEventListener('click', closeModal);
        overlay.classList.add('open');
    }

    function closeModal() {
        const overlay = document.getElementById('auth-modal-overlay');
        if (overlay) overlay.classList.remove('open');
    }

    function openAccountModal() {
        const session = getSession();
        if (!session) return;
        const roleInfo = ROLES[session.role];
        openModal('Configuración de cuenta', `
            <form id="account-form" class="auth-form">
                <label>Nombre visible
                    <input type="text" value="${esc(session.name || '')}" disabled>
                </label>
                <label>Rol
                    <input type="text" value="${esc(roleInfo.label)}" disabled>
                </label>
                <label>Nueva contraseña
                    <input type="password" id="account-new-pass" placeholder="Mínimo 4 caracteres" minlength="4" required autocomplete="new-password">
                </label>
                <label>Confirmar nueva contraseña
                    <input type="password" id="account-confirm-pass" placeholder="Repite la contraseña" minlength="4" required autocomplete="new-password">
                </label>
                <div id="account-msg" class="login-error" style="display:none;"></div>
                <p class="auth-hint">El nombre visible y el rol no se pueden cambiar desde aquí.</p>
                <div class="auth-form-actions">
                    <button type="button" class="btn-secondary" id="account-cancel">Cancelar</button>
                    <button type="submit" class="btn-primary" id="account-save">Guardar contraseña</button>
                </div>
            </form>
        `);
        document.getElementById('account-cancel').addEventListener('click', closeModal);
        document.getElementById('account-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const msg = document.getElementById('account-msg');
            const saveBtn = document.getElementById('account-save');
            const newPass = document.getElementById('account-new-pass').value;
            const confirmPass = document.getElementById('account-confirm-pass').value;
            msg.style.display = 'none';
            msg.style.background = '';
            msg.style.color = '';

            if (newPass.length < 4) {
                msg.textContent = 'La contraseña debe tener al menos 4 caracteres.';
                msg.style.display = 'block';
                return;
            }
            if (newPass !== confirmPass) {
                msg.textContent = 'Las contraseñas no coinciden.';
                msg.style.display = 'block';
                return;
            }

            saveBtn.disabled = true;
            saveBtn.textContent = 'Guardando...';
            const res = await apiRequest({
                action: 'change_password',
                userId: session.userId || '',
                name: session.name || '',
                newPassword: newPass
            });
            saveBtn.disabled = false;
            saveBtn.textContent = 'Guardar contraseña';

            if (res && res.ok) {
                msg.style.background = 'rgba(48, 209, 88, 0.15)';
                msg.style.color = '#30d158';
                msg.textContent = 'Contraseña actualizada correctamente.';
                msg.style.display = 'block';
                document.getElementById('account-new-pass').value = '';
                document.getElementById('account-confirm-pass').value = '';
            } else {
                msg.textContent = (res && res.error) ? res.error : 'No se pudo actualizar la contraseña.';
                msg.style.display = 'block';
            }
        });
    }

    function roleOptions(selected) {
        return Object.keys(ROLES).map(r =>
            `<option value="${r}" ${r === selected ? 'selected' : ''}>${ROLES[r].label}</option>`
        ).join('');
    }

    async function openRequestsModal() {
        if (!canManageUsers()) return;
        openModal('Solicitudes de registro', `<p class="auth-hint">Cargando solicitudes pendientes...</p>`, true);
        const list = await fetchPendingRequests();
        renderRequestsModal(list);
    }

    function renderRequestsModal(list) {
        if (!list.length) {
            openModal('Solicitudes de registro', `<p class="auth-hint">No hay solicitudes pendientes en este momento.</p>`, true);
            return;
        }
        const rows = list.map(r => `
            <tr>
                <td><strong>${esc(r.name)}</strong><br><span class="auth-hint">${esc(r.date || '')}</span></td>
                <td>
                    <select class="req-role-select" data-req-id="${esc(r.id)}">
                        ${roleOptions('usuario_externo')}
                    </select>
                </td>
                <td class="user-actions-cell">
                    <button type="button" class="btn-primary req-approve-btn" data-req-approve="${esc(r.id)}">Aceptar</button>
                    <button type="button" class="user-del-btn req-reject-btn" data-req-reject="${esc(r.id)}">Rechazar</button>
                </td>
            </tr>
        `).join('');

        openModal('Solicitudes de registro', `
            <div class="user-table-wrap">
                <table class="user-table">
                    <thead><tr><th>Usuario</th><th>Rol asignado</th><th></th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `, true);

        const modal = document.getElementById('auth-modal');
        modal.querySelectorAll('.req-approve-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-req-approve');
                const sel = modal.querySelector(`.req-role-select[data-req-id="${id}"]`);
                const role = sel ? sel.value : 'usuario_externo';
                btn.disabled = true;
                await apiRequest({ action: 'request_approve', id, role });
                const updated = await fetchPendingRequests();
                renderRequestsModal(updated);
            });
        });
        modal.querySelectorAll('.req-reject-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-req-reject');
                btn.disabled = true;
                await apiRequest({ action: 'request_reject', id });
                const updated = await fetchPendingRequests();
                renderRequestsModal(updated);
            });
        });
    }

    function openUsersModal() {
        if (!canManageUsers()) return;
        renderUsersModal();
        if (API_URL) {
            syncUsersFromAPI().then(users => {
                if (users && document.getElementById('add-user-form')) {
                    renderUsersModal();
                }
            });
        }
    }

    function renderUsersModal() {
        const users = getUsers();
        const session = getSession();
        const rows = users.map((u, i) => {
            const info = ROLES[u.role] || ROLES.usuario_externo;
            const isSelf = session && (session.userId === u.id || session.name === u.name);
            return `
                <tr>
                    <td><span class="mini-avatar" style="background:${info.color}">${esc(u.name.charAt(0).toUpperCase())}</span>${esc(u.name)}</td>
                    <td>
                        <select data-user-index="${i}" class="user-role-select" ${isSelf ? 'disabled title="No puedes cambiar tu propio rol"' : ''}>
                            ${roleOptions(u.role)}
                        </select>
                    </td>
                    <td class="user-actions-cell">
                        <button type="button" class="user-perm-btn" data-perm-index="${i}">Permisos</button>
                        ${isSelf ? '<span class="auth-hint">Tú</span>' : `<button type="button" class="user-del-btn" data-del-index="${i}">Eliminar</button>`}
                    </td>
                </tr>
            `;
        }).join('');

        openModal('Gestionar usuarios', `
            <div class="user-table-wrap">
                <table class="user-table">
                    <thead><tr><th>Usuario</th><th>Rol</th><th></th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
            <form id="add-user-form" class="add-user-form">
                <input type="text" id="add-user-name" placeholder="Nombre del nuevo usuario" maxlength="30" required>
                <select id="add-user-role">
                    ${roleOptions('usuario_externo')}
                </select>
                <button type="submit" class="btn-primary">Añadir</button>
            </form>
        `, true);

        const modal = document.getElementById('auth-modal');

        modal.querySelectorAll('.user-role-select').forEach(sel => {
            sel.addEventListener('change', () => {
                const list = getUsers();
                const idx = Number(sel.getAttribute('data-user-index'));
                if (!list[idx]) return;
                const prevRole = list[idx].role;
                // Evitar dejar el sistema sin administrador
                if (prevRole === 'administrador' && sel.value !== 'administrador' &&
                    list.filter(u => u.role === 'administrador').length <= 1) {
                    sel.value = 'administrador';
                    return;
                }
                list[idx].role = sel.value;
                saveUsers(list);
                renderUsersModal();
                apiRequest({ action: 'update', id: list[idx].id, role: sel.value });
            });
        });

        modal.querySelectorAll('.user-perm-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-perm-index'));
                const u = getUsers()[idx];
                if (u) openUserPermsModal(u);
            });
        });

        modal.querySelectorAll('.user-del-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const list = getUsers();
                const idx = Number(btn.getAttribute('data-del-index'));
                if (!list[idx]) return;
                if (list.filter(u => u.role === 'administrador').length <= 1 && list[idx].role === 'administrador') return;
                const deletedId = list[idx].id;
                list.splice(idx, 1);
                saveUsers(list);
                renderUsersModal();
                apiRequest({ action: 'delete', id: deletedId });
            });
        });

        document.getElementById('add-user-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('add-user-name').value.trim();
            const role = document.getElementById('add-user-role').value;
            if (!name) return;
            const list = getUsers();
            const newUser = { id: 'u-' + Date.now(), name, role };
            list.push(newUser);
            saveUsers(list);
            renderUsersModal();
            apiRequest({ action: 'add', user: newUser });
        });
    }

    // ---------- Editor de permisos (pantallas y partes) ----------
    function permsEditorHtml(perms) {
        let html = `<div class="perm-head"><span>Pantalla / parte</span><span>Ver</span><span>Gestionar</span></div>`;
        SECTIONS.forEach(s => {
            const sp = perms.sections[s.id] || { view: true, manage: false };
            html += `
                <div class="perm-row perm-section-row">
                    <span class="perm-label">${esc(s.label)}</span>
                    <input type="checkbox" class="perm-cb" data-scope="section" data-key="${s.id}" data-kind="view" ${sp.view ? 'checked' : ''}>
                    <input type="checkbox" class="perm-cb" data-scope="section" data-key="${s.id}" data-kind="manage" ${sp.manage ? 'checked' : ''}>
                </div>
            `;
            (s.parts || []).forEach(p => {
                const key = s.id + ':' + p.id;
                const pp = perms.parts[key] || { view: true, manage: false };
                html += `
                    <div class="perm-row perm-part-row">
                        <span class="perm-label">↳ ${esc(p.label)}</span>
                        <input type="checkbox" class="perm-cb" data-scope="part" data-key="${key}" data-kind="view" ${pp.view ? 'checked' : ''}>
                        <input type="checkbox" class="perm-cb" data-scope="part" data-key="${key}" data-kind="manage" ${pp.manage ? 'checked' : ''}>
                    </div>
                `;
            });
        });
        return `<div class="perm-editor">${html}</div>`;
    }

    function bindPermsEditor(root, perms) {
        root.querySelectorAll('.perm-cb').forEach(cb => {
            cb.addEventListener('change', () => {
                const scope = cb.getAttribute('data-scope');
                const key = cb.getAttribute('data-key');
                const kind = cb.getAttribute('data-kind');
                const bucket = scope === 'section' ? perms.sections : perms.parts;
                if (!bucket[key]) bucket[key] = { view: false, manage: false };
                bucket[key][kind] = cb.checked;
                // Si no puede ver, tampoco puede gestionar
                if (kind === 'view' && !cb.checked) {
                    bucket[key].manage = false;
                    const m = root.querySelector(`.perm-cb[data-scope="${scope}"][data-key="${key}"][data-kind="manage"]`);
                    if (m) m.checked = false;
                }
                // Si puede gestionar, debe poder ver
                if (kind === 'manage' && cb.checked) {
                    bucket[key].view = true;
                    const v = root.querySelector(`.perm-cb[data-scope="${scope}"][data-key="${key}"][data-kind="view"]`);
                    if (v) v.checked = true;
                }
                // Sincronizar partes con su pantalla en "ver"
                if (scope === 'section' && kind === 'view') {
                    root.querySelectorAll(`.perm-cb[data-scope="part"][data-kind="view"]`).forEach(pc => {
                        const pk = pc.getAttribute('data-key');
                        if (pk.startsWith(key + ':')) pc.checked = cb.checked;
                    });
                }
                if (scope === 'part' && kind === 'view' && cb.checked) {
                    const sec = key.split(':')[0];
                    const sv = root.querySelector(`.perm-cb[data-scope="section"][data-key="${sec}"][data-kind="view"]`);
                    if (sv) sv.checked = true;
                }
                if (scope === 'part' && kind === 'view' && !cb.checked) {
                    const pk = key;
                    const pm = root.querySelector(`.perm-cb[data-scope="part"][data-key="${pk}"][data-kind="manage"]`);
                    if (pm) { pm.checked = false; }
                }
            });
        });
    }

    function openPermsModal() {
        if (!canManageUsers()) return;
        renderPermsModal();
    }

    function renderPermsModal() {
        const pagePerms = getPagePerms();
        const roleCols = ALL_ROLE_KEYS.map(r => `<span class="pp-role-head" title="${esc(ROLES[r].label)}">${esc(ROLES[r].label)}</span>`).join('');
        const rows = PAGES.map(p => {
            const allowed = pagePerms[p.id] || [];
            const checks = ALL_ROLE_KEYS.map(r => {
                const isAdmin = r === 'administrador';
                const checked = isAdmin || allowed.includes(r);
                return `<label class="pp-check"><input type="checkbox" class="pp-cb" data-page="${p.id}" data-role="${r}" ${checked ? 'checked' : ''} ${isAdmin ? 'disabled' : ''}><span>${esc(ROLES[r].label)}</span></label>`;
            }).join('');
            return `
                <div class="pp-row" data-page-row="${p.id}">
                    <div class="pp-page-info">
                        <strong>${esc(p.label)}</strong>
                        <div class="pp-quick">
                            <button type="button" class="pp-quick-btn" data-quick="all" data-page="${p.id}">Todos</button>
                            <button type="button" class="pp-quick-btn" data-quick="none" data-page="${p.id}">Ninguno</button>
                        </div>
                    </div>
                    <div class="pp-roles-grid">${checks}</div>
                </div>
            `;
        }).join('');

        openModal('Permisos de usuario', `
            <p class="auth-hint" style="margin-bottom:12px;">Elige qué roles pueden visualizar cada página de la web. Los roles sin permiso verán el nombre difuminado y no podrán entrar. (Administrador siempre tiene acceso).</p>
            <div class="pp-table">${rows}</div>
            <div class="auth-form-actions">
                <button type="button" class="btn-secondary" id="perms-cancel">Cancelar</button>
                <button type="button" class="btn-primary" id="perms-save">Guardar</button>
            </div>
        `, true);

        const modal = document.getElementById('auth-modal');

        modal.querySelectorAll('.pp-quick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const pageId = btn.getAttribute('data-page');
                const mode = btn.getAttribute('data-quick');
                modal.querySelectorAll(`.pp-cb[data-page="${pageId}"]`).forEach(cb => {
                    if (cb.getAttribute('data-role') === 'administrador') {
                        cb.checked = true;
                        return;
                    }
                    cb.checked = mode === 'all';
                });
            });
        });

        document.getElementById('perms-cancel').addEventListener('click', closeModal);
        document.getElementById('perms-save').addEventListener('click', async () => {
            const saveBtn = document.getElementById('perms-save');
            saveBtn.disabled = true;
            saveBtn.textContent = 'Guardando...';
            const next = {};
            PAGES.forEach(p => {
                const selected = ['administrador'];
                modal.querySelectorAll(`.pp-cb[data-page="${p.id}"]`).forEach(cb => {
                    const r = cb.getAttribute('data-role');
                    if (r !== 'administrador' && cb.checked) selected.push(r);
                });
                next[p.id] = selected;
            });
            setPagePerms(next);
            await apiRequest({ action: 'perms_save', perms: next });
            closeModal();
            refreshUI();
        });
    }

    function openUserPermsModal(user) {
        if (!canManageUsers()) return;
        renderUserPermsModal(user);
    }

    function renderUserPermsModal(user) {
        const perms = mergeMissing(getUserPerms(user.id));
        const info = ROLES[user.role] || ROLES.usuario_externo;
        openModal(`Permisos de ${user.name}`, `
            <p class="auth-hint" style="margin-bottom:12px;">Rol: <strong style="color:${info.color}">${esc(info.label)}</strong>. Elige qué pantallas y partes puede ver y gestionar este usuario.</p>
            ${permsEditorHtml(perms)}
            <div class="auth-form-actions">
                <button type="button" class="btn-secondary" id="uperms-cancel">Cancelar</button>
                <button type="button" class="btn-primary" id="uperms-save">Guardar</button>
            </div>
        `, true);

        const modal = document.getElementById('auth-modal');
        bindPermsEditor(modal, perms);

        document.getElementById('uperms-cancel').addEventListener('click', closeModal);
        document.getElementById('uperms-save').addEventListener('click', () => {
            setUserPerms(user.id, perms);
            closeModal();
            openUsersModal();
        });
    }

    // ---------- Acceso restringido por página ----------
    function enforcePageAccess(activePage) {
        if (!sectionAllowed(activePage)) {
            const page = document.querySelector('.page');
            const role = getSessionRole();
            const roleLabel = role && ROLES[role] ? ROLES[role].label : 'Invitado';
            if (page) {
                page.innerHTML = `
                    <section class="section access-denied">
                        <span class="body-text-sm" style="text-transform:uppercase; letter-spacing:3px;">Acceso restringido</span>
                        <h1 class="headline-lg" style="margin-top:12px;">Sin acceso</h1>
                        <p class="body-text mt-sm">Tu rol (${esc(roleLabel)}) no tiene permiso del Administrador para ver esta sección.</p>
                        <div class="mt-md"><a href="index.html" class="btn btn-primary">Volver al inicio</a></div>
                    </section>
                `;
            }
        }
    }

    function refreshUI() {
        window.location.reload();
    }

    // ---------- API pública ----------
    window.PicaroAuth = {
        ROLES,
        SECTIONS,
        PAGES,
        API_URL,
        apiRequest,
        getUsers,
        saveUsers,
        syncUsersFromAPI,
        getPagePerms,
        setPagePerms,
        canViewPage,
        getSession,
        setSession,
        logout,
        getRole,
        getEffectivePerms,
        getGestorPerms,
        setGestorPerms,
        getGestorSections,
        setGestorSections,
        getUserPerms,
        setUserPerms,
        canManageUsers,
        canEdit,
        canManageSection,
        canManagePart,
        canViewPart,
        canToggleCuadrilla,
        canAccessSection,
        getCuadrilla,
        setCuadrilla,
        applyCuadrilla,
        applyPermissionsToDOM,
        mountNavUI,
        refreshUI
    };
})();
