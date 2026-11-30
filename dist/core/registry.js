"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.modules = void 0;
exports.allCommands = allCommands;
const module_1 = require("../modules/palpites/module");
const module_2 = require("../modules/points/module");
const module_3 = require("../modules/wallets/module");
const module_4 = require("../modules/events/module");
const module_5 = require("../modules/quiz/module");
const module_6 = require("../modules/seasons/module");
const module_7 = require("../modules/bingo/module");
const module_8 = require("../modules/tickets/module");
const module_9 = require("../modules/chz/module");
const module_10 = require("../modules/ajuda/module");
const module_11 = require("../modules/estatisticas/module");
const module_12 = require("../modules/comunidade/module");
const module_13 = require("../modules/extras/module");
const module_14 = require("../modules/painel/module");
const module_15 = require("../modules/temporada/module");
const module_16 = require("../modules/servidores/module");
const maintenance_1 = require("../commands/maintenance");
/** Todos os módulos do Palpito */
exports.modules = [
    module_1.palpitesModule,
    module_2.pointsModule,
    module_3.walletsModule,
    module_4.eventsModule,
    module_5.quizModule,
    module_6.seasonsModule,
    module_7.bingoModule,
    module_8.ticketsModule,
    module_9.chzModule,
    module_10.ajudaModule,
    module_11.estatisticasModule,
    module_12.comunidadeModule,
    module_13.extrasModule,
    module_14.painelModule,
    module_15.temporadaModule,
    module_16.servidoresModule,
];
function allCommands() {
    return [...exports.modules.flatMap((m) => m.commands), maintenance_1.maintenanceCommand];
}
