/**
 * Supabase Client Stub (Firestore es la única fuente de verdad en el cliente).
 * Mantiene compatibilidad sin realizar peticiones HTTP ni cargar el SDK externo.
 */
(function() {
    const emptyResult = { data: null, error: null };
    const noopPromise = Promise.resolve(emptyResult);

    const queryStub = {
        select() { return queryStub; },
        insert() { return queryStub; },
        update() { return queryStub; },
        upsert() { return queryStub; },
        delete() { return queryStub; },
        eq() { return queryStub; },
        ilike() { return queryStub; },
        or() { return queryStub; },
        order() { return queryStub; },
        limit() { return queryStub; },
        single() { return noopPromise; },
        maybeSingle() { return noopPromise; },
        then(onFulfilled, onRejected) { return noopPromise.then(onFulfilled, onRejected); },
        catch(onRejected) { return noopPromise.catch(onRejected); }
    };

    const channelStub = {
        on() { return channelStub; },
        subscribe() { return channelStub; }
    };

    window.supabaseClient = {
        from() { return queryStub; },
        channel() { return channelStub; },
        removeChannel() {}
    };
})();
