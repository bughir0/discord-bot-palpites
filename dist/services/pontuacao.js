"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calcularPontos = calcularPontos;
exports.avaliarPalpite = avaliarPalpite;
exports.partidaComResultadoDisponivel = partidaComResultadoDisponivel;
exports.partidaAbertaParaPalpite = partidaAbertaParaPalpite;
exports.partidaJaIniciou = partidaJaIniciou;
exports.formatMotivoPendencia = formatMotivoPendencia;
exports.partidaProntaParaVerificar = partidaProntaParaVerificar;
function calcularPontos(palpiteMandante, palpiteVisitante, placarMandante, placarVisitante, config) {
    if (palpiteMandante === placarMandante &&
        palpiteVisitante === placarVisitante) {
        return { pontos: config.pontos_exato, tipo: 'exato' };
    }
    const resultadoPalpite = Math.sign(palpiteMandante - palpiteVisitante);
    const resultadoReal = Math.sign(placarMandante - placarVisitante);
    if (resultadoPalpite === resultadoReal) {
        return { pontos: config.pontos_vencedor, tipo: 'vencedor' };
    }
    return { pontos: 0, tipo: 'erro' };
}
function avaliarPalpite(palpite, partida, config) {
    const placarMandante = partida.placar_mandante ?? 0;
    const placarVisitante = partida.placar_visitante ?? 0;
    const { pontos, tipo } = calcularPontos(palpite.palpite_mandante, palpite.palpite_visitante, placarMandante, placarVisitante, config);
    return { palpite, partida, pontos, tipo };
}
/** API pode demorar a trocar andamento → finalizado; aceita placar após ~105 min do jogo */
function partidaComResultadoDisponivel(status, dataIso, placarMandante, placarVisitante) {
    if (status === 'finalizado')
        return true;
    return (status === 'andamento' &&
        placarMandante !== null &&
        placarVisitante !== null &&
        partidaProntaParaVerificar(dataIso));
}
function partidaAbertaParaPalpite(status, dataIso, processada) {
    if (processada)
        return false;
    if (status !== 'agendado')
        return false;
    if (dataIso) {
        const kickoff = new Date(dataIso).getTime();
        if (!Number.isNaN(kickoff) && kickoff <= Date.now())
            return false;
    }
    return true;
}
/** Só consulta a API depois do horário do jogo + ~105 min (evita gastar cota à toa) */
const MINUTOS_APOS_INICIO_PARA_VERIFICAR = 105;
function partidaJaIniciou(dataIso) {
    if (!dataIso)
        return true;
    const kickoff = new Date(dataIso).getTime();
    if (Number.isNaN(kickoff))
        return true;
    return Date.now() >= kickoff;
}
function formatMotivoPendencia(partida) {
    const jogo = `**${partida.time_mandante} × ${partida.time_visitante}**`;
    const placar = partida.placar_mandante !== null && partida.placar_visitante !== null
        ? ` (${partida.placar_mandante}×${partida.placar_visitante})`
        : '';
    if (!partidaJaIniciou(partida.data_realizacao_iso)) {
        const hora = partida.hora_realizacao ?? partida.data_realizacao ?? '?';
        return `• ${jogo} — _agendado_ (início ${hora})`;
    }
    if (partida.status === 'agendado') {
        return `• ${jogo} — _agendado_ na API (horário já passou; pode estar adiado)`;
    }
    if (partida.status === 'andamento' && !partidaProntaParaVerificar(partida.data_realizacao_iso)) {
        return `• ${jogo}${placar} — _em andamento_ (publicação automática ~105 min após o início)`;
    }
    if (partida.status === 'andamento') {
        return `• ${jogo}${placar} — _em andamento_ na API (aguardando status **finalizado**)`;
    }
    return `• ${jogo}${placar} — _${partida.status}_`;
}
function partidaProntaParaVerificar(dataIso) {
    if (!dataIso)
        return false;
    const kickoff = new Date(dataIso).getTime();
    if (Number.isNaN(kickoff))
        return false;
    return Date.now() >= kickoff + MINUTOS_APOS_INICIO_PARA_VERIFICAR * 60_000;
}
