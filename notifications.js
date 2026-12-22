(() => {
    const status = document.getElementById('push-status');
    if (status.dataset.enabled !== 'true') return;
    status.textContent = '';
    const button = document.getElementById('push-action');
    const slot = /iPhone/i.test(navigator.userAgent) ? 'iphone'
        : /Android/i.test(navigator.userAgent) ? 'android' : null;
    if (!slot) {
        status.textContent = 'Abra esta seção no Android ou no iPhone para ativar os avisos.';
        return;
    }
    if (slot === 'iphone' && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches) {
        status.textContent = 'No Safari, toque em Compartilhar → Adicionar à Tela de Início. Abra o novo ícone e volte aqui para ativar os avisos. Requer iOS 16.4 ou posterior.';
        return;
    }
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window)
        || !('Notification' in window) || !firebase.messaging || !firebase.functions) {
        status.textContent = 'Use o site em HTTPS e um navegador atualizado com suporte a notificações.';
        return;
    }

    const manage = firebase.functions().httpsCallable('manageReminders');
    const key = 'couple-reminder-token';
    let registered = localStorage.getItem(key);
    let preparedKey;
    button.hidden = false;
    function label() {
        button.textContent = registered ? 'Desativar neste celular'
            : preparedKey ? 'Permitir notificações' : 'Ativar neste celular';
    }
    label();
    passwordActions.reminders = {
        heading: 'Lembretes do casal',
        instruction: 'Digite a senha do site para gerenciar os avisos neste celular.',
        button: 'Continuar'
    };

    async function change() {
        button.disabled = true;
        try {
            if (registered) {
                await manage({ action: 'disable', slot, token: registered });
                localStorage.removeItem(key);
                registered = null;
                status.textContent = 'Avisos desativados neste celular.';
                await firebase.messaging().deleteToken().catch(() => {});
            } else if (!preparedKey) {
                const result = await manage({ action: 'key', slot });
                preparedKey = result.data.key;
                status.textContent = 'Toque abaixo e permita os avisos quando o celular perguntar.';
            } else {
                if (await Notification.requestPermission() !== 'granted') {
                    status.textContent = 'Permita as notificações nos ajustes do celular para receber os avisos.';
                    return;
                }
                const worker = await navigator.serviceWorker.register('./reminders-sw.js');
                await navigator.serviceWorker.ready;
                const token = await firebase.messaging().getToken({
                    vapidKey: preparedKey, serviceWorkerRegistration: worker
                });
                await manage({ action: 'enable', slot, token });
                localStorage.setItem(key, token);
                registered = token;
                preparedKey = null;
                status.textContent = 'Lembretes ativados neste celular. ♡';
            }
        } catch (error) {
            preparedKey = null;
            status.textContent = error.code === 'functions/already-exists'
                ? 'Este cadastro já está em uso. Desative os avisos no celular anterior primeiro.'
                : 'Não foi possível atualizar os avisos. Tente novamente. (' + (error.code || error.name) + ')';
        } finally {
            label();
            button.disabled = false;
        }
    }
    button.addEventListener('click', () => {
        if (preparedKey) change();
        else openPasswordModal('reminders', change);
    });
})();
