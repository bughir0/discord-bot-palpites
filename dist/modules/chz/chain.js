"use strict";
const { env } = require("../../config");
const { toBigInt } = require("./amount");
const DEFAULT_TIMEOUT_MS = 12_000;
let requestId = 0;
class ChainError extends Error {
}
/** Chamada JSON-RPC crua — evita dependência de ethers/viem só para leitura. */
async function rpc(method, params = [], { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(env.chzRpcUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: ++requestId, method, params }),
            signal: controller.signal,
        });
        if (!response.ok) {
            throw new ChainError(`RPC respondeu HTTP ${response.status} em ${method}`);
        }
        const json = await response.json();
        if (json.error) {
            throw new ChainError(`RPC ${method}: ${json.error.message ?? 'erro desconhecido'}`);
        }
        return json.result;
    }
    catch (error) {
        if (error instanceof ChainError)
            throw error;
        if (error?.name === 'AbortError') {
            throw new ChainError(`RPC ${method} estourou o tempo limite (${timeoutMs}ms)`);
        }
        throw new ChainError(`Falha ao falar com a Chiliz Chain: ${error?.message ?? error}`);
    }
    finally {
        clearTimeout(timer);
    }
}
function normalizeAddress(value) {
    const raw = String(value ?? '').trim().toLowerCase();
    return /^0x[0-9a-f]{40}$/.test(raw) ? raw : null;
}
function isTxHash(value) {
    return /^0x[0-9a-fA-F]{64}$/.test(String(value ?? '').trim());
}
function normalizeTxHash(value) {
    return String(value ?? '').trim().toLowerCase();
}
function toHexBlock(blockNumber) {
    return `0x${toBigInt(blockNumber).toString(16)}`;
}
async function getChainId() {
    return toBigInt(await rpc('eth_chainId'));
}
async function getBlockNumber() {
    return toBigInt(await rpc('eth_blockNumber'));
}
async function getBlockWithTransactions(blockNumber) {
    return rpc('eth_getBlockByNumber', [toHexBlock(blockNumber), true]);
}
async function getTransaction(hash) {
    return rpc('eth_getTransactionByHash', [normalizeTxHash(hash)]);
}
async function getTransactionReceipt(hash) {
    return rpc('eth_getTransactionReceipt', [normalizeTxHash(hash)]);
}
async function getBalance(address) {
    return toBigInt(await rpc('eth_getBalance', [normalizeAddress(address), 'latest']));
}
/** Confere se o RPC configurado é realmente a rede esperada (roda no boot). */
async function checkNetwork() {
    const chainId = await getChainId();
    const expected = BigInt(env.chzChainId);
    return { chainId, expected, ok: chainId === expected };
}
function txUrl(hash) {
    return `${env.chzExplorerBaseUrl.replace(/\/+$/, '')}/tx/${normalizeTxHash(hash)}`;
}
function addressUrl(address) {
    return `${env.chzExplorerBaseUrl.replace(/\/+$/, '')}/address/${normalizeAddress(address) ?? address}`;
}
module.exports = {
    ChainError,
    rpc,
    normalizeAddress,
    normalizeTxHash,
    isTxHash,
    getChainId,
    getBlockNumber,
    getBlockWithTransactions,
    getTransaction,
    getTransactionReceipt,
    getBalance,
    checkNetwork,
    txUrl,
    addressUrl,
};
