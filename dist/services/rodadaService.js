"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rodadaService = exports.RodadaService = void 0;
const database_1 = require("../db/database");
const configService_1 = require("./configService");
const apiFutebol_1 = require("./apiFutebol");
const pontuacao_1 = require("./pontuacao");
const rewards_1 = require("../modules/points/rewards");
const apostas_1 = require("./apostas");
const bets_1 = require("../modules/chz/bets");
function dadosTimeApi(time) {
    return {
        nome: time?.nome_popular ?? 'A definir',
        sigla: time?.sigla ?? '—',
        escudo: time?.escudo ?? null,
    };
}
function inserirPartidaApi(stmt, rodadaId, partida) {
    const mandante = dadosTimeApi(partida.time_mandante);
    const visitante = dadosTimeApi(partida.time_visitante);
    stmt.run(rodadaId, partida.partida_id, mandante.nome, visitante.nome, mandante.sigla, visitante.sigla, mandante.escudo, visitante.escudo, partida.estadio?.nome_popular ?? null, partida.data_realizacao, partida.hora_realizacao, partida.data_realizacao_iso, partida.status);
}
/** Status da API que tiram o jogo da rodada: apostas são devolvidas. */
const STATUS_ANULACAO = new Set(['adiado', 'cancelado', 'suspenso']);
const STATUS_ANULACAO_OU_MANUAL = new Set(['adiado', 'cancelado', 'suspenso', 'anulado']);
const rodadasEmVerificacao = new Set();
class RodadaService {
    /** Rodada aberta do Brasileirão (palpites grátis). */
    getRodadaAberta(guildId, campeonatoId) {
        if (campeonatoId != null) {
            return this.getRodadaAbertaPorCampeonato(guildId, campeonatoId);
        }
        const row = (0, database_1.getDb)()
            .prepare(`SELECT * FROM rodadas
         WHERE guild_id = ? AND status = 'aberta'
         ORDER BY id DESC LIMIT 1`)
            .get(guildId);
        return row ?? null;
    }
    getRodadaAbertaPorCampeonato(guildId, campeonatoId) {
        const row = (0, database_1.getDb)()
            .prepare(`SELECT * FROM rodadas
         WHERE guild_id = ? AND campeonato_id = ? AND status = 'aberta'
         ORDER BY id DESC LIMIT 1`)
            .get(guildId, campeonatoId);
        return row ?? null;
    }
    getRodadaById(id) {
        const row = (0, database_1.getDb)().prepare('SELECT * FROM rodadas WHERE id = ?').get(id);
        return row ?? null;
    }
    getRodadaByNumero(guildId, numeroRodada, campeonatoId) {
        const row = campeonatoId != null
            ? (0, database_1.getDb)()
                .prepare(`SELECT * FROM rodadas
               WHERE guild_id = ? AND campeonato_id = ? AND numero_rodada = ?`)
                .get(guildId, campeonatoId, numeroRodada)
            : (0, database_1.getDb)()
                .prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND numero_rodada = ?
               ORDER BY id DESC LIMIT 1`)
                .get(guildId, numeroRodada);
        return row ?? null;
    }
    getPartidasRodada(rodadaId) {
        return (0, database_1.getDb)()
            .prepare('SELECT * FROM partidas_rodada WHERE rodada_id = ? ORDER BY data_realizacao_iso ASC')
            .all(rodadaId);
    }
    getPartida(rodadaId, partidaId) {
        const row = (0, database_1.getDb)()
            .prepare('SELECT * FROM partidas_rodada WHERE rodada_id = ? AND partida_id = ?')
            .get(rodadaId, partidaId);
        return row ?? null;
    }
    /** Última rodada registrada no DB (qualquer status) para o servidor. */
    getUltimaRodadaDb(guildId, campeonatoId) {
        const row = (0, database_1.getDb)()
            .prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND campeonato_id = ?
         ORDER BY numero_rodada DESC LIMIT 1`)
            .get(guildId, campeonatoId);
        return row ?? null;
    }
    /** Ainda há jogo que aceita palpite nesta rodada do banco. */
    rodadaAindaAceitaPalpites(rodadaId) {
        return this.getPartidasRodada(rodadaId).some((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada));
    }
    fecharRodadaPorId(rodadaId) {
        (0, database_1.getDb)()
            .prepare(`UPDATE rodadas SET status = 'fechada', fechada_em = COALESCE(fechada_em, ?) WHERE id = ? AND status = 'aberta'`)
            .run(new Date().toISOString(), rodadaId);
        return this.getRodadaById(rodadaId);
    }
    finalizarSeCompleta(rodadaId) {
        const progresso = this.contarProgressoRodada(rodadaId);
        if (progresso.total > 0 && progresso.processados >= progresso.total) {
            (0, database_1.getDb)().prepare(`UPDATE rodadas SET status = 'finalizada' WHERE id = ?`).run(rodadaId);
            return true;
        }
        return false;
    }
    /**
     * Encerra rodada `aberta` atrasada (jogos já passaram ou API já avançou)
     * para não bloquear a abertura da rodada atual.
     * Rodadas `fechada` continuam no banco para o job de resultados.
     */
    liberarRodadaAbertaAtrasada(guildId, campeonatoId, numeroAtualApi) {
        const aberta = this.getRodadaAbertaPorCampeonato(guildId, campeonatoId);
        if (!aberta)
            return null;
        const vigente = aberta.numero_rodada >= numeroAtualApi && this.rodadaAindaAceitaPalpites(aberta.id);
        if (vigente)
            return null;
        this.fecharRodadaPorId(aberta.id);
        this.finalizarSeCompleta(aberta.id);
        return this.getRodadaById(aberta.id);
    }
    numerosCandidatosNaLista(lista, inicio, lookahead) {
        const vivos = lista.filter((r) => r.rodada >= inicio && r.status !== 'encerrada');
        if (vivos.length > 0)
            return vivos.map((r) => r.rodada);
        const teto = Math.min(38, inicio + lookahead - 1);
        return lista.filter((r) => r.rodada >= inicio && r.rodada <= teto).map((r) => r.rodada);
    }
    /**
     * Procura na API a primeira rodada com jogos ainda agendados, a partir de `inicio`.
     * Prefere a lista `/rodadas` (pula encerradas). Pula números já no servidor.
     */
    async encontrarRodadaComJogosAgendados(guildId, campeonatoId, inicio, lookahead = 10, listaCache = null) {
        const teto = Math.min(38, inicio + lookahead - 1);
        let numeros = [];
        if (listaCache && listaCache.length > 0) {
            numeros = this.numerosCandidatosNaLista(listaCache, inicio, lookahead);
        }
        if (numeros.length === 0) {
            for (let n = inicio; n <= teto; n++)
                numeros.push(n);
        }
        let ultimoTentado = inicio;
        let fetches = 0;
        const maxFetches = 6;
        for (const n of numeros) {
            ultimoTentado = n;
            if (this.getRodadaByNumero(guildId, n, campeonatoId))
                continue;
            if (fetches >= maxFetches)
                break;
            fetches++;
            let rodadaApi;
            try {
                rodadaApi = await (0, apiFutebol_1.buscarRodada)(campeonatoId, n);
            }
            catch (err) {
                if (err instanceof apiFutebol_1.ApiFutebolError && err.status === 404)
                    break;
                throw err;
            }
            const agendados = rodadaApi.partidas.filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso));
            if (agendados.length > 0)
                return { numero: n, rodadaApi, tentou: ultimoTentado };
        }
        return { numero: null, rodadaApi: null, tentou: ultimoTentado };
    }
    /**
     * Detecta qual rodada abrir com a API como fonte da verdade:
     *   1. Lista as rodadas (status encerrada/andamento/agendada) — não usa só o DB.
     *   2. Se a rodada aberta no servidor já passou (ex.: 21ª em julho), encerra e segue.
     *   3. Abre a primeira rodada vigente com jogos ainda agendados.
     */
    async detectarProximaRodadaAbertaApi(guildId, campeonatoId) {
        if ((0, apiFutebol_1.isApiQuotaExhausted)()) {
            return { tipo: 'erro', motivo: 'Cota diária da API esgotada.' };
        }
        let lista = null;
        let atual = null;
        let atualStatus = null;
        try {
            lista = await (0, apiFutebol_1.buscarListaRodadas)(campeonatoId);
        }
        catch (err) {
            if (err instanceof apiFutebol_1.ApiFutebolError && err.status === 429) {
                return { tipo: 'erro', motivo: 'API retornou 429 (limite). Aguarde.' };
            }
        }
        if (lista && lista.length > 0) {
            const vigente = lista.find((r) => r.status === 'andamento')
                ?? lista.find((r) => r.status === 'agendada')
                ?? [...lista].reverse().find((r) => r.status === 'encerrada');
            if (vigente) {
                atual = vigente.rodada;
                atualStatus = vigente.status ?? null;
            }
        }
        if (atual == null) {
            try {
                const info = await (0, apiFutebol_1.buscarInfoRodadaAtual)(campeonatoId);
                if (info) {
                    atual = info.numero;
                    atualStatus = info.status;
                }
            }
            catch (err) {
                if (err instanceof apiFutebol_1.ApiFutebolError && err.status === 429) {
                    return { tipo: 'erro', motivo: 'API retornou 429 (limite). Aguarde.' };
                }
                const msg = err instanceof Error ? err.message : 'Falha ao consultar API.';
                return { tipo: 'erro', motivo: msg };
            }
        }
        if (atual == null) {
            return { tipo: 'erro', motivo: 'API não retornou a rodada atual do campeonato.' };
        }
        const encerradaAtrasada = this.liberarRodadaAbertaAtrasada(guildId, campeonatoId, atual);
        const aberta = this.getRodadaAbertaPorCampeonato(guildId, campeonatoId);
        if (aberta && this.rodadaAindaAceitaPalpites(aberta.id)) {
            return {
                tipo: 'ja_em_andamento',
                numero: aberta.numero_rodada,
                status: aberta.status,
                apiAtual: atual,
                rodadaEncerrada: encerradaAtrasada,
            };
        }
        const existenteAtual = this.getRodadaByNumero(guildId, atual, campeonatoId);
        const inicio = (existenteAtual || atualStatus === 'encerrada') ? atual + 1 : atual;
        try {
            const encontrada = await this.encontrarRodadaComJogosAgendados(guildId, campeonatoId, inicio, 10, lista);
            if (!encontrada.numero || !encontrada.rodadaApi) {
                return {
                    tipo: 'aguardar',
                    tentou: encontrada.tentou,
                    apiAtual: atual,
                    encerradaAtrasada: encerradaAtrasada?.numero_rodada ?? null,
                    rodadaEncerrada: encerradaAtrasada,
                };
            }
            return {
                tipo: 'abrir',
                numero: encontrada.numero,
                rodadaApi: encontrada.rodadaApi,
                apiAtual: atual,
                encerradaAtrasada: encerradaAtrasada?.numero_rodada ?? null,
                rodadaEncerrada: encerradaAtrasada,
            };
        }
        catch (err) {
            if (err instanceof apiFutebol_1.ApiFutebolError && err.status === 429) {
                return { tipo: 'erro', motivo: 'API retornou 429 (limite). Aguarde.' };
            }
            const msg = err instanceof Error ? err.message : 'Falha ao consultar API.';
            return { tipo: 'erro', motivo: msg };
        }
    }
    async abrirRodada(guildId, channelId, numeroRodada, campeonatoId, rodadaApiCache) {
        const db = (0, database_1.getDb)();
        const existente = db
            .prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND campeonato_id = ? AND numero_rodada = ?`)
            .get(guildId, campeonatoId, numeroRodada);
        if (existente) {
            throw new Error(`A rodada ${numeroRodada} já foi aberta neste servidor.`);
        }
        const aberta = this.getRodadaAbertaPorCampeonato(guildId, campeonatoId);
        let encerradaAnterior = null;
        if (aberta && aberta.numero_rodada !== numeroRodada) {
            const atrasada = aberta.numero_rodada < numeroRodada || !this.rodadaAindaAceitaPalpites(aberta.id);
            if (atrasada) {
                this.fecharRodadaPorId(aberta.id);
                this.finalizarSeCompleta(aberta.id);
                encerradaAnterior = this.getRodadaById(aberta.id);
            }
            else {
                throw new Error(`Já existe a rodada ${aberta.numero_rodada} aberta neste campeonato. Feche-a antes de abrir outra.`);
            }
        }
        else if (aberta && aberta.numero_rodada === numeroRodada) {
            throw new Error(`A rodada ${numeroRodada} já está aberta neste servidor.`);
        }
        const rodadaApi = rodadaApiCache ?? (await (0, apiFutebol_1.buscarRodada)(campeonatoId, numeroRodada));
        const partidasAgendadas = rodadaApi.partidas.filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso));
        if (partidasAgendadas.length === 0) {
            throw new Error(`Nenhum jogo agendado encontrado na rodada ${numeroRodada}.`);
        }
        const insertRodada = db.prepare(`
      INSERT INTO rodadas (guild_id, campeonato_id, numero_rodada, channel_id, status, aberta_em)
      VALUES (?, ?, ?, ?, 'aberta', ?)
    `);
        const insertPartida = db.prepare(`
      INSERT INTO partidas_rodada (
        rodada_id, partida_id, time_mandante, time_visitante,
        sigla_mandante, sigla_visitante, escudo_mandante, escudo_visitante,
        estadio, data_realizacao, hora_realizacao,
        data_realizacao_iso, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
        const now = new Date().toISOString();
        const tx = db.transaction(() => {
            const result = insertRodada.run(guildId, campeonatoId, numeroRodada, channelId, now);
            const rodadaId = Number(result.lastInsertRowid);
            for (const partida of partidasAgendadas) {
                inserirPartidaApi(insertPartida, rodadaId, partida);
            }
            return rodadaId;
        });
        const rodadaId = tx();
        const rodada = this.getRodadaById(rodadaId);
        const partidas = this.getPartidasRodada(rodadaId);
        return { rodada, partidas, encerradaAnterior };
    }
    /** Adiciona jogos agendados que ainda não estão no banco. */
    async sincronizarPartidasApi(rodadaId) {
        const rodada = this.getRodadaById(rodadaId);
        if (!rodada || rodada.status !== 'aberta')
            return { adicionadas: 0 };
        if ((0, apiFutebol_1.isApiQuotaExhausted)())
            return { adicionadas: 0 };
        const rodadaApi = await (0, apiFutebol_1.buscarRodada)(rodada.campeonato_id, rodada.numero_rodada);
        const agendados = rodadaApi.partidas.filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso));
        const existentes = new Set(this.getPartidasRodada(rodadaId).map((p) => p.partida_id));
        const db = (0, database_1.getDb)();
        const insertPartida = db.prepare(`
      INSERT INTO partidas_rodada (
        rodada_id, partida_id, time_mandante, time_visitante,
        sigla_mandante, sigla_visitante, escudo_mandante, escudo_visitante,
        estadio, data_realizacao, hora_realizacao,
        data_realizacao_iso, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
        let adicionadas = 0;
        for (const partida of agendados) {
            if (existentes.has(partida.partida_id))
                continue;
            inserirPartidaApi(insertPartida, rodadaId, partida);
            adicionadas++;
        }
        return { adicionadas };
    }
    fecharRodada(guildId) {
        const rodada = this.getRodadaAberta(guildId);
        if (!rodada)
            throw new Error('Nenhuma rodada aberta no momento.');
        (0, database_1.getDb)()
            .prepare(`UPDATE rodadas SET status = 'fechada', fechada_em = ? WHERE id = ?`)
            .run(new Date().toISOString(), rodada.id);
        return this.getRodadaById(rodada.id);
    }
    /**
     * Reabre uma rodada do Brasileirão já registrada (ex.: fechada por engano).
     * `forcar` só para rodadas finalizadas — zera placares/processamento.
     */
    async reabrirRodada(guildId, numeroRodada, campeonatoId, options) {
        const forcar = options?.forcar ?? false;
        const rodada = this.getRodadaByNumero(guildId, numeroRodada, campeonatoId);
        if (!rodada) {
            throw new Error(`Rodada ${numeroRodada} não encontrada neste servidor.`);
        }
        if (rodada.status === 'aberta') {
            return {
                rodada,
                partidas: this.getPartidasRodada(rodada.id),
                jaEstavaAberta: true,
                resetResultados: false,
            };
        }
        if (rodada.status === 'finalizada' && !forcar) {
            throw new Error(`A rodada ${numeroRodada} já foi finalizada (resultados processados). ` +
                `Use **forcar:true** apenas se precisar zerar resultados e reabrir: os prêmios da rodada são estornados e apurados de novo.`);
        }
        const outraAberta = this.getRodadaAbertaPorCampeonato(guildId, campeonatoId);
        if (outraAberta && outraAberta.id !== rodada.id) {
            throw new Error(`A rodada ${outraAberta.numero_rodada} ainda está aberta. Feche-a antes de reabrir a ${numeroRodada}.`);
        }
        const db = (0, database_1.getDb)();
        const eraFinalizada = rodada.status === 'finalizada';
        if (eraFinalizada && forcar) {
            // CHZ é dinheiro que pode já ter sido sacado: não estornamos automaticamente.
            const chzLiquidadas = db
                .prepare(`SELECT COUNT(*) AS total FROM chz_bets WHERE rodada_id = ? AND status IN ('won', 'lost')`)
                .get(rodada.id);
            if (chzLiquidadas.total > 0) {
                throw new Error(`A rodada ${numeroRodada} tem **${chzLiquidadas.total}** aposta(s) em CHZ já liquidadas. ` +
                    'Reabrir com forcar refaria esses pagamentos, então está bloqueado. Corrija caso a caso com `/chz admin ajustar`.');
            }
        }
        db.transaction(() => {
            if (eraFinalizada && forcar) {
                // Desfaz o que foi pago para a rodada poder ser apurada de novo sem pagar em dobro.
                (0, rewards_1.estornarPremiosRodada)(rodada.id);
                (0, apostas_1.reverterApostasLiquidadasRodada)(rodada.id);
                db.prepare(`
            UPDATE partidas_rodada
            SET processada = 0, placar_mandante = NULL, placar_visitante = NULL, status = 'agendado'
            WHERE rodada_id = ? AND status NOT IN ('adiado', 'cancelado', 'suspenso', 'anulado')
          `).run(rodada.id);
                db.prepare(`UPDATE palpites SET pontos = 0 WHERE rodada_id = ?`).run(rodada.id);
            }
            db.prepare(`
        UPDATE rodadas
        SET status = 'aberta', fechada_em = NULL, resultados_publicados = 0
        WHERE id = ?
      `).run(rodada.id);
        })();
        await this.sincronizarPartidasApi(rodada.id);
        const atualizada = this.getRodadaById(rodada.id);
        const partidas = this.getPartidasRodada(rodada.id);
        return {
            rodada: atualizada,
            partidas,
            jaEstavaAberta: false,
            resetResultados: eraFinalizada && forcar,
        };
    }
    setPublicacaoRodada(rodadaId, channelId, messageId) {
        (0, database_1.getDb)()
            .prepare('UPDATE rodadas SET channel_id = ?, message_id = ? WHERE id = ?')
            .run(channelId, messageId, rodadaId);
    }
    getDadosRodadaAberta(guildId) {
        const rodada = this.getRodadaAberta(guildId);
        if (!rodada) {
            throw new Error('Nenhuma rodada aberta. Use `/abrir-rodada` para abrir uma nova.');
        }
        const partidas = this.getPartidasRodada(rodada.id);
        if (partidas.length === 0) {
            throw new Error('A rodada aberta não tem jogos cadastrados.');
        }
        return { rodada, partidas };
    }
    salvarPalpite(rodadaId, partidaId, userId, username, mandante, visitante) {
        const partida = this.getPartida(rodadaId, partidaId);
        if (!partida)
            throw new Error('Partida não encontrada nesta rodada.');
        if (!(0, pontuacao_1.partidaAbertaParaPalpite)(partida.status, partida.data_realizacao_iso, partida.processada)) {
            throw new Error('Palpites encerrados para este jogo.');
        }
        const db = (0, database_1.getDb)();
        const now = new Date().toISOString();
        const existente = db
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`)
            .get(rodadaId, partidaId, userId);
        if (existente &&
            (existente.palpite_mandante !== mandante || existente.palpite_visitante !== visitante)) {
            // O placar é um só para os três modos: com aposta paga pendente ele fica travado.
            const apostaPaga = (existente.aposta > 0 && existente.aposta_status === 'pending') ||
                db.prepare(`SELECT 1 FROM chz_bets WHERE rodada_id = ? AND partida_id = ? AND user_id = ? AND status = 'pending'`)
                    .get(rodadaId, partidaId, userId);
            if (apostaPaga) {
                throw new Error(`Seu placar **${existente.palpite_mandante}x${existente.palpite_visitante}** está travado porque você tem ` +
                    'Palpito Pimentinhas ou CHZ/Fan Token neste jogo. O mesmo placar vale para os três modos.');
            }
        }
        if (existente) {
            db.prepare(`
          UPDATE palpites SET
            palpite_mandante = ?, palpite_visitante = ?,
            discord_username = ?, atualizado_em = ?
          WHERE id = ?
        `).run(mandante, visitante, username, now, existente.id);
            return db.prepare('SELECT * FROM palpites WHERE id = ?').get(existente.id);
        }
        const result = db.prepare(`
          INSERT INTO palpites (
            rodada_id, partida_id, discord_user_id, discord_username,
            palpite_mandante, palpite_visitante, criado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(rodadaId, partidaId, userId, username, mandante, visitante, now);
        return db
            .prepare('SELECT * FROM palpites WHERE id = ?')
            .get(result.lastInsertRowid);
    }
    getPalpitesUsuario(rodadaId, userId) {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND discord_user_id = ? ORDER BY partida_id`)
            .all(rodadaId, userId);
    }
    getPalpitesPartida(rodadaId, partidaId) {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND partida_id = ?`)
            .all(rodadaId, partidaId);
    }
    getRankingRodada(rodadaId) {
        const rodada = this.getRodadaById(rodadaId);
        if (!rodada)
            return [];
        const config = configService_1.configService.getOrCreate(rodada.guild_id);
        const palpites = (0, database_1.getDb)()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ?`)
            .all(rodadaId);
        const map = new Map();
        for (const palpite of palpites) {
            const entry = map.get(palpite.discord_user_id) ?? {
                discord_user_id: palpite.discord_user_id,
                discord_username: palpite.discord_username,
                total_pontos: 0,
                acertos_exatos: 0,
                acertos_vencedor: 0,
                total_palpites: 0,
            };
            entry.discord_username = palpite.discord_username ?? entry.discord_username;
            entry.total_pontos += palpite.pontos;
            entry.total_palpites += 1;
            if (palpite.pontos === config.pontos_exato)
                entry.acertos_exatos += 1;
            else if (palpite.pontos === config.pontos_vencedor)
                entry.acertos_vencedor += 1;
            map.set(palpite.discord_user_id, entry);
        }
        return [...map.values()].sort((a, b) => b.total_pontos - a.total_pontos || b.acertos_exatos - a.acertos_exatos);
    }
    getRankingGeral(guildId) {
        return (0, database_1.getDb)()
            .prepare(`
        SELECT
          p.discord_user_id,
          MAX(p.discord_username) as discord_username,
          SUM(p.pontos) as total_pontos,
          SUM(CASE WHEN p.pontos = gc.pontos_exato THEN 1 ELSE 0 END) as acertos_exatos,
          SUM(CASE WHEN p.pontos = gc.pontos_vencedor THEN 1 ELSE 0 END) as acertos_vencedor,
          COUNT(*) as total_palpites
        FROM palpites p
        JOIN rodadas r ON r.id = p.rodada_id
        JOIN guild_config gc ON gc.guild_id = r.guild_id
        WHERE r.guild_id = ?
        GROUP BY p.discord_user_id
        ORDER BY total_pontos DESC, acertos_exatos DESC
      `)
            .all(guildId);
    }
    /** Rodada aberta ou fechada (ainda não finalizada) do servidor que contém o jogo. */
    getRodadaAtivaDaPartida(guildId, partidaId) {
        const row = (0, database_1.getDb)()
            .prepare(`SELECT r.* FROM rodadas r
         JOIN partidas_rodada p ON p.rodada_id = r.id
         WHERE r.guild_id = ? AND p.partida_id = ? AND r.status IN ('aberta', 'fechada')
         ORDER BY r.id DESC LIMIT 1`)
            .get(guildId, partidaId);
        return row ?? null;
    }
    getRodadasAtivas() {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM rodadas WHERE status IN ('aberta', 'fechada')`)
            .all();
    }
    /** Rodada aberta/fechada que ainda tem jogos sem processar */
    getRodadaComPendencias(guildId) {
        const row = (0, database_1.getDb)()
            .prepare(`
        SELECT r.* FROM rodadas r
        WHERE r.guild_id = ?
          AND r.status IN ('aberta', 'fechada')
          AND EXISTS (
            SELECT 1 FROM partidas_rodada p
            WHERE p.rodada_id = r.id AND p.processada = 0
          )
        ORDER BY r.id DESC
        LIMIT 1
      `)
            .get(guildId);
        return row ?? null;
    }
    async verificarResultadosRodada(rodadaId, options) {
        // Uma verificação por rodada de cada vez (cron, /resultado e reabertura podem coincidir).
        if (rodadasEmVerificacao.has(rodadaId))
            return { resultados: [], partidasFinalizadas: 0, ocupada: true };
        rodadasEmVerificacao.add(rodadaId);
        try {
            return await this._verificarResultadosRodada(rodadaId, options);
        }
        finally {
            rodadasEmVerificacao.delete(rodadaId);
        }
    }
    async _verificarResultadosRodada(rodadaId, options) {
        const rodada = this.getRodadaById(rodadaId);
        if (!rodada)
            return { resultados: [], partidasFinalizadas: 0 };
        if ((0, apiFutebol_1.isApiQuotaExhausted)())
            return { resultados: [], partidasFinalizadas: 0 };
        const config = configService_1.configService.getOrCreate(rodada.guild_id);
        const candidatas = this.getPartidasRodada(rodadaId).filter((p) => {
            if (p.processada)
                return false;
            if (options?.verificarTodosPendentes)
                return (0, pontuacao_1.partidaJaIniciou)(p.data_realizacao_iso);
            return (0, pontuacao_1.partidaProntaParaVerificar)(p.data_realizacao_iso);
        });
        if (candidatas.length === 0) {
            return { resultados: [], partidasFinalizadas: 0 };
        }
        const rodadaApi = await (0, apiFutebol_1.buscarRodada)(rodada.campeonato_id, rodada.numero_rodada);
        const apiPorId = new Map(rodadaApi.partidas.map((p) => [p.partida_id, p]));
        const db = (0, database_1.getDb)();
        const resultados = [];
        let partidasFinalizadas = 0;
        for (const candidata of candidatas) {
            const apiPartida = apiPorId.get(candidata.partida_id);
            if (!apiPartida)
                continue;
            if (STATUS_ANULACAO.has(apiPartida.status)) {
                this.anularPartida(rodadaId, candidata.partida_id, apiPartida.status);
                continue;
            }
            const temResultado = (0, pontuacao_1.partidaComResultadoDisponivel)(apiPartida.status, apiPartida.data_realizacao_iso, apiPartida.placar_mandante, apiPartida.placar_visitante);
            // Tudo do jogo numa transação: marca como processado ANTES de pagar e só
            // segue se ninguém processou antes, assim nenhum prêmio sai duas vezes.
            const processado = db.transaction(() => {
                const atual = db.prepare('SELECT * FROM partidas_rodada WHERE id = ?').get(candidata.id);
                if (!atual || atual.processada)
                    return null;
                db.prepare(`
          UPDATE partidas_rodada SET
            status = ?, placar_mandante = ?, placar_visitante = ?,
            estadio = COALESCE(?, estadio)
          WHERE id = ?
        `).run(temResultado ? 'finalizado' : apiPartida.status, apiPartida.placar_mandante, apiPartida.placar_visitante, apiPartida.estadio?.nome_popular ?? null, candidata.id);
                if (!temResultado)
                    return null;
                const claim = db.prepare('UPDATE partidas_rodada SET processada = 1 WHERE id = ? AND processada = 0').run(candidata.id);
                if (claim.changes === 0)
                    return null;
                const partidaAtualizada = this.getPartida(rodadaId, candidata.partida_id);
                const lote = [];
                for (const palpite of this.getPalpitesPartida(rodadaId, candidata.partida_id)) {
                    const resultado = (0, pontuacao_1.avaliarPalpite)(palpite, partidaAtualizada, config);
                    db.prepare('UPDATE palpites SET pontos = ? WHERE id = ?').run(resultado.pontos, palpite.id);
                    if (resultado.pontos > 0) {
                        const tipo = resultado.tipo === 'exato' ? 'exato' : 'vencedor';
                        (0, rewards_1.rewardPalpitePoints)(palpite.discord_user_id, tipo, rodadaId, candidata.partida_id);
                    }
                    (0, apostas_1.settlePalpiteAposta)(palpite, resultado.tipo, rodada.guild_id);
                    (0, bets_1.settleChzBet)(palpite, resultado.tipo);
                    lote.push({ ...resultado, palpite: { ...palpite, pontos: resultado.pontos } });
                }
                return lote;
            })();
            if (processado) {
                partidasFinalizadas++;
                resultados.push(...processado);
            }
        }
        this.marcarFinalizadaSeCompleta(rodadaId);
        return { resultados, partidasFinalizadas };
    }
    /** Marca a rodada como finalizada quando todos os jogos foram processados (ou anulados). */
    marcarFinalizadaSeCompleta(rodadaId) {
        const db = (0, database_1.getDb)();
        const pendentes = db
            .prepare(`SELECT COUNT(*) as total FROM partidas_rodada WHERE rodada_id = ? AND processada = 0`)
            .get(rodadaId);
        if (pendentes.total === 0) {
            db.prepare(`UPDATE rodadas SET status = 'finalizada' WHERE id = ? AND status <> 'finalizada'`).run(rodadaId);
            return true;
        }
        return false;
    }
    /**
     * Jogo adiado/cancelado (ou anulado pela equipe): devolve Pimentinhas e CHZ,
     * zera os pontos do jogo e o marca como processado para a rodada poder fechar.
     */
    anularPartida(rodadaId, partidaId, motivo = 'anulado') {
        const db = (0, database_1.getDb)();
        const ref = `anulacao:rodada:${rodadaId}:partida:${partidaId}`;
        const resultado = db.transaction(() => {
            const partida = db.prepare('SELECT * FROM partidas_rodada WHERE rodada_id = ? AND partida_id = ?').get(rodadaId, partidaId);
            if (!partida)
                throw new Error('Jogo não encontrado nesta rodada.');
            if (partida.processada && STATUS_ANULACAO_OU_MANUAL.has(partida.status))
                return { jaAnulada: true, pimentinhas: { quantidade: 0, total: 0 }, chz: { bets: [], total: 0n } };
            if (partida.processada)
                throw new Error('Este jogo já teve o resultado processado; não dá para anular.');
            db.prepare(`UPDATE partidas_rodada SET status = ?, processada = 1 WHERE id = ?`).run(motivo, partida.id);
            db.prepare(`UPDATE palpites SET pontos = 0 WHERE rodada_id = ? AND partida_id = ?`).run(rodadaId, partidaId);
            const pimentinhas = (0, apostas_1.refundPendingBetsPartida)(rodadaId, partidaId, ref);
            const chz = (0, bets_1.refundPendingChzBets)({ rodadaId, partidaId, reason: ref });
            return { jaAnulada: false, pimentinhas, chz };
        })();
        this.marcarFinalizadaSeCompleta(rodadaId);
        return resultado;
    }
    /**
     * Atualiza data, horário e status dos jogos ainda não processados com a API.
     * Pega remarcações (jogo antecipado fecha na hora certa) e adiamentos/cancelamentos.
     */
    async atualizarPartidasRodada(rodadaId) {
        const rodada = this.getRodadaById(rodadaId);
        if (!rodada || !['aberta', 'fechada'].includes(rodada.status))
            return { atualizadas: 0, anuladas: 0 };
        if ((0, apiFutebol_1.isApiQuotaExhausted)())
            return { atualizadas: 0, anuladas: 0 };
        const rodadaApi = await (0, apiFutebol_1.buscarRodada)(rodada.campeonato_id, rodada.numero_rodada);
        const apiPorId = new Map(rodadaApi.partidas.map((p) => [p.partida_id, p]));
        const db = (0, database_1.getDb)();
        let atualizadas = 0;
        let anuladas = 0;
        for (const partida of this.getPartidasRodada(rodadaId)) {
            if (partida.processada)
                continue;
            const api = apiPorId.get(partida.partida_id);
            if (!api)
                continue;
            if (STATUS_ANULACAO.has(api.status)) {
                this.anularPartida(rodadaId, partida.partida_id, api.status);
                anuladas++;
                continue;
            }
            const novaData = api.data_realizacao_iso ?? partida.data_realizacao_iso;
            const novoStatus = api.status ?? partida.status;
            if (novaData !== partida.data_realizacao_iso || novoStatus !== partida.status) {
                db.prepare(`UPDATE partidas_rodada SET data_realizacao_iso = ?, data_realizacao = COALESCE(?, data_realizacao),
             hora_realizacao = COALESCE(?, hora_realizacao), status = ? WHERE id = ? AND processada = 0`)
                    .run(novaData, api.data_realizacao ?? null, api.hora_realizacao ?? null, novoStatus, partida.id);
                atualizadas++;
            }
        }
        return { atualizadas, anuladas };
    }
    contarProgressoRodada(rodadaId) {
        const row = (0, database_1.getDb)()
            .prepare(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN processada = 1 THEN 1 ELSE 0 END) as processados
        FROM partidas_rodada WHERE rodada_id = ?
      `)
            .get(rodadaId);
        return { processados: row.processados ?? 0, total: row.total };
    }
    getResultadosPartida(rodadaId, partidaId) {
        const rodada = this.getRodadaById(rodadaId);
        if (!rodada)
            return [];
        const partida = this.getPartida(rodadaId, partidaId);
        if (!partida)
            return [];
        const config = configService_1.configService.getOrCreate(rodada.guild_id);
        const palpites = this.getPalpitesPartida(rodadaId, partidaId);
        return palpites.map((palpite) => (0, pontuacao_1.avaliarPalpite)(palpite, partida, config));
    }
    marcarResultadosPublicados(rodadaId) {
        (0, database_1.getDb)().prepare(`UPDATE rodadas SET resultados_publicados = 1 WHERE id = ?`).run(rodadaId);
    }
}
exports.RodadaService = RodadaService;
exports.rodadaService = new RodadaService();
