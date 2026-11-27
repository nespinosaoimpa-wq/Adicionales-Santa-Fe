/**
 * Adicionales Santa Fe - Agenda & Calendar View
 */

function renderAgenda(container) {
    if (!container) container = document.getElementById('app');

    // State for Calendar View
    if (!store.viewDate) store.viewDate = new Date();

    const year = store.viewDate.getFullYear();
    const month = store.viewDate.getMonth();
    const currentMonthLabel = store.viewDate.toLocaleString('es-ES', { month: 'long', year: 'numeric' });

    const selectedDate = store.selectedDate || store.getLocalDateString();

    // Get services for selected date
    const dayServices = store.services.filter(s => s.date === selectedDate);

    // Find next shift (first service in future)
    const nextShift = store.services
        .filter(s => new Date(s.date + 'T' + (s.time || '00:00')) > new Date())
        .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

    const hasCursosAccess = (typeof window._hasCursosAccess === 'function') && window._hasCursosAccess();
    const hasIsepPro = (typeof _isIsepPro === 'function') && _isIsepPro();

    const html = `
        <!-- Header -->
        <header class="sticky top-0 z-50 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md px-4 pt-6 pb-2.5 border-b border-white/5">
            <div class="flex justify-between items-center max-w-md mx-auto w-full">
                <div class="min-w-0">
                    <h1 class="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">Mi Agenda</h1>
                    <div class="flex items-center gap-1 mt-1">
                        <button id="btn-prev-month" class="size-7 rounded-full bg-slate-800/80 hover:bg-primary/20 text-slate-300 hover:text-primary flex items-center justify-center border border-white/10 active:scale-95 transition-all">
                            <span class="material-symbols-outlined text-base">chevron_left</span>
                        </button>
                        <span class="text-xs font-extrabold text-slate-200 capitalize min-w-[100px] text-center select-none tracking-tight">${currentMonthLabel}</span>
                        <button id="btn-next-month" class="size-7 rounded-full bg-slate-800/80 hover:bg-primary/20 text-slate-300 hover:text-primary flex items-center justify-center border border-white/10 active:scale-95 transition-all">
                            <span class="material-symbols-outlined text-base">chevron_right</span>
                        </button>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <!-- Apoyo voluntario ☕ -->
                    <button onclick="window.showDonationModal()" class="size-9 rounded-2xl bg-amber-500/15 text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition-all flex items-center justify-center border border-amber-500/30 shadow-md active:scale-95" title="Apoyar el proyecto ☕">
                        <span class="material-symbols-outlined text-lg">volunteer_activism</span>
                    </button>
                    <!-- Alertas / Notificaciones -->
                    <button onclick="window.RetentionNotifications ? window.RetentionNotifications.openCenter() : showToast('Sin notificaciones nuevas')" 
                            class="size-9 rounded-2xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 relative active:scale-95 transition-all border border-white/5" 
                            title="Centro de Alertas y Notificaciones">
                        <span class="material-symbols-outlined text-lg">notifications</span>
                        <span id="notif-bell-badge" class="absolute top-1.5 right-1.5 size-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-slate-900 ${(window.RetentionNotifications && window.RetentionNotifications.hasUnread()) ? '' : 'hidden'} animate-pulse"></span>
                    </button>
                    <!-- Logo / Perfil -->
                    <div onclick="router.navigateTo('#profile')" class="hover:scale-105 transition-transform cursor-pointer">
                        ${renderLogo('small')}
                    </div>
                </div>
            </div>
        </header>

        <main class="flex-1 overflow-y-auto px-4 pt-3 space-y-3 pb-32 max-w-md mx-auto w-full">

            <!-- Promos Compactas (Cursos Oficiales + Simulador ISEP) -->
            <div class="space-y-2">
                ${hasCursosAccess ? `
                    <div onclick="router.navigateTo('#cursos')" class="cursor-pointer px-3 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 hover:border-emerald-400/50 active:scale-[0.99] transition-all">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="material-symbols-outlined text-emerald-400 text-base shrink-0">verified</span>
                            <span class="text-[11px] font-bold text-emerald-200 truncate">Repositorio de Cursos Activo · 54 capacitaciones</span>
                        </div>
                        <span class="text-[10px] font-black text-emerald-400 shrink-0 flex items-center gap-0.5">Abrir <span class="material-symbols-outlined text-xs">arrow_forward</span></span>
                    </div>
                ` : `
                    <!-- 🏛️ Tarjeta Compacta Uiverse.io - Repositorio de Cursos ($10.000 Único) -->
                    <div onclick="router.navigateTo('#cursos')" class="card-container uiverse-pricing-card compact cursor-pointer group active:scale-[0.99] transition-all">
                        <div class="card-content">
                            <div class="flex items-center justify-between gap-2.5">
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="text-xs font-black italic text-white drop-shadow-[0_0_6px_rgba(47,124,248,0.55)]">Sumá Puntos en tu Legajo</span>
                                        <span class="px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[8px] font-black uppercase">86 y 62hs · QR</span>
                                    </div>
                                    <p class="text-[10px] text-slate-300 truncate mt-0.5">
                                        Cursos virtuales asincrónicos (links curados) · <strong class="text-white">$10.000</strong> único
                                    </p>
                                </div>
                                <button type="button" onclick="event.stopPropagation(); router.navigateTo('#cursos')" class="card-btn compact-btn shrink-0">
                                    <span>Ver</span>
                                    <span class="material-symbols-outlined text-xs">arrow_forward</span>
                                </button>
                            </div>
                        </div>
                    </div>
                `}

                <!-- 🎓 Simulador ISEP Compacto ($5.000) -->
                ${hasIsepPro ? `
                    <div onclick="router.navigateTo('#academia')" class="cursor-pointer px-3 py-1.5 rounded-2xl bg-blue-950/70 border border-blue-500/30 flex items-center justify-between gap-2 hover:border-blue-400/50 active:scale-[0.99] transition-all">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="material-symbols-outlined text-blue-300 text-base shrink-0">quiz</span>
                            <span class="text-[11px] font-bold text-blue-100 truncate">Simulador ISEP PRO Activo</span>
                        </div>
                        <span class="text-[10px] font-black text-blue-300 shrink-0 flex items-center gap-0.5">Practicar <span class="material-symbols-outlined text-xs">arrow_forward</span></span>
                    </div>
                ` : `
                    <div onclick="router.navigateTo('#academia')" class="cursor-pointer bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 px-3 py-2 rounded-2xl text-white shadow-md flex items-center justify-between gap-2 active:scale-[0.99] transition-all border border-blue-500/30 hover:border-blue-400/60">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="size-8 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
                                <span class="material-symbols-outlined text-lg text-blue-300">quiz</span>
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-1.5">
                                    <h3 class="text-xs font-black leading-tight truncate">Simulador Ascenso ISEP</h3>
                                    <span class="text-[8px] font-black uppercase bg-emerald-950/90 text-emerald-300 px-1.5 py-0.5 rounded-full border border-emerald-400/40 shrink-0">$5.000</span>
                                </div>
                                <p class="text-[10px] text-slate-300 truncate">Examen policial con manuales oficiales 2026</p>
                            </div>
                        </div>
                        <button type="button" class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-[10px] shadow flex items-center gap-1 shrink-0">
                            Ir <span class="material-symbols-outlined text-xs">arrow_forward</span>
                        </button>
                    </div>
                `}
            </div>

            <!-- Next Shift Hero Card -->
            ${nextShift ? `
            <section>
                <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-blue-700 p-4 text-white shadow-xl shadow-primary/20">
                    <div class="flex justify-between items-start mb-2">
                        <div class="space-y-0.5">
                            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/20 backdrop-blur-sm">
                                Siguiente Servicio
                            </span>
                            <h2 class="text-base font-bold">Adicional ${nextShift.type}</h2>
                        </div>
                        <span class="material-symbols-outlined text-white/80 text-xl">alarm</span>
                    </div>
                    <div class="flex items-center gap-3 mb-3">
                        <div class="p-2 bg-white/10 rounded-xl">
                            <span class="material-symbols-outlined text-2xl">timer</span>
                        </div>
                        <div>
                            <p class="text-2xl font-bold tracking-tighter leading-none">${nextShift.hours}h</p>
                            <p class="text-xs opacity-85 mt-0.5">${store.getFormattedDate(nextShift.date)} • ${escapeHTML(nextShift.location)}</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3 border-t border-white/10 pt-2.5">
                        <div>
                            <p class="text-[9px] uppercase font-bold opacity-60">Duración</p>
                            <p class="text-xs font-medium">${nextShift.hours} Horas</p>
                        </div>
                        <div>
                            <p class="text-[9px] uppercase font-bold opacity-60">Pago Estimado</p>
                            <p class="text-xs font-medium">$${(nextShift.total || 0).toLocaleString()}</p>
                        </div>
                    </div>
                </div>
            </section>
            ` : ''}

            <!-- Calendar Section -->
            <section class="space-y-3">
                <div class="flex justify-between items-center">
                    <div class="flex items-center gap-2">
                        <h3 class="font-bold text-lg text-slate-900 dark:text-white">Calendario</h3>
                        <button onclick="store.exportShiftsToICS()" class="size-7 rounded-lg bg-blue-600/15 text-blue-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center border border-blue-500/20 active:scale-95 shadow-sm" title="Sincronizar con Google Calendar (.ICS)">
                            <span class="material-symbols-outlined text-sm">event_available</span>
                        </button>
                        <button onclick="store.shareApp()" class="size-7 rounded-lg bg-primary/15 text-primary hover:bg-primary hover:text-white transition-all flex items-center justify-center border border-primary/20 active:scale-95 shadow-sm" title="Compartir la app">
                            <span class="material-symbols-outlined text-sm">share</span>
                        </button>
                    </div>
                    <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-white/5">
                        <button id="btn-prev-month-grid" class="size-7 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-primary flex items-center justify-center shadow-sm active:scale-95 transition-all">
                            <span class="material-symbols-outlined text-base">chevron_left</span>
                        </button>
                        <button onclick="store.viewDate = new Date(); store.selectedDate = store.getLocalDateString(); renderAgenda(document.getElementById('app'))" class="px-2.5 py-1 text-xs font-bold rounded-lg bg-primary text-white shadow-sm active:scale-95 transition-all">
                            Hoy
                        </button>
                        <button id="btn-next-month-grid" class="size-7 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-primary flex items-center justify-center shadow-sm active:scale-95 transition-all">
                            <span class="material-symbols-outlined text-base">chevron_right</span>
                        </button>
                    </div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-3.5 shadow-sm">
                    <!-- Calendar Grid Header -->
                    <div class="grid grid-cols-7 gap-1 mb-1.5">
                         ${['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'].map(d =>
            `<div class="text-center text-[10px] font-bold text-slate-400 uppercase">${d}</div>`
        ).join('')}
                    </div>
                    <!-- Calendar Grid -->
                    <div class="grid grid-cols-7 gap-y-1.5" id="calendar-grid">
                        ${generateCalendarGrid(year, month, selectedDate)}
                    </div>
                </div>
            </section>

            <!-- Shifts List -->
            <section class="space-y-3">
                <h3 class="font-bold text-lg dark:text-slate-900 dark:text-white">Turnos para el ${store.getFormattedDate(selectedDate)}</h3>
                <div class="space-y-3">
                    ${dayServices.length > 0 ? dayServices.map((s, i) => renderServiceCard(s, i)).join('') :
            `<div class="flex flex-col items-center py-6 text-center animate-slide-up bg-slate-900/40 rounded-2xl p-5 border border-slate-800">
                <div class="size-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <span class="material-symbols-outlined text-2xl text-primary/60">event_busy</span>
                </div>
                <p class="text-sm font-semibold dark:text-slate-900 dark:text-white mb-1">Sin turnos agendados en esta fecha</p>
                <p class="text-xs text-slate-400 mb-3">Podés agregar uno nuevo o restaurar tu historial anterior</p>
                <div class="flex flex-wrap gap-2 justify-center">
                    <button onclick="router.navigateTo('#register')" class="px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-primary/20 active:scale-95 transition-transform">
                        + Registrar Servicio
                    </button>
                    <button onclick="store.recoverUserServicesPrompt()" class="px-4 py-2 bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 text-xs font-bold rounded-xl shadow-sm active:scale-95 transition-transform flex items-center gap-1">
                        <span class="material-symbols-outlined text-sm text-primary">sync</span> Recuperar Guardias
                    </button>
                </div>
            </div>`}
                </div>
            </section>

            <!-- Rank Badge + Goal Bar -->
            <section class="space-y-2.5">
                ${(() => {
            const rank = store.getUserRank();
            const progress = store.getRankProgress();
            const goal = store.getGoalProgress();
            return `
                    <div class="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-white/5">
                        <span class="text-2xl">${rank.icon}</span>
                        <div class="flex-1 min-w-0">
                            <div class="flex justify-between items-center">
                                <p class="text-xs font-bold text-slate-900 dark:text-white truncate">${rank.name}</p>
                                <p class="text-[10px] font-bold text-primary">${rank.monthHours.toFixed(1)}h este mes</p>
                            </div>
                            <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 mt-1.5">
                                <div class="bg-gradient-to-r from-primary to-blue-400 h-1.5 rounded-full transition-all duration-700" style="width: ${progress}%"></div>
                            </div>
                            ${rank.nextRank ? `<p class="text-[9px] text-slate-500 mt-0.5">Faltan ${rank.hoursToNext.toFixed(1)}h para ${rank.nextRank.name} ${rank.nextRank.icon}</p>` : `<p class="text-[9px] text-amber-500 mt-0.5 font-bold">¡Rango máximo alcanzado!</p>`}
                        </div>
                    </div>
                    ${goal.goal > 0 ? `
                    <div class="p-3 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-white/5">
                        <div class="flex justify-between items-center mb-1.5">
                            <p class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">🎯 Meta Mensual</p>
                            <p class="text-[10px] font-bold ${goal.percent >= 100 ? 'text-emerald-500' : 'text-primary'}">${goal.percent}%</p>
                        </div>
                        <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                            <div class="${goal.percent >= 100 ? 'bg-gradient-to-r from-emerald-500 to-green-400' : 'bg-gradient-to-r from-amber-500 to-orange-400'} h-2 rounded-full transition-all duration-700" style="width: ${goal.percent}%"></div>
                        </div>
                        <div class="flex justify-between mt-1">
                            <p class="text-[9px] text-slate-500">$${goal.earned.toLocaleString('es-AR')} ganado</p>
                            <p class="text-[9px] text-slate-500">$${goal.goal.toLocaleString('es-AR')} meta</p>
                        </div>
                    </div>
                    ` : ''}
                    `;
        })()}
            </section>

            <!-- 🔔 Alertas Operativas Opt-In Card (Compacta) -->
            ${window.RetentionNotifications ? window.RetentionNotifications.renderOptInCard() : ''}

            ${renderHomeBenefits()}

            <!-- Ad Banner -->
            ${renderAdBanner()}
        </main>
        
        <!-- Floating Action Button for Registration -->
        <div class="fixed bottom-32 right-6 z-[90]">
            <button onclick="router.navigateTo('#register')" 
                    class="size-14 rounded-2xl bg-primary text-white shadow-2xl shadow-primary/40 flex items-center justify-center active:scale-95 transition-all hover:rotate-90 duration-300 group">
                <span class="material-symbols-outlined text-3xl group-hover:scale-110 transition-transform">add</span>
            </button>
        </div>

        ${renderBottomNav('agenda')}
    `;

    container.innerHTML = html;
    initAds();


    // Attach listeners
    document.querySelectorAll('.calendar-day').forEach(el => {
        el.addEventListener('click', (e) => {
            store.selectedDate = e.currentTarget.dataset.date;
            renderAgenda(container);
        });
    });

    // Safe Month Navigation Handler
    const navigateMonth = (delta) => {
        const d = store.viewDate || new Date();
        const curYear = d.getFullYear();
        const curMonth = d.getMonth();
        store.viewDate = new Date(curYear, curMonth + delta, 1);
        renderAgenda(container);
    };

    // Month Nav Listeners (Header & Grid)
    const prevBtnHeader = document.getElementById('btn-prev-month');
    const nextBtnHeader = document.getElementById('btn-next-month');
    const prevBtnGrid = document.getElementById('btn-prev-month-grid');
    const nextBtnGrid = document.getElementById('btn-next-month-grid');

    if (prevBtnHeader) prevBtnHeader.addEventListener('click', () => navigateMonth(-1));
    if (nextBtnHeader) nextBtnHeader.addEventListener('click', () => navigateMonth(1));
    if (prevBtnGrid) prevBtnGrid.addEventListener('click', () => navigateMonth(-1));
    if (nextBtnGrid) nextBtnGrid.addEventListener('click', () => navigateMonth(1));
}

function generateCalendarGrid(year, month, selectedDate) {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let html = '';

    // Empty slots
    for (let i = 0; i < firstDay; i++) {
        html += `<div class="py-2"></div>`;
    }

    // Days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isSelected = dateStr === selectedDate;
        const hasService = store.services.some(s => s.date === dateStr);
        const isToday = store.getLocalDateString() === dateStr;

        // Colors
        const dayServices = store.services.filter(s => s.date === dateStr);
        let dots = '';
        dayServices.slice(0, 3).forEach(s => {
            const dotColor = s.type === 'Public' ? 'bg-primary' : (s.type === 'Private' ? 'bg-purple-500' : 'bg-amber-500');
            dots += `<div class="size-1 rounded-full ${dotColor}"></div>`;
        });
        if (dayServices.length > 3) {
            dots += `<div class="size-1 rounded-full bg-slate-400"></div>`;
        }

        html += `
            <div class="flex flex-col items-center py-2 relative calendar-day cursor-pointer" data-date="${dateStr}">
                ${isSelected ? `<div class="absolute inset-0 bg-primary/10 rounded-lg border border-primary/20"></div>` : ''}
                <span class="relative z-10 font-bold ${isSelected ? 'text-primary' : (isToday ? 'text-accent-cyan' : 'text-slate-500 dark:text-slate-700 dark:text-slate-300')}">${day}</span>
                <div class="flex gap-0.5 mt-1 relative z-10 h-1">
                    ${dots}
                </div>
            </div>
        `;
    }
    return html;
}

function renderServiceCard(service, index = 0) {
    const isPublic = service.type === 'Public';
    const gradientFrom = isPublic ? 'from-primary' : 'from-purple-500';
    const gradientTo = isPublic ? 'to-blue-400' : 'to-pink-500';
    const textColor = isPublic ? 'text-primary' : 'text-purple-400';
    const bgSoft = isPublic ? 'bg-primary/10' : 'bg-purple-500/10';
    const icon = isPublic ? 'account_balance' : (service.type === 'OSPES' ? 'medical_services' : 'storefront');
    const typeLabel = isPublic ? 'Público' : (service.type === 'Private' ? 'Privado' : (service.type || 'Privado'));


    const timeRange = service.startTime && service.endTime ? `${service.startTime} - ${service.endTime}` : 'Horario no especificado';
    const subType = service.subType || '';

    const today = store.getLocalDateString();
    const isFuture = service.date > today;
    let statusLabel = 'Pendiente';
    let statusColor = 'text-amber-400';
    let statusBg = 'bg-amber-400/10';
    let statusDot = 'bg-amber-400';

    if (service.status === 'paid') {
        statusLabel = 'Liquidado';
        statusColor = 'text-green-400';
        statusBg = 'bg-green-400/10';
        statusDot = 'bg-green-400';
    } else if (isFuture) {
        statusLabel = 'Agendado';
        statusColor = 'text-blue-400';
        statusBg = 'bg-blue-400/10';
        statusDot = 'bg-blue-400';
    }

    return `
        <div onclick="router.navigateTo('#service/${service.id}')" 
             class="service-card animate-slide-up bg-white dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm cursor-pointer relative overflow-hidden"
             style="animation-delay: ${index * 60}ms">
            <!-- Gradient accent top -->
            <div class="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${gradientFrom} ${gradientTo}"></div>
            
            <div class="flex gap-4">
                <div class="${bgSoft} size-12 rounded-xl flex items-center justify-center ${textColor} shrink-0">
                    <span class="material-symbols-outlined">${icon}</span>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="flex justify-between items-start" style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div class="min-w-0">
                            <h4 class="font-bold dark:text-slate-900 dark:text-white leading-tight truncate">${escapeHTML(service.location || 'Sin ubicación')}</h4>
                            <p class="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">${typeLabel} ${subType}</p>
                        </div>
                        <span class="text-sm font-extrabold ${textColor} whitespace-nowrap ml-2">$${(service.total || 0).toLocaleString('es-AR')}</span>
                    </div>
                    
                    <div class="flex items-center gap-3 mt-2.5">
                        <div class="flex items-center gap-1">
                            <span class="material-symbols-outlined text-[14px] text-slate-400">schedule</span>
                            <span class="text-[10px] text-slate-500 dark:text-slate-400 font-medium">${timeRange}</span>
                        </div>
                        <span class="size-0.5 rounded-full bg-slate-500"></span>
                        <div class="flex items-center gap-1">
                            <span class="material-symbols-outlined text-[14px] text-slate-400">timer</span>
                            <span class="text-[10px] text-slate-500 font-medium">${service.hours}h</span>
                        </div>
                        <div class="flex items-center gap-1.5 px-2 py-0.5 rounded-full ${statusBg}">
                            <span class="size-1.5 rounded-full ${statusDot} animate-pulse"></span>
                            <span class="text-[10px] ${statusColor} font-bold uppercase tracking-tighter">${statusLabel}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}
