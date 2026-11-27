"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.quizStore = void 0;
exports.importQuizFromFile = importQuizFromFile;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const config_1 = require("../../config");
const dataPath = node_path_1.default.join(node_path_1.default.dirname(config_1.env.databasePath), 'quiz-data.json');
function defaultState() {
    return {
        version: 1,
        config: { defaultQuestionTime: 20, rankingEnabled: true },
        quizzes: [],
    };
}
function parsePersisted(raw) {
    try {
        const parsed = JSON.parse(raw);
        const quizzes = Array.isArray(parsed.quizzes) ? parsed.quizzes : [];
        if (quizzes.length === 0)
            return null;
        return {
            version: 1,
            config: { ...defaultState().config, ...parsed.config },
            quizzes: quizzes,
        };
    }
    catch {
        return null;
    }
}
function loadFile() {
    try {
        if (node_fs_1.default.existsSync(dataPath)) {
            const state = parsePersisted(node_fs_1.default.readFileSync(dataPath, 'utf8'));
            if (state)
                return state;
            return defaultState();
        }
        return defaultState();
    }
    catch {
        return defaultState();
    }
}
function saveFile(state) {
    const dir = node_path_1.default.dirname(dataPath);
    if (!node_fs_1.default.existsSync(dir))
        node_fs_1.default.mkdirSync(dir, { recursive: true });
    const tmp = `${dataPath}.tmp`;
    node_fs_1.default.writeFileSync(tmp, JSON.stringify(state, null, 2));
    node_fs_1.default.renameSync(tmp, dataPath);
}
let memory = loadFile();
let activeStatus = null;
const newId = () => Math.random().toString(36).slice(2, 9);
exports.quizStore = {
    getConfig() {
        return memory.config;
    },
    setConfig(patch) {
        memory.config = { ...memory.config, ...patch };
        saveFile(memory);
        return memory.config;
    },
    getQuizzes() {
        return memory.quizzes;
    },
    getQuiz(id) {
        return memory.quizzes.find((q) => q.id === id);
    },
    createQuiz(partial) {
        const quiz = {
            id: partial.id ?? newId(),
            titulo: partial.titulo ?? 'Sem título',
            descricao: partial.descricao,
            tempoPadrao: partial.tempoPadrao ?? 20,
            pontosPadrao: partial.pontosPadrao ?? 1,
            perguntas: partial.perguntas ?? [],
        };
        memory.quizzes.push(quiz);
        saveFile(memory);
        return quiz;
    },
    upsertQuiz(quiz) {
        const idx = memory.quizzes.findIndex((q) => q.id === quiz.id);
        if (idx >= 0)
            memory.quizzes[idx] = quiz;
        else
            memory.quizzes.push(quiz);
        saveFile(memory);
    },
    patchQuiz(id, patch) {
        const quiz = memory.quizzes.find((q) => q.id === id);
        if (!quiz)
            return null;
        if (patch.titulo !== undefined)
            quiz.titulo = patch.titulo;
        if (patch.descricao !== undefined)
            quiz.descricao = patch.descricao;
        if (patch.tempoPadrao !== undefined)
            quiz.tempoPadrao = patch.tempoPadrao;
        if (patch.pontosPadrao !== undefined)
            quiz.pontosPadrao = patch.pontosPadrao;
        saveFile(memory);
        return quiz;
    },
    deleteQuiz(id) {
        const before = memory.quizzes.length;
        memory.quizzes = memory.quizzes.filter((q) => q.id !== id);
        if (memory.quizzes.length !== before) {
            saveFile(memory);
            return true;
        }
        return false;
    },
    addQuestion(quizId, q) {
        const quiz = memory.quizzes.find((x) => x.id === quizId);
        if (!quiz)
            return null;
        quiz.perguntas.push({
            id: q.id ?? newId(),
            enunciado: q.enunciado ?? 'Pergunta',
            alternativas: q.alternativas ?? [],
            corretaIndex: q.corretaIndex ?? 0,
            tempo: q.tempo ?? quiz.tempoPadrao,
            pontos: q.pontos ?? quiz.pontosPadrao,
        });
        saveFile(memory);
        return quiz;
    },
    addQuestionsBulk(quizId, questions) {
        const quiz = memory.quizzes.find((x) => x.id === quizId);
        if (!quiz)
            return { quiz: null, added: 0, skipped: 0 };
        let added = 0;
        let skipped = 0;
        for (const q of questions) {
            const alts = (q.alternativas ?? []).map((s) => String(s).trim()).filter(Boolean);
            if (alts.length < 2) {
                skipped++;
                continue;
            }
            let ci = Number(q.corretaIndex ?? 0);
            if (!Number.isInteger(ci) || ci < 0 || ci >= alts.length)
                ci = 0;
            quiz.perguntas.push({
                id: newId(),
                enunciado: String(q.enunciado ?? '').trim() || 'Sem enunciado',
                alternativas: alts,
                corretaIndex: ci,
                tempo: q.tempo ?? quiz.tempoPadrao,
                pontos: q.pontos ?? quiz.pontosPadrao,
            });
            added++;
        }
        saveFile(memory);
        return { quiz, added, skipped };
    },
    updateQuestion(quizId, questionId, patch) {
        const quiz = memory.quizzes.find((x) => x.id === quizId);
        if (!quiz)
            return null;
        const idx = quiz.perguntas.findIndex((q) => q.id === questionId);
        if (idx < 0)
            return null;
        const cur = quiz.perguntas[idx];
        const alts = patch.alternativas ?? cur.alternativas;
        quiz.perguntas[idx] = {
            ...cur,
            ...patch,
            alternativas: alts,
            corretaIndex: patch.corretaIndex ?? cur.corretaIndex,
        };
        saveFile(memory);
        return quiz;
    },
    deleteQuestion(quizId, questionId) {
        const quiz = memory.quizzes.find((x) => x.id === quizId);
        if (!quiz)
            return null;
        quiz.perguntas = quiz.perguntas.filter((q) => q.id !== questionId);
        saveFile(memory);
        return quiz;
    },
    getStatus() {
        return activeStatus;
    },
    setStatus(status) {
        activeStatus = status;
    },
};
function importQuizFromFile(sourcePath) {
    const resolved = node_path_1.default.resolve(sourcePath);
    if (!node_fs_1.default.existsSync(resolved)) {
        throw new Error(`Arquivo não encontrado: ${resolved}`);
    }
    const imported = parsePersisted(node_fs_1.default.readFileSync(resolved, 'utf8'));
    if (!imported) {
        throw new Error(`Nenhum quiz válido em ${resolved}`);
    }
    memory = imported;
    saveFile(memory);
    const questions = memory.quizzes.reduce((sum, q) => sum + q.perguntas.length, 0);
    return { quizzes: memory.quizzes.length, questions };
}
