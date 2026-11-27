"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getApiUsageToday = getApiUsageToday;
exports.canUseApi = canUseApi;
exports.registerApiRequest = registerApiRequest;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const config_1 = require("../config");
const logger_1 = require("../utils/logger");
const QUOTA_PATH = node_path_1.default.join(node_path_1.default.dirname(config_1.env.databasePath), 'api-quota.json');
const TZ = 'America/Sao_Paulo';
const ALERT_THRESHOLD = 0.8;
function todayKey() {
    return new Date().toLocaleDateString('en-CA', { timeZone: TZ });
}
function readQuota() {
    try {
        const raw = node_fs_1.default.readFileSync(QUOTA_PATH, 'utf8');
        const data = JSON.parse(raw);
        if (data.date === todayKey())
            return data;
    }
    catch {
        // arquivo inexistente ou inválido — usa contagem zerada
    }
    return { date: todayKey(), count: 0 };
}
function writeQuota(data) {
    node_fs_1.default.mkdirSync(node_path_1.default.dirname(QUOTA_PATH), { recursive: true });
    node_fs_1.default.writeFileSync(QUOTA_PATH, JSON.stringify(data, null, 2));
}
function getApiUsageToday() {
    const { count } = readQuota();
    const limit = config_1.env.apiDailyLimit;
    return { count, limit, remaining: Math.max(0, limit - count) };
}
function canUseApi() {
    return getApiUsageToday().remaining > 0;
}
let alertaUsoAltoExibido = false;
let dataAlertaExibido = '';
function registerApiRequest() {
    const today = todayKey();
    if (dataAlertaExibido !== today) {
        dataAlertaExibido = today;
        alertaUsoAltoExibido = false;
    }
    const data = readQuota();
    data.count += 1;
    writeQuota(data);
    const { count, limit, remaining } = getApiUsageToday();
    if (remaining === 0) {
        logger_1.log.warn(`API Futebol: cota diária esgotada (${count}/${limit}).`);
        alertaUsoAltoExibido = false;
        return;
    }
    if (!alertaUsoAltoExibido && count >= Math.floor(limit * ALERT_THRESHOLD)) {
        alertaUsoAltoExibido = true;
        logger_1.log.warn(`API Futebol: ${count}/${limit} requisições hoje (restam ${remaining}).`);
    }
}
