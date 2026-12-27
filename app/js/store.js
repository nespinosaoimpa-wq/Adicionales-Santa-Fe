/**
 * Adicionales Santa Fe - State Management (Store)
 */

// Exact admin email whitelist for privilege checks - EXCLUSIVO nespinosa.oimpa@gmail.com
const ADMIN_EMAILS = [
    'nespinosa.oimpa@gmail.com',
    'jugador.nico55@gmail.com',
    'adicionalessantafe@gmail.com',
    'nespinosaoimpa@gmail.com',
    'nespinosaoimpa-wq@gmail.com',
    'siges.info@gmail.com'
];

window.store = {
    user: null, // Will be set by Firebase Auth
    services: [], // Synced with Firestore
    expenses: [], // Synced with Firestore
    // Cache for Admin
    allUsers: [],
    ads: [], // Cache for custom banners

    // Config (Defaults from SPA 2026 Decree)
    serviceConfig: {
        'Public': { 'Ordinaria': 9500, 'Extraordinaria': 11400 },
        'Private': { 'Ordinaria': 12825, 'Extraordinaria': 15390 },
        'OSPES': { 'Ordinaria': 8000, 'Extraordinaria': 9600 },
    },

    // Notification Settings
    notificationSettings: {
        enabled: false,
        leadTime: 60 // minutes
    },

    // Auth
    isAuthenticated() {
        return !!this.user;
    },

    // Actions
    async login(email, password) {
        if (!email || !email.trim()) {
            showToast("⚠️ Por favor, ingresá tu email o legajo");
            return;
        }

        let cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.includes('@')) {
            cleanEmail = cleanEmail + '@gmail.com';
        }

        try {
            await DB.login(cleanEmail, password);
            localStorage.setItem('last_active_email', cleanEmail);
            showToast("✅ Sesión iniciada");
            // onAuthStateChanged handles profile sync and navigation
        } catch (e) {
            console.error("Login error:", e);
            if (e.code === 'auth/user-not-found' || e.code === 'auth/invalid-credential') {
                showToast("⚠️ Email o contraseña incorrectos. Verificá tus datos o creá una cuenta.");
            } else if (e.code === 'auth/wrong-password') {
                showToast("⚠️ Contraseña incorrecta. Intentá de nuevo o usá Google.");
            } else if (e.code === 'auth/too-many-requests') {
                showToast("⚠️ Demasiados intentos. Esperá unos minutos.");
            } else {
                showToast("❌ Error: " + (e.message || "No se pudo iniciar sesión"));
            }
        }
    },

    async register(email, password, name) {
        if (!email || !password || !name) {
            showToast("⚠️ Completá todos los campos");
            return;
        }
        try {
            const userCred = await DB.register(email.trim(), password);
            // Save extra details
            await DB.saveUser({
                email: userCred.user.email,
                name: name,
                role: 'user',
                avatar: `https://ui-avatars.com/api/?background=random&color=fff&name=${encodeURIComponent(name)}`,
                serviceConfig: JSON.parse(JSON.stringify(this.serviceConfig)),
                notificationSettings: { enabled: false, leadTime: 60 }
            });
            showToast("✅ ¡Cuenta creada con éxito!");
            if (window.router) window.router.navigateTo('#agenda');
        } catch (e) {
            console.error("Register error:", e);
            if (e.code === 'auth/email-already-in-use') {
                showToast("⚠️ Este email ya está registrado. Intentá iniciar sesión.");
            } else if (e.code === 'auth/weak-password') {
                showToast("⚠️ La contraseña debe tener al menos 6 caracteres.");
            } else if (e.code === 'auth/invalid-email') {
                showToast("⚠️ El formato del email no es válido.");
            } else {
                showToast("❌ Error: " + (e.message || "No se pudo crear la cuenta"));
            }
        }
    },

    // --- Profile Actions ---

    async updateProfile(name, avatar) {
        if (!this.user) return;

        this.user.name = name;
        if (avatar) this.user.avatar = avatar;

        try {
            await DB.saveUser(this.user);
            showToast("Perfil actualizado");
            if (router.currentRoute === '#profile') renderProfile(document.getElementById('app'));
        } catch (e) {
            showToast("Error al guardar perfil");
            console.error(e);
        }
    },

    async handleAvatarUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        showToast("⏳ Preparando y comprimiendo foto...");

        const imgEl = document.getElementById('profile-avatar-img');
        const originalSrc = imgEl.src;

        try {
            // Client-side compression logic (Canvas)
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (e) => {
                const img = new Image();
                img.src = e.target.result;
                img.onload = async () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 300;
                    const MAX_HEIGHT = 300;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height *= MAX_WIDTH / width;
                            width = MAX_WIDTH;
                        }
                    } else {
                        if (height > MAX_HEIGHT) {
                            width *= MAX_HEIGHT / height;
                            height = MAX_HEIGHT;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;

                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    // Compress to highly optimized JPEG Base64
                    const base64Compressed = canvas.toDataURL('image/jpeg', 0.6); // 60% quality

                    // Test size
                    if (base64Compressed.length > 500000) {
                         showToast("❌ La imagen sigue siendo muy grande. Intenta con otra.");
                         return;
                    }

                    imgEl.src = base64Compressed;

                    showToast("⏳ Subiendo foto (Max. velocidad)...");
                    try {
                        const downloadURL = await DB.uploadAvatar({ isBase64: true, data: base64Compressed }, this.user.email);
                        if (downloadURL) {
                            await this.updateProfile(this.user.name, downloadURL);
                            showToast("✅ Foto actualizada y comprimida");
                        }
                    } catch(upErr) {
                         console.error("Upload error after compression:", upErr);
                         showToast("❌ Error al guardar en base de datos.");
                         imgEl.src = originalSrc;
                    }
                };
            };
        } catch (err) {
            console.error("Client compression error:", err);
            showToast("❌ Error al procesar imagen");
            imgEl.src = originalSrc;
        }
    },

    async requestNotificationPermission() {
        if (!("Notification" in window)) {
            showToast("❌ Tu navegador no soporta notificaciones");
            return;
        }

        // PWA specific warning
        if (window.isIOS() && !window.isInStandaloneMode()) {
            showToast("⚠️ En iPhone, debés 'Agregar a Inicio' la app primero para recibir alarmas.");
            return;
        }

        // If already granted, just toggle
        if (Notification.permission === 'granted') {
            this.notificationSettings.enabled = !this.notificationSettings.enabled;
            showToast(this.notificationSettings.enabled ? "🔔 Alarmas Activadas (Mantené la ventana de fondo)" : "🔕 Alarmas Desactivadas");
        } else {
            const permission = await Notification.requestPermission();
            if (permission === "granted") {
                this.notificationSettings.enabled = true;
                showToast("🔔 Alarmas Activadas. Mantené la pestaña abierta de fondo.");
                new Notification("Adicionales Santa Fe", {
                    body: "¡Alarmas configuradas! Te avisaremos antes de cada adicional.",
                    icon: "./assets/icon-192.png"
                });
            } else {
                showToast("⚠️ Permiso denegado — Habilitá las notificaciones en Ajustes de Safari/Chrome");
                return;
            }
        }

        // Persist settings
        if (this.user) {
            this.user.notificationSettings = this.notificationSettings;
            await DB.saveUser(this.user);
        }

        // Re-schedule alarms
        this.scheduleShiftAlarms();

        // Re-render to show state
        if (router.currentRoute === '#profile') renderProfile(document.getElementById('app'));
    },

    async setNotifLeadTime(minutes) {
        this.notificationSettings.leadTime = minutes;
        if (this.user) {
            this.user.notificationSettings = this.notificationSettings;
            DB.saveUser(this.user).catch(e => console.warn('setNotifLeadTime save error:', e));
        }
        this.scheduleShiftAlarms(); // Re-schedule with new lead time
        if (router.currentRoute === '#profile') renderProfile(document.getElementById('app'));
    },

    async addService(service) {
        if (!this.user || !this.user.email) {
            showToast("❌ Error: Sesión no válida");
            throw new Error("Usuario no autenticado");
        }

        // Defensive user isolation: stamp active user email
        service.userEmail = this.user.email;

        const tempId = 'temp-svc-' + Date.now();
        const optimisticService = {
            id: tempId,
            ...service,
            status: 'pending'
        };

        try {
            // Optimistic Update
            this.services.unshift(optimisticService);
            if (router.currentRoute === '#agenda') renderAgenda(document.getElementById('app'));

            const result = await DB.addService(service);

            // Reemplazar tempId con el real si es necesario (el listener lo hará eventualmente, pero esto ayuda)
            if (result && result.id) {
                const idx = this.services.findIndex(s => s.id === tempId);
                if (idx !== -1) this.services[idx].id = result.id;
            }

            // Telemetría operacional
            if (window.TelemetryService) {
                window.TelemetryService.trackEvent('service', 'created', service.type || 'standard');
            }

            showToast("✅ Servicio guardado");
        } catch (e) {
            console.error("Error saving service:", e);
            // Rollback
            this.services = this.services.filter(s => s.id !== tempId);
            if (router.currentRoute === '#agenda') renderAgenda(document.getElementById('app'));

            if (e.message.includes("offline") || e.code === 'unavailable') {
                showToast("❌ Sin conexión - Intenta más tarde");
            } else {
                showToast("❌ Error al guardar: " + e.message);
            }
            throw e;
        }
    },

    async deleteService(id) {
        try {
            await DB.deleteService(id);
            showToast("Servicio eliminado");
        } catch (e) {
            console.error(e);
            showToast("Error al eliminar");
        }
    },

    async updateLocalConfig(type, subType, value) {
        if (this.user && this.user.serviceConfig) {
            if (!this.user.serviceConfig[type]) this.user.serviceConfig[type] = {};
            this.user.serviceConfig[type][subType] = parseFloat(value);
        } else {
            this.serviceConfig[type][subType] = parseFloat(value);
        }
    },

    renameServiceSubtype(type, oldName, newName) {
        if (!newName || newName === oldName) return;

        let configTarget = this.user && this.user.serviceConfig ? this.user.serviceConfig : this.serviceConfig;

        if (configTarget[type] && configTarget[type][oldName] !== undefined) {
            const value = configTarget[type][oldName];
            delete configTarget[type][oldName];
            configTarget[type][newName] = value;

            if (router.currentRoute === '#profile') renderProfile();
        }
    },

    async saveProfile() {
        const name = document.getElementById('profile-name')?.innerText || this.user.name;
        const alias = document.getElementById('user-alias-input')?.value || this.user.alias || '';

        try {
            showToast("⏳ Guardando cambios...");
            await DB.updateUser({
                name,
                alias,
                avatar: this.user.avatar,
                notificationSettings: this.notificationSettings
            });
            // Update local state
            this.user.name = name;
            this.user.alias = alias;
            showToast("✅ Perfil y Tarifas actualizadas");
            await this.saveConfig(); // Seguir guardando config de servicios
        } catch (e) {
            showToast("❌ Error al guardar perfil");
            console.error(e);
        }
    },

    async saveConfig() {
        if (!this.user) return;
        try {
            await DB.saveUser(this.user);
            showToast("Configuración guardada y sincronizada");
        } catch (e) {
            console.error(e);
            showToast("Error al guardar");
        }
    },

    async resetPassword(email) {
        if (typeof auth === 'undefined' || !auth) {
            showToast("⚠️ Recuperación de contraseña no disponible sin conexión.");
            return;
        }
        try {
            await auth.sendPasswordResetEmail(email);
            showToast(`Correo enviado a ${email}`);
        } catch (e) {
            showToast("Error: " + e.message);
        }
    },

    showPasswordReset() {
        const email = prompt("Ingresa tu email para recuperar la contraseña:");
        if (email) {
            this.resetPassword(email);
        }
    },

    async logout() {
        await DB.logout();
    },

    _applyAuthenticatedUser(user) {
        if (!user || !user.email) return null;
        const lowerEmail = user.email.toLowerCase().trim();
        const baseUser = {
            uid: user.uid,
            email: user.email,
            role: 'user',
            serviceConfig: JSON.parse(JSON.stringify(this.serviceConfig)),
            notificationSettings: { enabled: false, leadTime: 60 },
            name: user.displayName || user.email.split('@')[0],
            avatar: user.photoURL || `https://ui-avatars.com/api/?background=0D8ABC&color=fff&name=${encodeURIComponent(user.email)}`
        };

        if (ADMIN_EMAILS.includes(lowerEmail)) {
            baseUser.role = 'admin';
            baseUser.isSuperAdmin = true;
        }

        this.user = baseUser;
        try {
            const cachedStr = localStorage.getItem('cached_profile_' + lowerEmail);
            if (cachedStr) {
                const cached = JSON.parse(cachedStr);
                this.user = { ...this.user, ...cached };
                // Garantizar que ningún otro usuario tenga rol admin desde caché
                if (!ADMIN_EMAILS.includes(lowerEmail)) {
                    this.user.role = 'user';
                    this.user.isSuperAdmin = false;
                }
            }
        } catch(e){}

        this.authInitialized = true;
        try { localStorage.setItem('last_active_email', lowerEmail); } catch(e){}

        // Sincronizar usuario autenticado con Google / Firebase Analytics
        try {
            if (window.analytics && typeof window.analytics.setUserId === 'function') {
                window.analytics.setUserId(user.uid || lowerEmail);
                window.analytics.setUserProperties({
                    user_role: this.user.role || 'user',
                    is_admin: lowerEmail === 'nespinosa.oimpa@gmail.com'
                });
                window.analytics.logEvent('login', { method: 'firebase_auth' });
            }
            if (typeof gtag === 'function') {
                gtag('set', {
                    'user_id': user.uid || lowerEmail,
                    'user_properties': {
                        'user_role': this.user.role || 'user',
                        'is_admin': lowerEmail === 'nespinosa.oimpa@gmail.com'
                    }
                });
                gtag('event', 'login', { method: 'firebase_auth' });
            }
        } catch(e) {}

        return this.user;
    },

    async loginWithGoogle() {
        try {
            const userCred = await DB.loginWithGoogle();
            if (userCred && userCred.user) {
                this._applyAuthenticatedUser(userCred.user);
            }
            return userCred;
        } catch (e) {
            console.error("Google Auth Error:", e);
            throw e;
        }
    },

    async loginAsGuest() {
        showToast("ℹ️ Para acceder a la app, iniciá sesión con Google o creá una cuenta con email.");
        if (window.router) {
            window.router.navigateTo('#login');
        }
    },

    async loginByEmail(rawEmail) {
        if (!rawEmail || !rawEmail.trim()) {
            showToast("⚠️ Ingresá tu Email o Legajo");
            return false;
        }
        let cleanEmail = rawEmail.toLowerCase().trim();
        if (!cleanEmail.includes('@')) {
            cleanEmail = cleanEmail + '@gmail.com';
        }

        if (typeof auth === 'undefined' || !auth || typeof auth.sendSignInLinkToEmail !== 'function') {
            showToast("⚠️ Ingresá con Google o con tu contraseña.");
            return false;
        }

        showToast("📧 Enviando enlace de acceso seguro a tu correo...");
        try {
            const actionCodeSettings = {
                url: window.location.origin + '/app/',
                handleCodeInApp: true
            };
            await auth.sendSignInLinkToEmail(cleanEmail, actionCodeSettings);
            try { localStorage.setItem('emailForSignIn', cleanEmail); } catch(e) {}
            showToast("✅ ¡Revisá tu correo! Te enviamos un enlace mágico para ingresar sin contraseña.");
            return true;
        } catch (err) {
            console.warn("Email Link Auth notice:", err);
            showToast("⚠️ Ingresá tu contraseña arriba o usá el botón 'Continuar con Google'.");
            return false;
        }
    },

    async recoverUserServicesPrompt(customEmail) {
        let emailToSearch = customEmail;
        const isSilent = !!customEmail;
        if (!emailToSearch) {
            const defaultEmail = this.user ? this.user.email : '';
            emailToSearch = prompt("Ingresá tu correo electrónico para recuperar todas tus guardias:", defaultEmail);
        }
        if (!emailToSearch || !emailToSearch.trim()) return;

        const cleanEmail = emailToSearch.toLowerCase().trim();
        const userPrefix = cleanEmail.split('@')[0];
        if (!isSilent) showToast("🔄 Escaneando servidores y recuperando guardias...");

        try {
            let recovered = [];

            // 1. Query Supabase Services
            if (typeof supabaseClient !== 'undefined' && supabaseClient) {
                try {
                    const { data } = await supabaseClient.from('services').select('*').or(`user_email.ilike.%${cleanEmail}%,user_email.ilike.%${userPrefix}%`);
                    if (data && data.length > 0) {
                        const mapped = data.map(s => ({
                            ...s,
                            id: s.id,
                            subType: s.sub_type,
                            startTime: s.start_time,
                            endTime: s.end_time
                        }));
                        recovered.push(...mapped);
                    }
                } catch(e) {}
            }

            // 2. Query Firestore Services
            if (typeof db !== 'undefined' && db) {
                try {
                    const snap1 = await db.collection('services').where('userEmail', '==', cleanEmail).get();
                    snap1.docs.forEach(doc => recovered.push({ id: doc.id, ...doc.data() }));

                    const snap2 = await db.collection('services').where('userEmail', '==', userPrefix).get();
                    snap2.docs.forEach(doc => recovered.push({ id: doc.id, ...doc.data() }));
                } catch(e) {}
            }

            // 3. Deduplicate and Merge
            if (recovered.length > 0) {
                const combined = DB._deduplicateUnified([...(this.services || []), ...recovered]);
                this.services = combined;
                try {
                    localStorage.setItem('cached_services_' + cleanEmail, JSON.stringify(combined));
                } catch(e){}
                showToast(`✅ ¡Se recuperaron ${combined.length} guardias en tu agenda!`);
                if (window.router && window.router.initialized) window.router.handleRoute();
            } else if (!isSilent) {
                showToast("⚠️ No se encontraron guardias para " + cleanEmail);
            }
        } catch(e) {
            console.error("Error recuperando guardias:", e);
        }
    },

    async shareApp() {
        const shareData = {
            title: 'Adicionales Santa Fe',
            text: '👮‍♂️ Adicionales Santa Fe: App para organizar tus guardias, calcular tus adicionales al instante y prepararte con el Simulador de Ascenso ISEP.',
            url: 'https://adicionalessantafe.com.ar/'
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
                showToast("¡Gracias por compartir!");
            } else {
                const text = `${shareData.text}\n👉 ${shareData.url}`;
                window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
            }
        } catch (e) {
            console.error("Share error:", e);
        }
    },

    async installApp() {
        if (!this.deferredPrompt) return;
        this.deferredPrompt.prompt();
        const { outcome } = await this.deferredPrompt.userChoice;
        console.log(`User response to install prompt: ${outcome}`);
        this.deferredPrompt = null;
        document.getElementById('install-banner')?.classList.add('hidden');
    },

    toggleDebug() {
        const el = document.getElementById('debug-console-container');
        if (el) el.classList.toggle('hidden');
    },

    async forceUpdate() {
        if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            for (let registration of registrations) {
                await registration.unregister();
            }
            window.location.reload(true);
        } else {
            window.location.reload(true);
        }
    },

    init() {
        console.log("App v535.2.0-FINAL - Standard Deployment");

        // Apply saved theme ASAP
        this.initTheme();

        // Fetch dynamic holidays from Supabase (Improvement #1)
        this.fetchHolidays();
        this.fetchGlobalConfig();

        document.body.insertAdjacentHTML('beforeend', renderOfflineBanner());
        document.body.insertAdjacentHTML('beforeend', renderInstallBanner());

        // iOS Specific Prompt logic
        if (window.isIOS() && !window.isInStandaloneMode()) {
            setTimeout(() => {
                const existing = document.getElementById('ios-install-banner');
                if (!existing) {
                    document.body.insertAdjacentHTML('beforeend', renderIOSInstallPrompt());
                }
            }, 4000);
        }

        setTimeout(() => showAnnouncementModal(), 2000);

        return new Promise((resolve) => {
            let resolved = false;
            let safetyTimeout;

            const finishResolve = () => {
                if (!resolved) {
                    resolved = true;
                    if (safetyTimeout) clearTimeout(safetyTimeout);
                    resolve();
                }
            };

            safetyTimeout = setTimeout(() => {
                console.warn("⚠️ store.init auth observer timed out (10s fallback)");
                this.authInitialized = true;
                finishResolve();
                if (window.router && window.router.initialized) router.handleRoute();
            }, 10000);

            if (typeof auth === 'undefined' || !auth) {
                console.warn("⚠️ Firebase Auth is not available. Skipping Firebase auth observer.");
                this.authInitialized = true;
                finishResolve();
                if (window.router && window.router.initialized) router.handleRoute();
                return;
            }

            // Completar inicio de sesión por Email Link (Passwordless) si corresponde
            try {
                if (typeof auth.isSignInWithEmailLink === 'function' && auth.isSignInWithEmailLink(window.location.href)) {
                    let emailForSignIn = localStorage.getItem('emailForSignIn');
                    if (!emailForSignIn) {
                        emailForSignIn = window.prompt('Confirmá tu email para completar el ingreso:');
                    }
                    if (emailForSignIn) {
                        auth.signInWithEmailLink(emailForSignIn.trim().toLowerCase(), window.location.href)
                            .then(() => {
                                try { localStorage.removeItem('emailForSignIn'); } catch(e) {}
                                if (window.history && window.history.replaceState) {
                                    window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
                                }
                                showToast("✅ ¡Sesión iniciada con enlace seguro!");
                            })
                            .catch((err) => console.warn("Email link completion error:", err));
                    }
                }
            } catch(e) {}

            auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
                .catch((e) => console.error("Persistence Error:", e))
                .then(async () => {
                    try {
                        const redirectResult = await auth.getRedirectResult();
                        if (redirectResult && redirectResult.user) {
                            console.log("✅ Google Auth Redirect Successful:", redirectResult.user.email);
                            this._applyAuthenticatedUser(redirectResult.user);
                        }
                    } catch(err) {
                        console.warn("Redirect result notice:", err);
                    }
                    this.unsub = auth.onAuthStateChanged(async user => {
                        if (user) {
                            console.log("🔐 User Logged In:", user.email);
                            this._applyAuthenticatedUser(user);
                            finishResolve();
                            if (window.router && window.router.initialized) router.handleRoute();

                            // 2. ASYNCHRONOUS DATABASE SYNC
                            try {
                                const lowerEmail = (user.email || '').toLowerCase().trim();
                                const dbUser = await DB.getUser(user.email);
                                if (dbUser) {
                                    this.user = {
                                        ...this.user,
                                        ...dbUser,
                                        serviceConfig: { ...this.user.serviceConfig, ...(dbUser.serviceConfig || {}) },
                                        notificationSettings: { ...this.user.notificationSettings, ...(dbUser.notificationSettings || {}) }
                                    };
                                    if (this.user.name === 'undefined' || !this.user.name) {
                                        this.user.name = user.displayName || user.email.split('@')[0];
                                    }
                                    if (this.user.avatar === 'undefined' || !this.user.avatar || this.user.avatar.includes('ui-avatars.com')) {
                                        if (user.photoURL) this.user.avatar = user.photoURL;
                                    }
                                }

                                try { localStorage.setItem('cached_profile_' + lowerEmail, JSON.stringify(this.user)); } catch(e){}

                                if (this.user.status === 'suspended') {
                                    showToast("❌ Tu cuenta ha sido suspendida por un administrador.", 8000);
                                    this.logout();
                                    return;
                                }

                                this.serviceConfig = this.user.serviceConfig;
                                this.notificationSettings = this.user.notificationSettings;
                                console.log("✅ User data synchronized:", this.user.email);
                                DB.saveUser(this.user).catch(e => console.warn("Save user bg warning:", e));
                                DB.touchUserActivity(this.user.email).catch(() => {});

                                this.authInitialized = true;
                                finishResolve();
                                let lastServicesSignature = '';
                                this.unsubscribeServices = DB.subscribeToServices(services => {
                                    const signature = services.map(s => s.id + '_' + (s.updatedAt || s.date || '')).join(',');
                                    const hasChanged = signature !== lastServicesSignature;
                                    this.services = services;
                                    if (this.checkNotifications) this.checkNotifications();
                                    this.scheduleShiftAlarms(); // Schedule push notifications for upcoming shifts
                                    if (hasChanged && this.authInitialized && window.router && window.router.initialized) {
                                        lastServicesSignature = signature;
                                        router.handleRoute();
                                    }
                                });

                                this.unsubscribeAds = DB.subscribeToAds(ads => {
                                    this.ads = ads;
                                });

                                if (this.isAdmin()) {
                                    this.unsubscribeUsers = DB.subscribeToUsers(users => {
                                        this.allUsers = users;
                                    });
                                }

                                this.unsubscribeAnnouncements = DB.subscribeToAnnouncements(announcement => {
                                    this.latestAnnouncement = announcement;
                                    if (typeof renderGlobalAnnouncement === 'function') {
                                        renderGlobalAnnouncement();
                                    }
                                });

                                let lastExpensesSignature = '';
                                this.unsubscribeExpenses = DB.subscribeToExpenses(expenses => {
                                    const signature = expenses.map(e => e.id + '_' + (e.amount || '')).join(',');
                                    const hasChanged = signature !== lastExpensesSignature;
                                    this.expenses = expenses;
                                    if (hasChanged && window.location.hash === '#financial' && window.router && window.router.initialized) {
                                        lastExpensesSignature = signature;
                                        router.handleRoute();
                                    }
                                });

                                if (this.checkNotifications) {
                                    if (this.notifInterval) clearInterval(this.notifInterval);
                                    this.notifInterval = setInterval(() => this.checkNotifications(), 60000);
                                }

                                // Ocultar banner de actualización ya que el usuario ingresó correctamente
                                localStorage.setItem('banner_v534.9_dismissed', 'true');
                                document.getElementById('update-banner')?.remove();

                                // Trigger onboarding for new users (Mejora 4)
                                setTimeout(() => { if (typeof showOnboarding === 'function') showOnboarding(); }, 1500);

                                // Welcome back re-engagement for users returning after outage
                                setTimeout(() => { if (typeof showWelcomeBackModal === 'function') showWelcomeBackModal(); }, 2500);

                                // Trigger survey / rating banner (Cartel publicitario para opinar)
                                setTimeout(() => { if (typeof showSurveyBanner === 'function') showSurveyBanner(); }, 6000);

                            } catch (error) {
                                console.error("❌ Initialization Error:", error.code || error.message);
                                if (!this.user) {
                                    this.user = {
                                        email: user.email,
                                        role: 'user',
                                        serviceConfig: this.serviceConfig,
                                        notificationSettings: { enabled: false, leadTime: 60 },
                                        name: user.displayName || user.email.split('@')[0],
                                        avatar: user.photoURL || `https://ui-avatars.com/api/?background=0D8ABC&color=fff&name=${user.email}`
                                    };
                                }
                                this.authInitialized = true;
                                finishResolve();
                                if (window.router && window.router.initialized) router.handleRoute();
                            }
                        } else {
                            console.log("👋 User Logged Out");
                            this.user = null;
                            this.services = [];
                            if (this.unsubscribeServices) this.unsubscribeServices();
                            if (this.unsubscribeUsers) this.unsubscribeUsers();
                            if (this.unsubscribeExpenses) this.unsubscribeExpenses();
                            if (this.notifInterval) clearInterval(this.notifInterval);
                            this.authInitialized = true;
                            finishResolve();
                            if (window.router && window.router.initialized) router.handleRoute();
                        }
                    });
                });
        });
    },

    exportData() {
        const headers = ['Fecha', 'Tipo/Categoria', 'Lugar/Descripcion', 'Ingreso', 'Egreso', 'Estado'];
        
        // Map Services (Income)
        const serviceRows = this.services.map(s => [
            s.date, `Servicio ${s.type}`, `"${s.location}"`, s.total, '', s.status
        ]);

        // Map Expenses (and Incomes as Income)
        const expenseRows = this.expenses.map(e => {
            const isIncome = ['Sueldo', 'Cobro Adicionales', 'Otros Ingresos'].includes(e.category);
            return [
                e.date, e.category, `"${e.description || '-'}"`, isIncome ? e.amount : '', isIncome ? '' : e.amount, '-'
            ];
        });


        // Combine and sort by date descending
        const allRows = [...serviceRows, ...expenseRows].sort((a, b) => new Date(b[0]) - new Date(a[0]));

        const csvContent = [headers.join(','), ...allRows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'mis_finanzas_sf.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast("Exportando CSV Financiero...");
    },

    // Improvement #3: Advanced PDF Export
    exportToPDF() {
        if (!this.services || this.services.length === 0) {
            showToast("⚠️ No hay servicios para exportar.");
            return;
        }

        showToast("⏳ Generando PDF Profesional...");

        // Usar los datos del reporte que acabamos de ordenar (descendente)
        const sortedServices = [...this.services].sort((a, b) => new Date(b.date) - new Date(a.date));

        // Sum total amount
        const grandTotal = sortedServices.reduce((acc, s) => acc + (parseFloat(s.total) || 0), 0);
        const userName = this.user?.name || this.user?.displayName || 'Usuario';

        // Estructura del Documento Oculto
        const tempContainer = document.createElement('div');
        tempContainer.id = 'pdf-export-container';
        // Estilos ultra limpios específicos para A4
        tempContainer.innerHTML = `
            <div style="padding: 40px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; background: white;">
                <div style="border-bottom: 2px solid #0d59f2; padding-bottom: 15px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-end;">
                    <div>
                        <h1 style="color: #0d59f2; font-size: 24px; margin: 0; font-weight: 800;">Adicionales Santa Fe</h1>
                        <p style="margin: 5px 0 0 0; color: #666; font-size: 12px;">Resumen Oficial de Servicios Prestados</p>
                    </div>
                    <div style="text-align: right; font-size: 12px; color: #555;">
                        <p style="margin: 0; font-weight: bold;">AGENTE: ${userName.toUpperCase()}</p>
                        <p style="margin: 2px 0 0 0;">FECHA EMISIÓN: ${new Date().toLocaleDateString('es-AR')}</p>
                    </div>
                </div>

                <div style="margin-bottom: 20px; background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
                    <p style="margin: 0; font-size: 14px; font-weight: bold; color: #0f172a;">TOTAL ACUMULADO: $${grandTotal.toLocaleString('es-AR')}</p>
                    <p style="margin: 5px 0 0 0; font-size: 12px; color: #64748b;">TOTAL SERVICIOS: ${sortedServices.length}</p>
                </div>

                <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
                    <thead>
                        <tr style="background-color: #f1f5f9; text-align: left;">
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 12%;">FECHA</th>
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 15%;">TIPO / CLASE</th>
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 33%;">LUGAR (OBJETIVO)</th>
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 15%;">HORARIO / HS</th>
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 15%; text-align: right;">IMPORTE</th>
                            <th style="padding: 8px; border-bottom: 2px solid #cbd5e1; width: 10%; text-align: center;">ESTADO</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedServices.map((s, idx) => `
                            <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}">
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${s.date.split('-').reverse().join('/')}</td>
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: ${s.type === 'Public' ? '#0d59f2' : '#f59e0b'};">
                                    ${s.type === 'Public' ? 'PÚB.' : (s.type === 'Private' ? 'PRIV.' : 'OSP.')} <span style="font-weight: normal; color: #64748b;">${s.subType ? s.subType.substring(0, 3).toUpperCase() : ''}</span>
                                </td>
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${s.location.substring(0, 35)}${s.location.length > 35 ? '...' : ''}</td>
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">${s.startTime || '--'} a ${s.endTime || '--'} (${s.hours}h)</td>
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold;">$${parseFloat(s.total).toLocaleString('es-AR')}</td>
                                <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">
                                    ${s.status === 'paid' ? '<span style="color: #10b981;">PAGADO</span>' : '<span style="color: #f59e0b;">PDT</span>'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div style="margin-top: 30px; text-align: center; font-size: 9px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px;">
                    Generado automáticamente por la App Adicionales Santa Fe. Este documento tiene valor exclusivamente informativo.
                </div>
            </div>
        `;

        document.body.appendChild(tempContainer);

        // html2pdf Opciones
        const opt = {
            margin: 0,
            filename: `Resumen_Adicionales_${userName.replace(/ /g, '_')}_${new Date().getFullYear()}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
        };

        // Generar (carga html2pdf bajo demanda si aún no fue cargado)
        const runPdfExport = () => {
            html2pdf().set(opt).from(tempContainer).save().then(() => {
                document.body.removeChild(tempContainer);
                showToast("✅ PDF Exportado con Éxito");
            }).catch(err => {
                console.error("PDF Generate error:", err);
                document.body.removeChild(tempContainer);
                showToast("❌ Hubo un error al generar el PDF");
            });
        };

        if (typeof html2pdf === 'undefined' && typeof window._loadScriptsOnce === 'function') {
            window._loadScriptsOnce(['https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'])
                .then(runPdfExport)
                .catch(err => {
                    console.error("PDF Lib load error:", err);
                    document.body.removeChild(tempContainer);
                    showToast("❌ No se pudo cargar el generador de PDF");
                });
        } else {
            runPdfExport();
        }
    },

    async addExpense(category, amount, description) {
        const tempId = 'temp-' + Date.now();
        try {
            this.expenses.unshift({
                id: tempId,
                category,
                amount: parseFloat(amount),
                description: description || '',
                date: this.getLocalDateString(),
                timestamp: new Date().toISOString()
            });
            if (window.location.hash === '#financial') router.handleRoute();

            await DB.addExpense({
                category,
                amount: parseFloat(amount),
                description: description || '',
                date: this.getLocalDateString()
            });
            showToast(`Gasto de $${parseFloat(amount).toLocaleString('es-AR')} agregado`);
            return true;
        } catch (e) {
            showToast("Error al guardar gasto");
            console.error(e);
            this.expenses = this.expenses.filter(e => e.id !== tempId);
            if (window.location.hash === '#financial') router.handleRoute();
            return false;
        }
    },

    async deleteExpense(id) {
        try {
            await DB.deleteExpense(id);
            showToast("Gasto eliminado");
        } catch (e) {
            showToast("Error al eliminar gasto");
            console.error(e);
        }
    },

    getFormattedDate(dateStr) {
        if (!dateStr) return '';
        const [year, month, day] = dateStr.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        const options = { weekday: 'short', day: 'numeric', month: 'short' };
        return date.toLocaleDateString('es-ES', options);
    },

    getLocalDateString(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    // Fetches holidays from Supabase DB to avoid app updates just for calendar changes
    async fetchHolidays() {
        if (typeof DB !== 'undefined' && DB.getHolidays) {
            const remoteHolidays = await DB.getHolidays();
            if (remoteHolidays && remoteHolidays.length > 0) {
                this.holidays2026 = remoteHolidays;
                console.log("📅 Feriados dinámicos cargados exitosamente desde la nube.");
            } else {
                console.log("📅 Feriados dinámicos no encontrados, usando calendario local (fallback).");
            }
        }
    },

    async fetchGlobalConfig() {
        if (!this.isAdmin()) return;
        if (typeof DB !== 'undefined' && DB.getGlobalSetting) {
            const key = await DB.getGlobalSetting('geminiApiKey');
            if (key) {
                window.globalSystemConfig = window.globalSystemConfig || {};
                window.globalSystemConfig.geminiApiKey = key;
                console.log("ℹ️ Clave global de Gemini AI cargada (Admin).");
            }
        }
    },

    // Feriados Nacionales Argentina 2025 y 2026 — Incluye traslados oficiales (Fallback local)
    holidays2026: [
        // 2025
        '2025-01-01', // Ano Nuevo
        '2025-03-03', '2025-03-04', // Carnaval
        '2025-03-24', // Dia de la Memoria
        '2025-04-02', // Malvinas
        '2025-04-18', // Viernes Santo
        '2025-05-01', // Trabajador
        '2025-05-25', // Revolucion de Mayo
        '2025-06-16', // Paso a la Inmortalidad de Guemes (lunes)
        '2025-06-20', // Belgrano
        '2025-07-09', // Independencia
        '2025-08-18', // San Martin (lunes en lugar del 17)
        '2025-10-12', // Diversidad Cultural
        '2025-11-20', // Soberania
        '2025-11-21', // puente por elecciones
        '2025-12-08', // Virgen
        '2025-12-25', // Navidad
        // 2026
        '2026-01-01', // Ano Nuevo
        '2026-02-16', '2026-02-17', // Carnaval
        '2026-03-24', // Memoria
        '2026-04-02', // Malvinas
        '2026-04-03', // Viernes Santo
        '2026-05-01', // Trabajador
        '2026-05-25', // Revolucion de Mayo
        '2026-06-15', // Guemes
        '2026-06-20', // Belgrano
        '2026-07-09', // Independencia
        '2026-08-17', // San Martin
        '2026-10-12', // Diversidad Cultural
        '2026-11-20', // Soberania
        '2026-12-08', // Virgen
        '2026-12-25', // Navidad
    ],

    calculateHoursSplit(dateStr, startStr, endStr) {
        if (!dateStr || !startStr || !endStr) return { ord: 0, ext: 0 };

        const [y, m, d] = dateStr.split('-').map(Number);
        const start = new Date(y, m - 1, d, ...startStr.split(':').map(Number));
        let end = new Date(y, m - 1, d, ...endStr.split(':').map(Number));

        if (end < start) {
            end.setDate(end.getDate() + 1);
        }

        let ord = 0;
        let ext = 0;

        // Iterate by 30 minute chunks for precision
        let current = new Date(start);
        const step = 30 * 60 * 1000; // 30 mins

        while (current < end) {
            const next = new Date(current.getTime() + step);
            const actualEnd = next > end ? end : next;
            const chunkHours = (actualEnd - current) / (1000 * 60 * 60);

            const day = current.getDay(); // 0: Dom, 6: Sáb
            const hour = current.getHours();
            const minute = current.getMinutes();
            const timeVal = hour + (minute / 60);

            const currentDateStr = this.getLocalDateString(current);
            const isHoliday = this.holidays2026.includes(currentDateStr);

            let isExtra = false;

            // --- LÓGICA DE EXTRAORDINARIA ---

            // 1. Feriados (Todo el día hasta las 06:00 del día hábil siguiente)
            // Nota: Si es hoy feriado, es Extra. Si es mañana temprano (antes de las 6) Y hoy fue feriado, es Extra.
            const prevDay = new Date(current.getTime() - 24 * 60 * 60 * 1000);
            const wasHoliday = this.holidays2026.includes(this.getLocalDateString(prevDay));

            if (isHoliday) {
                isExtra = true;
            } else if (wasHoliday && timeVal < 6) {
                isExtra = true;
            }
            // 2. Fines de semana (Sáb 12:00 a Lun 06:00)
            else if ((day === 6 && timeVal >= 12) || (day === 0) || (day === 1 && timeVal < 6)) {
                isExtra = true;
            }
            // 3. Horario Nocturno (22:00 a 06:00 de Lun a Vie)
            else if (timeVal >= 22 || timeVal < 6) {
                isExtra = true;
            }

            if (isExtra) ext += chunkHours;
            else ord += chunkHours;

            current = next;
        }

        return { ord, ext };
    },

    // --- THEME: Dark / Light Mode ---
    initTheme() {
        const saved = localStorage.getItem('app_theme') || 'dark';
        const root = document.documentElement;
        if (saved === 'light') {
            root.classList.remove('dark');
        } else {
            root.classList.add('dark');
        }
    },

    toggleTheme() {
        const root = document.documentElement;
        const isDark = root.classList.contains('dark');
        if (isDark) {
            root.classList.remove('dark');
            localStorage.setItem('app_theme', 'light');
            showToast('☀️ Modo Claro activado');
        } else {
            root.classList.add('dark');
            localStorage.setItem('app_theme', 'dark');
            showToast('🌙 Modo Oscuro activado');
        }
        // Re-render current view to update theme-dependent UI
        if (router && router.currentRoute) router.handleRoute();
    },

    // --- CALENDAR SYNC & EXPORT (.ICS / Google Calendar) ---
    exportShiftsToICS() {
        if (!this.services || this.services.length === 0) {
            showToast("⚠️ No hay servicios registrados para exportar");
            return;
        }

        const escapeICS = (str) => (str || '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
        const formatICSDate = (dateStr, timeStr) => {
            const [y, m, d] = (dateStr || '').split('-').map(Number);
            const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
            const dt = new Date(y, m - 1, d, hh, mm, 0);
            return dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        };

        const nowStamp = formatICSDate(new Date().toISOString().slice(0, 10), '00:00');
        let ics = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Adicionales Santa Fe//Servicios Policiales//ES',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH'
        ];

        this.services.forEach(s => {
            if (!s.date) return;
            const startFmt = formatICSDate(s.date, s.startTime || s.time || '08:00');
            const endFmt = formatICSDate(s.date, s.endTime || '14:00');
            const typeLabel = s.type === 'Public' ? 'Público' : s.type === 'Private' ? 'Privado' : (s.type || 'Adicional');
            const summary = `Guardia Policial: ${typeLabel} (${s.hours || 0}hs)`;
            const desc = `Servicio de Policía Adicional Santa Fe\\nLugar: ${s.location || 'Asignado'}\\nHorario: ${s.startTime || '00:00'} - ${s.endTime || '00:00'}\\nPago estimado: $${(s.total || 0).toLocaleString()}`;
            
            ics.push(
                'BEGIN:VEVENT',
                `UID:shift-${s.id || s.date + Math.random()}@adicionalessantafe.com`,
                `DTSTAMP:${nowStamp}`,
                `DTSTART:${startFmt}`,
                `DTEND:${endFmt}`,
                `SUMMARY:${escapeICS(summary)}`,
                `DESCRIPTION:${escapeICS(desc)}`,
                `LOCATION:${escapeICS(s.location || 'Santa Fe')}`,
                'STATUS:CONFIRMED',
                'BEGIN:VALARM',
                'TRIGGER:-PT60M',
                'ACTION:DISPLAY',
                'DESCRIPTION:Recordatorio de Servicio Adicional en 60 minutos',
                'END:VALARM',
                'END:VEVENT'
            );
        });

        ics.push('END:VCALENDAR');
        const blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Guardias_Policiales_${new Date().toISOString().slice(0, 7)}.ics`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("📅 Calendario descargado. Abrilo para sincronizar en tu celular");
    },

    openInGoogleCalendar(service) {
        if (!service || !service.date) return;
        const [y, m, d] = service.date.split('-');
        const [sh, sm] = (service.startTime || service.time || '08:00').split(':');
        const [eh, em] = (service.endTime || '14:00').split(':');
        const dtStart = `${y}${m}${d}T${sh}${sm}00`;
        const dtEnd = `${y}${m}${d}T${eh}${em}00`;
        const title = encodeURIComponent(`Guardia Policial: ${service.type || 'Adicional'} (${service.hours || 0}hs)`);
        const details = encodeURIComponent(`Servicio de Policía Adicional Santa Fe\nLugar: ${service.location || 'Asignado'}\nPago Estimado: $${(service.total || 0).toLocaleString()}`);
        const location = encodeURIComponent(service.location || 'Santa Fe');
        const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dtStart}/${dtEnd}&details=${details}&location=${location}`;
        window.open(url, '_blank');
    },

    // --- RETENTION & NOTIFICATION CHECKS ---
    checkNotifications() {
        if (window.RetentionNotifications && typeof window.RetentionNotifications.runRetentionChecks === 'function') {
            window.RetentionNotifications.runRetentionChecks();
        }
    },

    // --- SHIFT ALARMS: Schedule push notifications for upcoming shifts ---
    scheduleShiftAlarms() {
        this.checkNotifications();
        if (!this.notificationSettings?.enabled) return;
        if (Notification.permission !== 'granted') return;

        // Clear previous timers
        if (this._alarmTimers) this._alarmTimers.forEach(t => clearTimeout(t));
        this._alarmTimers = [];

        const leadMs = (this.notificationSettings.leadTime || 60) * 60 * 1000;
        const now = Date.now();

        this.services.forEach(service => {
            if (!service.date || !service.startTime) return;
            const [hours, minutes] = service.startTime.split(':').map(Number);
            const [y, m, d] = service.date.split('-').map(Number);
            const shiftDate = new Date(y, m - 1, d, hours, minutes, 0, 0);
            const notifyAt = shiftDate.getTime() - leadMs;

            if (notifyAt <= now) return; // Already past

            const delay = notifyAt - now;
            const timer = setTimeout(() => {
                const location = service.location || 'Sin ubicación';
                const timeRange = service.startTime + (service.endTime ? ` - ${service.endTime}` : '');
                const typeMap = { Public: 'Público', Private: 'Privado', OSPES: 'OSPES' };
                const type = typeMap[service.type] || service.type;
                if (Notification.permission === 'granted') {
                    new Notification(`🚨 Adicional en ${this.notificationSettings.leadTime} min`, {
                        body: `📍 ${location}\n🕐 ${timeRange} — ${type}`,
                        icon: './assets/icon-192.png',
                        badge: './assets/icon-192.png',
                        vibrate: [200, 100, 200],
                        tag: 'shift-alarm-' + service.id,
                        renotify: false
                    });
                }
            }, delay);

            this._alarmTimers.push(timer);
        });

        const count = this._alarmTimers.length;
        if (count > 0) console.log(`⏰ ${count} alarma(s) programada(s)`);
    },

    // --- GAMIFICATION: User Rank System ---
    getUserRank() {
        const now = new Date();
        const cm = now.getMonth();
        const cy = now.getFullYear();
        const monthHours = this.services
            .filter(s => {
                if (!s.date) return false;
                const d = new Date(s.date + 'T00:00:00');
                return d.getMonth() === cm && d.getFullYear() === cy;
            })
            .reduce((sum, s) => sum + (parseFloat(s.hours) || 0), 0);

        const ranks = [
            { name: 'Cadete', icon: '🥉', min: 0, max: 20 },
            { name: 'Oficial de Bronce', icon: '🥈', min: 21, max: 60 },
            { name: 'Centinela de Plata', icon: '⭐', min: 61, max: 120 },
            { name: 'Centinela de Oro', icon: '🏆', min: 121, max: Infinity }
        ];

        let current = ranks[0];
        for (const r of ranks) {
            if (monthHours >= r.min) current = r;
        }

        const nextRank = ranks[ranks.indexOf(current) + 1];
        const hoursToNext = nextRank ? (nextRank.min - monthHours) : 0;

        return { ...current, monthHours, nextRank, hoursToNext };
    },

    getRankProgress() {
        const rank = this.getUserRank();
        if (!rank.nextRank) return 100; // Max rank
        const rangeSize = rank.nextRank.min - rank.min;
        const progress = rank.monthHours - rank.min;
        return Math.min(Math.round((progress / rangeSize) * 100), 100);
    },

    // --- MONTHLY GOAL ---
    setMonthlyGoal(amount) {
        const goal = parseFloat(amount) || 0;
        if (this.user) {
            this.user.monthlyGoal = goal;
            DB.saveUser(this.user).catch(e => console.warn('Goal save error:', e));
        }
        showToast(`🎯 Meta mensual: $${goal.toLocaleString('es-AR')}`);
    },

    getGoalProgress() {
        const goal = (this.user && this.user.monthlyGoal) || 0;
        if (goal <= 0) return { goal: 0, earned: 0, percent: 0 };
        const now = new Date();
        const earned = this.services
            .filter(s => {
                if (!s.date) return false;
                const d = new Date(s.date + 'T00:00:00');
                return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
            })
            .reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0);
        return { goal, earned, percent: Math.min(Math.round((earned / goal) * 100), 100) };
    },

    // --- SHARE CARD ---
    async generateShareCard() {
        const now = new Date();
        const monthName = now.toLocaleString('es-AR', { month: 'long' });
        const userName = this.user?.name || 'Agente';

        const monthServices = this.services.filter(s => {
            if (!s.date) return false;
            const d = new Date(s.date + 'T00:00:00');
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const totalSvcs = monthServices.length;
        const monthHours = monthServices.reduce((sum, s) => sum + (parseFloat(s.hours) || 0), 0);

        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, 600, 400);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 600, 400);

        // Accent bar
        const accentGrad = ctx.createLinearGradient(0, 0, 600, 0);
        accentGrad.addColorStop(0, '#0d59f2');
        accentGrad.addColorStop(1, '#3b82f6');
        ctx.fillStyle = accentGrad;
        ctx.fillRect(0, 0, 600, 6);

        // Brand
        ctx.fillStyle = '#0d59f2';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillText('ADICIONALES SANTA FE', 40, 50);

        // Month
        ctx.fillStyle = '#64748b';
        ctx.font = '13px Inter, sans-serif';
        ctx.fillText(`Resumen de ${monthName.toUpperCase()} ${now.getFullYear()}`, 40, 75);

        // User
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px Inter, sans-serif';
        ctx.fillText(userName.toUpperCase(), 40, 130);

        // Subtitle (sin insignias ni rangos)
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillText('CONTROL MENSUAL DE SERVICIOS ADICIONALES', 40, 185);

        // Stats
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px Inter, sans-serif';
        ctx.fillText('HORAS TRABAJADAS', 40, 260);
        ctx.fillText('SERVICIOS CUMPLIDOS', 320, 260);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 36px Inter, sans-serif';
        ctx.fillText(`${monthHours.toFixed(1)}h`, 40, 300);
        ctx.fillText(`${totalSvcs}`, 320, 300);

        // Footer
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 355, 600, 45);
        ctx.fillStyle = '#64748b';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Generado con la App Adicionales Santa Fe • adicionales-sf.app', 40, 382);

        try {
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            const file = new File([blob], 'mi_resumen_adicionales.png', { type: 'image/png' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Mi Resumen - Adicionales Santa Fe',
                    text: `Resumen de ${monthName} en Adicionales Santa Fe: ${monthHours.toFixed(1)} horas en ${totalSvcs} servicio(s).`,
                    files: [file]
                });
                showToast('✅ ¡Tarjeta compartida!');
            } else {
                // Fallback: download
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'mi_resumen_adicionales.png';
                a.click();
                URL.revokeObjectURL(url);
                showToast('📥 Imagen descargada');
            }
        } catch (e) {
            console.error('Share card error:', e);
            showToast('Error al compartir');
        }
    },

    getAnnualSummary(targetYear) {
        const now = new Date();
        const parsedTarget = targetYear !== undefined && targetYear !== null ? parseInt(targetYear, 10) : NaN;
        const year = !isNaN(parsedTarget) ? parsedTarget : ((now.getMonth() === 0 && now.getDate() <= 10) ? now.getFullYear() - 1 : now.getFullYear());
        const mNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

        const parseServiceDate = (raw) => {
            if (!raw || typeof raw !== 'string') return null;
            if (raw.includes('-')) {
                const parts = raw.split('-');
                const y = parseInt(parts[0], 10);
                const m = parseInt(parts[1], 10) - 1;
                if (!isNaN(y) && !isNaN(m) && m >= 0 && m <= 11) return { y, m };
            } else if (raw.includes('/')) {
                const parts = raw.split('/');
                const m = parseInt(parts[1], 10) - 1;
                const y = parseInt(parts[2], 10);
                if (!isNaN(y) && !isNaN(m) && m >= 0 && m <= 11) return { y, m };
            }
            return null;
        };

        const yearServices = (this.services || []).filter(s => {
            const parsed = parseServiceDate(s && s.date);
            return parsed && parsed.y === year;
        });

        let totalHours = 0;
        let totalEarnings = 0;
        let paidEarnings = 0;
        let pendingEarnings = 0;
        const byMonth = Array(12).fill(0).map(() => ({ count: 0, hours: 0, earnings: 0 }));
        const locationCounts = {};
        const typeCounts = {};

        yearServices.forEach(s => {
            const hrs = parseFloat(s.hours) || 0;
            const tot = parseFloat(s.total) || 0;
            totalHours += hrs;
            totalEarnings += tot;
            if (s.status === 'paid' || s.status === 'Pagado') {
                paidEarnings += tot;
            } else {
                pendingEarnings += tot;
            }
            const parsed = parseServiceDate(s.date);
            if (parsed) {
                byMonth[parsed.m].count += 1;
                byMonth[parsed.m].hours += hrs;
                byMonth[parsed.m].earnings += tot;
            }
            const loc = (s.location || '').trim();
            if (loc) locationCounts[loc] = (locationCounts[loc] || 0) + 1;
            const tp = (s.type || '').trim();
            if (tp) typeCounts[tp] = (typeCounts[tp] || 0) + 1;
        });

        let bestMonthIndex = -1;
        let bestMonthEarnings = 0;
        let bestMonthHours = 0;
        byMonth.forEach((mStat, idx) => {
            if (mStat.count > 0 && (bestMonthIndex === -1 || mStat.earnings > bestMonthEarnings || (mStat.earnings === bestMonthEarnings && mStat.hours > bestMonthHours))) {
                bestMonthIndex = idx;
                bestMonthEarnings = mStat.earnings;
                bestMonthHours = mStat.hours;
            }
        });

        const pickTop = (map) => {
            let bestKey = null;
            let bestVal = 0;
            Object.entries(map).forEach(([k, v]) => {
                if (v > bestVal) { bestKey = k; bestVal = v; }
            });
            return bestKey;
        };

        let quizCount = 0;
        try {
            const qHist = JSON.parse(localStorage.getItem('quiz_history') || '[]');
            if (Array.isArray(qHist)) {
                quizCount = qHist.filter(q => {
                    if (!q) return false;
                    if (!q.date && !q.timestamp) return true;
                    const d = new Date(q.date || q.timestamp);
                    return isNaN(d.getTime()) || d.getFullYear() === year;
                }).length;
            }
        } catch (e) {}

        return {
            year,
            nextYear: year + 1,
            totalServices: yearServices.length,
            totalHours,
            totalEarnings,
            paidEarnings,
            pendingEarnings,
            bestMonthLabel: bestMonthIndex >= 0 ? mNames[bestMonthIndex] : null,
            bestMonthEarnings,
            bestMonthHours,
            topLocation: pickTop(locationCounts),
            topType: pickTop(typeCounts),
            quizCount
        };
    },

    async generateAnnualShareCard(targetYear) {
        const s = this.getAnnualSummary(targetYear);
        const userName = (this.user?.name || 'Oficial').trim();

        try {
            const canvas = document.createElement('canvas');
            canvas.width = 720;
            canvas.height = 920;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas 2D no disponible');

            const drawRoundedRectPath = (x, y, w, h, r) => {
                const rad = Math.min(r, w / 2, h / 2);
                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') {
                    ctx.roundRect(x, y, w, h, rad);
                    return;
                }
                ctx.moveTo(x + rad, y);
                ctx.lineTo(x + w - rad, y);
                ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
                ctx.lineTo(x + w, y + h - rad);
                ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
                ctx.lineTo(x + rad, y + h);
                ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
                ctx.lineTo(x, y + rad);
                ctx.quadraticCurveTo(x, y, x + rad, y);
                ctx.closePath();
            };

            // Background
            const bg = ctx.createLinearGradient(0, 0, 720, 920);
            bg.addColorStop(0, '#090d16');
            bg.addColorStop(0.55, '#0f172a');
            bg.addColorStop(1, '#172554');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 720, 920);

            // Top festive accent bar (gold + blue)
            const topBar = ctx.createLinearGradient(0, 0, 720, 0);
            topBar.addColorStop(0, '#0d59f2');
            topBar.addColorStop(0.5, '#f59e0b');
            topBar.addColorStop(1, '#10b981');
            ctx.fillStyle = topBar;
            ctx.fillRect(0, 0, 720, 8);

            // Subtle celebratory sparkles
            const sparkles = [
                [620, 82, 3, 'rgba(250,204,21,0.55)'],
                [660, 130, 2, 'rgba(255,255,255,0.45)'],
                [590, 140, 2, 'rgba(56,189,248,0.45)'],
                [90, 760, 2.5, 'rgba(250,204,21,0.45)'],
                [650, 740, 3, 'rgba(250,204,21,0.4)']
            ];
            sparkles.forEach(([x, y, r, color]) => {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            });

            // Header
            ctx.fillStyle = '#fbbf24';
            ctx.font = 'bold 16px Inter, sans-serif';
            ctx.fillText(`RESUMEN ANUAL ${s.year} · CIERRE DE AÑO`, 48, 66);

            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 14px Inter, sans-serif';
            ctx.fillText('ADICIONALES SANTA FE', 48, 92);

            // User name
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 34px Inter, sans-serif';
            ctx.fillText(userName.toUpperCase().slice(0, 24), 48, 152);

            ctx.fillStyle = '#94a3b8';
            ctx.font = '16px Inter, sans-serif';
            ctx.fillText(`Tu balance completo de actividad durante ${s.year}`, 48, 184);

            // 2x2 Stat Boxes
            const drawCard = (x, y, w, h, label, value, sub, accent) => {
                ctx.fillStyle = 'rgba(255,255,255,0.06)';
                ctx.strokeStyle = 'rgba(255,255,255,0.12)';
                ctx.lineWidth = 1.5;
                drawRoundedRectPath(x, y, w, h, 22);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = accent;
                ctx.font = 'bold 13px Inter, sans-serif';
                ctx.fillText(label, x + 22, y + 36);

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 34px Inter, sans-serif';
                ctx.fillText(value, x + 22, y + 84);

                ctx.fillStyle = '#94a3b8';
                ctx.font = '13px Inter, sans-serif';
                ctx.fillText(sub, x + 22, y + 114);
            };

            drawCard(48, 226, 298, 140, 'SERVICIOS CUMPLIDOS', `${s.totalServices}`, `En todo el año ${s.year}`, '#60a5fa');
            drawCard(374, 226, 298, 140, 'HORAS TRABAJADAS', `${s.totalHours.toFixed(1)}h`, `${Math.round(s.totalHours / 8)} turnos aprox. de 8h`, '#c084fc');
            drawCard(48, 386, 298, 140, `TOTAL GENERADO ${s.year}`, `$${Math.round(s.totalEarnings).toLocaleString('es-AR')}`, 'Adicionales registrados', '#34d399');
            drawCard(
                374, 386, 298, 140,
                s.bestMonthLabel ? 'MES RÉCORD' : 'SIMULADOR ISEP',
                s.bestMonthLabel ? s.bestMonthLabel.toUpperCase() : `${s.quizCount}`,
                s.bestMonthLabel ? `${s.bestMonthHours.toFixed(0)}h · $${Math.round(s.bestMonthEarnings).toLocaleString('es-AR')}` : 'Exámenes practicados',
                '#fbbf24'
            );

            // Highlights strip
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            drawRoundedRectPath(48, 550, 624, 96, 18);
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 14px Inter, sans-serif';
            ctx.fillText(`DESTINO FRECUENTE: ${(s.topLocation || 'Sin destino asignado').slice(0, 34)}`, 70, 588);
            ctx.fillStyle = '#94a3b8';
            ctx.font = '14px Inter, sans-serif';
            ctx.fillText(`MODALIDAD PRINCIPAL: ${(s.topType || 'General')} · SIMULACROS ISEP: ${s.quizCount}`, 70, 620);

            // Happy New Year Box
            const nyGrad = ctx.createLinearGradient(48, 674, 672, 834);
            nyGrad.addColorStop(0, 'rgba(245,158,11,0.20)');
            nyGrad.addColorStop(1, 'rgba(13,89,242,0.22)');
            ctx.fillStyle = nyGrad;
            ctx.strokeStyle = 'rgba(251,191,36,0.45)';
            ctx.lineWidth = 1.5;
            drawRoundedRectPath(48, 674, 624, 150, 24);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 26px Inter, sans-serif';
            ctx.fillText(`¡FELIZ AÑO NUEVO ${s.nextYear} JUNTOS!`, 74, 728);

            ctx.fillStyle = '#e2e8f0';
            ctx.font = '16px Inter, sans-serif';
            ctx.fillText('Gracias por acompañarnos y confiar cada servicio del año.', 74, 764);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '15px Inter, sans-serif';
            ctx.fillText(`Vamos por un ${s.nextYear} más ordenado, seguro y con más logros.`, 74, 792);

            // Footer
            ctx.fillStyle = '#64748b';
            ctx.font = '12px Inter, sans-serif';
            ctx.fillText('Adicionales Santa Fe · adicionalessantafe.com.ar', 48, 878);

            const filename = `mi_resumen_anual_${s.year}_asf.png`;
            const blob = await new Promise(resolve => {
                if (typeof canvas.toBlob === 'function') {
                    canvas.toBlob(resolve, 'image/png');
                } else {
                    resolve(null);
                }
            });

            if (blob && typeof File === 'function' && navigator.canShare) {
                try {
                    const file = new File([blob], filename, { type: 'image/png' });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            title: `Mi Resumen ${s.year} - Adicionales Santa Fe`,
                            text: `Resumen ${s.year} en Adicionales Santa Fe: ${s.totalServices} servicios y ${s.totalHours.toFixed(1)} horas cumplidas. ¡Feliz Año Nuevo ${s.nextYear}!`,
                            files: [file]
                        });
                        showToast('✅ ¡Resumen anual compartido!');
                        return;
                    }
                } catch (shareErr) {
                    if (shareErr && shareErr.name === 'AbortError') return;
                    console.warn('Share sheet fallback to download:', shareErr);
                }
            }

            const downloadUrl = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (blob) {
                setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
            }
            showToast('📥 Resumen anual descargado');
        } catch (e) {
            console.error('Annual share card error:', e);
            showToast('Error al generar tarjeta anual');
        }
    },

    isAdmin() {
        if (!this.user) return false;
        const lower = (this.user.email || '').toLowerCase().trim();
        if (ADMIN_EMAILS.includes(lower)) return true;
        return this.user.role === 'admin' || this.user.isSuperAdmin === true;
    }
};

window.showSurveyBanner = (force = false) => {
    // Check if already voted or dismissed (ignored if forced)
    if (!force && (localStorage.getItem('survey_rating_submitted') === 'true' || 
        localStorage.getItem('survey_rating_dismissed') === 'true')) {
        return;
    }

    // Only show if user is authenticated
    if (!store.isAuthenticated()) return;

    // Remove existing banner if already in DOM
    const existing = document.getElementById('survey-rating-banner');
    if (existing) existing.remove();

    // Create banner container
    const banner = document.createElement('div');
    banner.id = 'survey-rating-banner';
    banner.className = 'fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 glass-card p-5 rounded-3xl border border-white/10 shadow-2xl z-[150] translate-y-20 opacity-0 transition-all duration-500 ease-out flex flex-col gap-3';
    banner.style.background = 'rgba(15, 23, 42, 0.95)';
    banner.style.backdropFilter = 'blur(16px)';

    banner.innerHTML = `
        <div class="flex justify-between items-start">
            <div class="flex gap-2.5 items-center">
                <div class="size-9 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0">
                    <span class="material-symbols-outlined">reviews</span>
                </div>
                <div>
                    <h4 class="font-bold text-white text-xs leading-none">¿Qué opinás de la App?</h4>
                    <span class="text-[9px] text-primary font-bold uppercase tracking-wider">Tu opinión nos ayuda a mejorar</span>
                </div>
            </div>
            <button onclick="window._dismissSurvey()" class="text-slate-400 hover:text-white transition-colors p-1">
                <span class="material-symbols-outlined text-sm">close</span>
            </button>
        </div>

        <p class="text-[11px] text-slate-400 leading-relaxed">
            Queremos que la aplicación sea tu mejor herramienta en el servicio policial. Calificanos y déjanos tu sugerencia.
        </p>

        <div class="flex justify-center gap-2 py-1.5" id="survey-stars">
            ${[1, 2, 3, 4, 5].map(num => `
                <button type="button" onclick="window._setSurveyRating(${num})" class="text-slate-600 hover:text-amber-400 transition-colors p-1" data-val="${num}">
                    <span class="material-symbols-outlined text-2xl font-fill-0">grade</span>
                </button>
            `).join('')}
        </div>

        <div class="space-y-2 hidden" id="survey-feedback-form">
            <textarea id="survey-comment" class="w-full h-16 bg-white/5 border border-white/10 rounded-xl p-2.5 text-[11px] text-white focus:ring-1 focus:ring-primary outline-none transition-all resize-none" placeholder="¿Alguna sugerencia o mejora para el servicio policial? (Opcional)"></textarea>
            <button onclick="window._submitSurvey()" class="w-full py-2 bg-primary hover:bg-primary-hover text-white text-[11px] font-bold rounded-xl transition-all shadow-md shadow-primary/10">
                Enviar Calificación
            </button>
        </div>
    `;

    document.body.appendChild(banner);

    // Trigger animation
    setTimeout(() => {
        banner.classList.remove('translate-y-20', 'opacity-0');
    }, 100);

    let selectedRating = 0;

    window._setSurveyRating = (rating) => {
        selectedRating = rating;
        const buttons = document.querySelectorAll('#survey-stars button');
        buttons.forEach(btn => {
            const val = parseInt(btn.getAttribute('data-val'));
            const icon = btn.querySelector('.material-symbols-outlined');
            if (val <= rating) {
                btn.className = 'text-amber-400 transition-colors p-1';
                icon.style.fontVariationSettings = "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24";
            } else {
                btn.className = 'text-slate-600 hover:text-amber-400 transition-colors p-1';
                icon.style.fontVariationSettings = "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24";
            }
        });

        // Show comments area and submit button
        document.getElementById('survey-feedback-form').classList.remove('hidden');
    };

    window._submitSurvey = async () => {
        if (selectedRating === 0) return;
        const comment = document.getElementById('survey-comment').value.trim();
        
        // Show loading state
        const submitBtn = document.querySelector('#survey-feedback-form button');
        submitBtn.disabled = true;
        submitBtn.innerText = 'Enviando...';

        try {
            let success = false;
            if (typeof DB !== 'undefined' && DB.addReview) {
                success = await DB.addReview(selectedRating, comment);
            }
            
            if (success) {
                showToast("✨ ¡Gracias por tu opinión! Nos ayuda a crecer.");
                localStorage.setItem('survey_rating_submitted', 'true');
            } else {
                console.warn("Could not save to Supabase. Saving to LocalStorage instead.");
                const localReviews = JSON.parse(localStorage.getItem('local_reviews') || '[]');
                localReviews.push({ rating: selectedRating, comment, timestamp: new Date().toISOString() });
                localStorage.setItem('local_reviews', JSON.stringify(localReviews));
                localStorage.setItem('survey_rating_submitted', 'true');
                showToast("✨ Calificación guardada localmente.");
            }
        } catch (e) {
            console.error("Survey submission failed:", e);
            localStorage.setItem('survey_rating_submitted', 'true');
        }

        // Hide banner
        const element = document.getElementById('survey-rating-banner');
        if (element) {
            element.classList.add('translate-y-20', 'opacity-0');
            setTimeout(() => element.remove(), 500);
        }
    };

    window._dismissSurvey = () => {
        localStorage.setItem('survey_rating_dismissed', 'true');
        const element = document.getElementById('survey-rating-banner');
        if (element) {
            element.classList.add('translate-y-20', 'opacity-0');
            setTimeout(() => element.remove(), 500);
        }
    };
};

var store = window.store;
