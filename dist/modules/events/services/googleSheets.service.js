"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GoogleSheetsService = void 0;
const node_fs_1 = require("node:fs");
const googleapis_1 = require("googleapis");
const env_1 = require("../config/env");
const memberLabel_1 = require("../utils/memberLabel");
const sheetReportRow_1 = require("../utils/sheetReportRow");
/**
 * Acrescenta uma linha ao finalizar um evento (opcional).
 *
 * - **Webhook** (`GOOGLE_SHEETS_WEBHOOK_URL`): Apps Script na planilha — sem Google Cloud.
 * - **API** (`GOOGLE_SHEETS_SPREADSHEET_ID` + JSON): conta de serviço (Google Cloud).
 *
 * Se ambos estiverem definidos, usa-se primeiro o webhook.
 */
class GoogleSheetsService {
    auth = null;
    isEnabled() {
        return Boolean(env_1.env.googleSheetsWebhookUrl ||
            (env_1.env.googleSheetsSpreadsheetId && env_1.env.googleServiceAccountKeyPath));
    }
    loadCredentials() {
        const raw = (0, node_fs_1.readFileSync)(env_1.env.googleServiceAccountKeyPath, "utf-8");
        return JSON.parse(raw);
    }
    async getSheetsClient() {
        if (!this.auth) {
            const creds = this.loadCredentials();
            this.auth = new googleapis_1.google.auth.JWT({
                email: creds.client_email,
                key: creds.private_key,
                scopes: ["https://www.googleapis.com/auth/spreadsheets"],
            });
            await this.auth.authorize();
        }
        return googleapis_1.google.sheets({ version: "v4", auth: this.auth });
    }
    async buildRow(guild, event, stats) {
        const host = await (0, memberLabel_1.resolveMemberLabel)(guild, event.organizer_id);
        return (0, sheetReportRow_1.sheetReportRowToValues)((0, sheetReportRow_1.buildSheetReportRow)(event, stats, host));
    }
    async appendViaWebhook(row) {
        const url = env_1.env.googleSheetsWebhookUrl;
        const body = { row };
        if (env_1.env.googleSheetsWebhookSecret) {
            body.secret = env_1.env.googleSheetsWebhookSecret;
        }
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(25_000),
        });
        if (!res.ok) {
            const t = await res.text().catch(() => "");
            throw new Error(`Webhook HTTP ${res.status}: ${t.slice(0, 240)}`);
        }
    }
    async appendViaSheetsApi(row) {
        const sheets = await this.getSheetsClient();
        const tab = env_1.env.googleSheetsTabName.replace(/'/g, "''");
        const range = `'${tab}'!A:E`;
        await sheets.spreadsheets.values.append({
            spreadsheetId: env_1.env.googleSheetsSpreadsheetId,
            range,
            valueInputOption: "USER_ENTERED",
            insertDataOption: "INSERT_ROWS",
            requestBody: { values: [row] },
        });
    }
    async appendFinishedEventRow(guild, event, stats) {
        if (!this.isEnabled())
            return;
        const row = await this.buildRow(guild, event, stats);
        if (env_1.env.googleSheetsWebhookUrl) {
            await this.appendViaWebhook(row);
            return;
        }
        if (env_1.env.googleSheetsSpreadsheetId && env_1.env.googleServiceAccountKeyPath) {
            await this.appendViaSheetsApi(row);
        }
    }
}
exports.GoogleSheetsService = GoogleSheetsService;
