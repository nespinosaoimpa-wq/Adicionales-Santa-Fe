/**
 * Adicionales Santa Fe - Router & Navigation
 */

const _loadedLazyScripts = new Map();
window._loadScriptsOnce = function(urls) {
    const list = Array.isArray(urls) ? urls : [urls];
    return list.reduce((chain, url) => {
        return chain.then(() => {
            if (_loadedLazyScripts.has(url)) return _loadedLazyScripts.get(url);
            const p = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = url;
                s.async = false;
                s.onload = () => resolve();
                s.onerror = () => {
                    _loadedLazyScripts.delete(url);
                    if (url.startsWith('http://') || url.startsWith('https://')) {
                        console.warn('⚠️ Optional external script failed to load:', url);
                        resolve();
                    } else {
                        reject(new Error('No se pudo cargar ' + url));
                    }
                };
                document.head.appendChild(s);
            });
            _loadedLazyScripts.set(url, p);
            return p;
        });
    }, Promise.resolve());
};

const LAZY_ROUTE_SCRIPTS = {
    '#academia': [
        'js/data/academy_data.js?v=535.10.94',
        'js/data/quiz_bank.js?v=535.10.99',
        'js/views/academia.js?v=535.10.102'
    ],
    '#admin': ['https://cdn.jsdelivr.net/npm/chart.js', 'js/views/admin.js?v=535.10.102'],
    '#admin/metricas': ['https://cdn.jsdelivr.net/npm/chart.js', 'js/views/admin.js?v=535.10.102'],
    '#admin/auditoria': ['js/views/auditoria.js?v=535.10.94'],
    '#diagnostics': ['js/views/diagnostics.js?v=535.10.94'],
    '#stats': ['https://cdn.jsdelivr.net/npm/chart.js', 'js/views/stats.js?v=535.10.102'],
    '#financial': ['https://cdn.jsdelivr.net/npm/chart.js'],
    '#asistente/actas': [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
        'js/views/actas.js?v=535.10.94'
    ],
    '#asistente/intervenciones': ['js/views/intervenciones.js?v=535.10.94'],
    '#asistente/procedimiento': [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'js/views/procedimiento.js?v=535.10.102'
    ],
    '#asistente/archivos': ['js/views/archivos.js?v=535.10.94']
};

function getLazyScriptsForRoute(baseRoute) {
    if (LAZY_ROUTE_SCRIPTS[baseRoute]) return LAZY_ROUTE_SCRIPTS[baseRoute];
    if (baseRoute.startsWith('#asistente/actas/')) return LAZY_ROUTE_SCRIPTS['#asistente/actas'];
    return null;
}

window.router = {
    currentRoute: '#login',

    init() {
        this.initialized = true;
        window.addEventListener('hashchange', () => this.handleRoute());
        this.handleRoute(); // Initial load
    },

    handleRoute() {
        const hash = window.location.hash || '#login';
        this.currentRoute = hash;

        // 1. SHOW LOADING SCREEN IF AUTH NOT INITIALIZED
        if (!store.authInitialized) {
            console.log("⏳ Waiting for Auth...");
            this.render('#loading');
            return;
        }

        // Auto-login: If user is authenticated and trying to access login or signup, redirect to agenda
        if ((hash === '#login' || hash === '#signup') && store.isAuthenticated()) {
            console.log("🔐 User already logged in, redirecting to agenda");
            this.navigateTo('#agenda');
            return;
        }

        // Protect routes that require authentication (except login, signup, legal, and public courses catalog)
        const isLegalRoute = hash.startsWith('#legal/');
        if (!store.isAuthenticated() && hash !== '#login' && hash !== '#signup' && !isLegalRoute && hash !== '#cursos') {
            console.log("🚫 Unauthorized access attempt to", hash);
            this.navigateTo('#login');
            return;
        }

        // Helper to check if current user is admin
        const isAdminUser = () => {
            return typeof store !== 'undefined' && store.isAdmin ? store.isAdmin() : false;
        };

        // Special Protection for Admin Panel
        if ((hash === '#admin' || hash === '#admin/auditoria' || hash === '#admin/metricas') && !isAdminUser()) {
            console.warn("👮 Direct access to #admin blocked for non-admin");
            showToast("Acceso Restringido");
            this.navigateTo('#agenda');
            return;
        }

        this.render(hash);
    },

    async render(route) {
        const app = document.getElementById('main-content') || document.getElementById('app');
        const loader = document.getElementById('initial-loader');
        if (loader) {
            loader.classList.add('transition-opacity', 'duration-300', 'opacity-0', 'pointer-events-none');
            setTimeout(() => loader.remove(), 300);
        }

        const isAdminUser = () => {
            return typeof store !== 'undefined' && store.isAdmin ? store.isAdmin() : false;
        };

        // Telemetría de visitas y vistas de pantalla en tiempo real
        if (window.TelemetryService && typeof window.TelemetryService.trackPageView === 'function') {
            window.TelemetryService.trackPageView(route);
        }

        // Control de AdSense SPA: nunca servir publicidad en pantallas de login, carga, perfil, registro, admin o legales
        const baseRoute = (route || '').split('?')[0].toLowerCase();
        const restrictedAdRoutes = ['#loading', '#login', '#signup', '#profile', '#register', '#admin', '#admin/auditoria', '#admin/metricas', '#diagnostics'];
        const isAdAllowed = !restrictedAdRoutes.includes(baseRoute) && !baseRoute.startsWith('#legal/') && (store.isAuthenticated() || baseRoute === '#cursos');
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.pauseAdRequests = isAdAllowed ? 0 : 1;
        if (!isAdAllowed && typeof document !== 'undefined') {
            document.querySelectorAll('.google-auto-placed, ins.adsbygoogle[data-anchor-shown], iframe[id^="aswift_"]').forEach(el => {
                try { el.closest('.google-auto-placed')?.remove() || el.remove(); } catch(e) {}
            });
        }

        try {
            const lazyScripts = getLazyScriptsForRoute(baseRoute);
            if (lazyScripts && lazyScripts.some(u => !_loadedLazyScripts.has(u))) {
                app.innerHTML = `
                    <div class="min-h-[60vh] flex flex-col justify-center items-center">
                        <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mb-3"></div>
                        <p class="text-slate-400 text-xs font-medium">Cargando módulo...</p>
                    </div>
                `;
                await window._loadScriptsOnce(lazyScripts);
            }
            app.innerHTML = ''; // Clear current view

            switch (route) {
                case '#loading':
                    app.innerHTML = `
                        <div class="min-h-screen flex flex-col justify-center items-center bg-background-dark">
                            <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
                            <img src="https://ui-avatars.com/api/?name=Adicionales&background=0D8ABC&color=fff&rounded=true" class="size-16 mb-4 animate-pulse">
                            <p class="text-slate-400 text-sm font-medium">Iniciando sesión...</p>
                        </div>
                     `;
                    break;
                case '#login':
                    renderLogin(app);
                    break;
                case '#signup':
                    renderSignup(app);
                    break;
                case '#agenda':
                    renderAgenda(app);
                    break;
                case '#admin':
                    if (isAdminUser()) {
                        renderAdmin(app);
                    } else {
                        console.error("Critical: Render admin called without admin privileges");
                        showToast("Error de Permisos");
                        window.location.hash = '#agenda';
                    }
                    break;
                case '#control':
                    renderControlPanel(app);
                    break;
                case '#register':
                    renderRegister(app);
                    break;
                case '#financial':
                    renderFinancial(app);
                    break;
                case '#asistente':
                    renderAsistenteHub(app);
                    break;
                case '#asistente/directorio':
                    renderDirectorioPolicial(app);
                    break;
                case '#asistente/checklist':
                    renderChecklistGuardia(app);
                    break;
                case '#asistente/crono':
                    renderCronoCalendario(app);
                    break;
                case '#asistente/centinela':
                    renderCentinela(app);
                    break;
                case '#asistente/fixture':
                    renderFixtureMundial(app);
                    break;
                case '#asistente/vademecum':
                    renderVademecum(app);
                    break;
                case '#asistente/dictado':
                    renderDictadoNovedades(app);
                    break;
                case '#asistente/iapos':
                    renderIAPOS(app);
                    break;
                case '#info':
                    renderInfoGuia(app);
                    break;
                case '#academia':
                    renderAcademia(app);
                    break;
                case '#cursos':
                    if (typeof renderCursos === 'function') {
                        renderCursos(app);
                    } else {
                        renderAcademia(app);
                    }
                    break;
                case '#asistente/partes':

                    renderPartesInteligentes(app);
                    break;
                case '#asistente/actas':
                    renderActasHub(app);
                    break;
                case '#asistente/intervenciones':
                    renderIntervenciones(app);
                    break;
                case '#asistente/procedimiento':
                    renderProcedimiento(app);
                    break;
                case '#asistente/archivos':
                    renderArchivos(app);
                    break;
                case '#admin/auditoria':
                    renderAuditoria(app);
                    break;
                case '#admin/metricas':
                    renderAdminMetrics(app);
                    break;
                case '#profile':
                    renderProfile(app);
                    break;
                case '#history':
                    renderHistory(app);
                    break;
                case '#stats':
                    renderStats(app);
                    break;
                case '#legal/privacy':
                    renderPrivacyPolicy(app);
                    break;
                case '#legal/terms':
                    renderTermsAndConditions(app);
                    break;
                case '#legal/about':
                    renderAboutUs(app);
                    break;
                case '#diagnostics':
                    if (store.isAdmin()) {
                        renderDiagnostics(app);
                    } else {
                        showToast("Acceso denegado. Se requiere nivel de Administrador.");
                        window.location.hash = '#profile';
                    }
                    break;

                // Dynamic Route for Details
                default:
                    if (route.startsWith('#details')) {
                        const urlParams = new URLSearchParams(route.split('?')[1]);
                        const serviceId = urlParams.get('id');
                        if (serviceId) {
                            renderServiceDetails(app, serviceId);
                        } else {
                            window.location.hash = '#agenda';
                        }
                    } else if (route.startsWith('#service/')) {
                        // Backward compat or alternative
                        const serviceId = route.split('/')[1];
                        renderServiceDetails(app, serviceId);
                    } else if (route === '#asistente/actas/settings') {
                        renderActasSettings(app);
                    } else if (route.startsWith('#asistente/actas/')) {
                        const actaTipo = route.split('/')[2];
                        renderActaForm(app, actaTipo);
                    } else {
                        window.location.hash = '#agenda';
                    }
            }
        } catch (e) {
            console.error("Render Error:", e);
            app.innerHTML = `
                <div class="p-6 text-center text-red-500">
                    <h2 class="font-bold text-xl mb-2">Error de Carga</h2>
                    <p class="text-sm border p-2 rounded border-red-500/50 bg-red-500/10">${e.message}</p>
                    <button onclick="window.location.reload()" class="mt-4 bg-red-500 text-white px-4 py-2 rounded-lg">Recargar</button>
                    <button onclick="localStorage.clear(); window.location.reload()" class="mt-4 block mx-auto text-sm underline text-slate-500">Borrar Datos y Recargar</button>
                </div>
            `;
        }
    },

    navigateTo(route) {
        window.location.hash = route;
    }
};

window.router = router;
