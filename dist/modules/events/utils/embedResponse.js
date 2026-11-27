"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMBED = void 0;
exports.embedResponse = embedResponse;
const discord_js_1 = require("discord.js");
exports.EMBED = {
    brand: 0x5865f2,
    ok: 0x57f287,
    error: 0xed4245,
    warn: 0xfee75c,
    neutral: 0x2f3136,
};
function embedResponse(title, description, color = exports.EMBED.brand) {
    return new discord_js_1.EmbedBuilder().setTitle(title).setDescription(description).setColor(color);
}
