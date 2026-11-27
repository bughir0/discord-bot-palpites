"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.palpitesModule = void 0;
const commands_1 = require("../../commands");
const PALPITE_ACTIONS = new Set([
    'palpitar',
    'apostar',
    'apostar-chz',
    'prediction',
    'select-partida',
    'select-aposta',
    'select-aposta-chz',
    'modal-palpite',
    'modal-aposta',
    'modal-aposta-chz',
    'meus-palpites',
    'ver-acertos',
    'acertos-jogo',
    'ranking-rodada',
    'ranking-mais',
]);
function isPalpitesInteraction(interaction) {
    if (interaction.isChatInputCommand()) {
        return commands_1.commands.some((c) => c.data.name === interaction.commandName);
    }
    if ('customId' in interaction && typeof interaction.customId === 'string') {
        const action = interaction.customId.split(':')[0];
        return PALPITE_ACTIONS.has(action);
    }
    return false;
}
exports.palpitesModule = {
    id: 'palpites',
    label: 'Palpites Brasileirão',
    commands: commands_1.commands,
    handleInteraction: async (interaction) => {
        if (interaction.isAutocomplete()) {
            if (!['palpite', 'pimentinhas'].includes(interaction.commandName))
                return false;
            await (0, commands_1.handleAutocomplete)(interaction);
            return true;
        }
        if (!isPalpitesInteraction(interaction))
            return false;
        if (interaction.isButton()) {
            await (0, commands_1.handleButton)(interaction);
            return true;
        }
        if (interaction.isStringSelectMenu()) {
            await (0, commands_1.handleSelectMenu)(interaction);
            return true;
        }
        if (interaction.isModalSubmit()) {
            await (0, commands_1.handleModal)(interaction);
            return true;
        }
        return false;
    },
};
