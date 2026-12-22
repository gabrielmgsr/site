const test = require('node:test');
const assert = require('node:assert/strict');
const { reminders } = require('./reminders');
const at = day => new Date(day + 'T12:00:00Z');

test('avisa cinco dias antes, na véspera e no aniversário', () => {
    const messages = Array.from({ length: 31 }, (_, i) =>
        reminders(new Date(Date.UTC(2026, 11, i + 1, 12)))).flat();
    assert.deepEqual(messages.map(m => m.tag), ['encontro-2026-12-19', 'encontro-2026-12-23', 'encontro-2026-12-24']);
    assert.match(messages[0].body, /5 dias completamos 4 meses/);
    assert.match(messages[1].body, /^Amanhã/);
    assert.match(messages[2].body, /^Hoje/);
});

test('aliança às 23h de 24/12 em UTC-4, dois marcos na mesma data', () => {
    const ring = new Date('2026-12-25T03:00:00Z');
    assert.equal(reminders(at('2026-12-24'), ring).length, 1);
    const messages = reminders(at('2027-01-24'), ring);
    assert.equal(messages.length, 2);
    assert.match(messages[1].body, /1 mês desde a entrega/);
    assert.match(reminders(at('2027-12-24'), ring)[1].body, /1 ano desde/);
});

test('fim de mês e ano bissexto', () => {
    const ring = at('2027-01-31');
    assert.match(reminders(at('2027-02-28'), ring).at(-1).body, /Hoje completamos 1 mês/);
    assert.match(reminders(at('2028-02-29'), ring).at(-1).body, /Hoje completamos 13 meses/);
});

test('aviso de janeiro enviado em dezembro', () => {
    assert.match(reminders(at('2026-12-28'), at('2026-12-02'))[0].body, /5 dias completamos 1 mês/);
});
