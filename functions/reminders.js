const day = 86400000;
const local = date => new Date(date.getTime() - 4 * 3600000);

function reminders(now, ring) {
    const today = local(now);
    const events = [['encontro', new Date(Date.UTC(2026, 7, 24)), 'desde que nos conhecemos']];
    if (ring) events.push(['alianca', local(ring), 'desde a entrega da aliança']);
    const result = [];
    for (const [id, start, message] of events) {
        for (const offset of [5, 1, 0]) {
            const target = new Date(today.getTime() + offset * day);
            const year = target.getUTCFullYear();
            const month = target.getUTCMonth();
            const months = (year - start.getUTCFullYear()) * 12 + month - start.getUTCMonth();
            const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
            if (months <= 0 || target.getUTCDate() !== Math.min(start.getUTCDate(), lastDay)) continue;
            const duration = months % 12 ? (months === 1 ? '1 mês' : months + ' meses')
                : (months === 12 ? '1 ano' : months / 12 + ' anos');
            const prefix = offset === 5 ? 'Daqui a 5 dias' : offset ? 'Amanhã' : 'Hoje';
            result.push({
                tag: id + '-' + today.toISOString().slice(0, 10),
                title: id === 'encontro' ? '♡ Nossa história' : '💍 Nossa aliança',
                body: prefix + ' completamos ' + duration + ' ' + message + '!'
            });
        }
    }
    return result;
}
module.exports = { reminders };
