"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotContext = void 0;
const event_service_1 = require("./services/event.service");
const export_service_1 = require("./services/export.service");
const logger_service_1 = require("./services/logger.service");
const report_service_1 = require("./services/report.service");
/** Serviços compartilhados (injção manual para manter simplicidade sem framework DI). */
class BotContext {
    client;
    pool;
    eventService;
    reportService;
    exportService;
    logger;
    constructor(client, pool) {
        this.client = client;
        this.pool = pool;
        this.eventService = new event_service_1.EventService(pool);
        this.reportService = new report_service_1.ReportService(pool);
        this.exportService = new export_service_1.ExportService(pool);
        this.logger = new logger_service_1.LoggerService(client, pool);
    }
}
exports.BotContext = BotContext;
