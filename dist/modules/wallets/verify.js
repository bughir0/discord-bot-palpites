"use strict";
/**
 * Prova de posse de carteira por assinatura (EIP-191 / personal_sign).
 *
 * 1. O site pede um desafio para (membro, endereço) → mensagem com código aleatório.
 * 2. A carteira (MetaMask etc.) assina a mensagem.
 * 3. O bot recupera o endereço da assinatura; se bater, a carteira fica verificada
 *    para esse membro e sai do perfil de qualquer outro membro que a tinha cadastrado.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletVerifyError = void 0;
exports.criarDesafio = criarDesafio;
exports.verificarAssinatura = verificarAssinatura;
exports.recuperarEnderecoPersonalSign = recuperarEnderecoPersonalSign;
exports.listarCarteiras = listarCarteiras;
exports.removerCarteira = removerCarteira;
const node_crypto_1 = require("node:crypto");
const secp256k1_1 = require("@noble/curves/secp256k1");
const sha3_1 = require("@noble/hashes/sha3");
const database_1 = require("../../db/database");
const DESAFIO_TTL_MS = 10 * 60 * 1000;
/** userId → { address, message, exp } */
const desafios = new Map();
class WalletVerifyError extends Error {
}
exports.WalletVerifyError = WalletVerifyError;
function normalizar(address) {
    const a = String(address ?? '').trim().toLowerCase();
    return /^0x[0-9a-f]{40}$/.test(a) ? a : null;
}
function hexToBytes(hex) {
    const clean = String(hex).replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2 !== 0)
        throw new WalletVerifyError('Assinatura inválida.');
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
}
function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
/** Endereço que assinou `message` com personal_sign. */
function recuperarEnderecoPersonalSign(message, signatureHex) {
    const sig = hexToBytes(signatureHex);
    if (sig.length !== 65)
        throw new WalletVerifyError('Assinatura inválida (tamanho).');
    let v = sig[64];
    if (v >= 27)
        v -= 27;
    if (v !== 0 && v !== 1)
        throw new WalletVerifyError('Assinatura inválida (v).');
    const msgBytes = new TextEncoder().encode(message);
    const prefix = new TextEncoder().encode(`\x19Ethereum Signed Message:\n${msgBytes.length}`);
    const full = new Uint8Array(prefix.length + msgBytes.length);
    full.set(prefix, 0);
    full.set(msgBytes, prefix.length);
    const hash = (0, sha3_1.keccak_256)(full);
    let pub;
    try {
        const signature = secp256k1_1.secp256k1.Signature.fromCompact(sig.slice(0, 64)).addRecoveryBit(v);
        pub = signature.recoverPublicKey(hash).toRawBytes(false);
    }
    catch {
        throw new WalletVerifyError('Não consegui ler a assinatura. Tente assinar de novo.');
    }
    return `0x${bytesToHex((0, sha3_1.keccak_256)(pub.slice(1)).slice(-20))}`;
}
function criarDesafio(user, address) {
    const addr = normalizar(address);
    if (!addr)
        throw new WalletVerifyError('Endereço inválido. Use o formato 0x seguido de 40 caracteres.');
    const codigo = (0, node_crypto_1.randomBytes)(12).toString('hex');
    const expira = new Date(Date.now() + DESAFIO_TTL_MS);
    const message = 'Palpito — verificação de carteira\n\n' +
        `Confirmo que a carteira ${addr} é minha e quero vinculá-la à conta Discord ${user.username} (ID ${user.id}).\n\n` +
        'Esta assinatura não move fundos nem autoriza transações.\n\n' +
        `Código: ${codigo}\n` +
        `Válido até: ${expira.toISOString()}`;
    desafios.set(user.id, { address: addr, message, exp: expira.getTime() });
    return { address: addr, message, expiresAt: expira.toISOString() };
}
function verificarAssinatura(user, address, signature) {
    const addr = normalizar(address);
    const desafio = desafios.get(user.id);
    if (!addr || !desafio || desafio.address !== addr || desafio.exp < Date.now()) {
        throw new WalletVerifyError('O pedido de verificação expirou. Clique em verificar de novo.');
    }
    const recuperado = recuperarEnderecoPersonalSign(desafio.message, signature);
    if (recuperado !== addr) {
        throw new WalletVerifyError('A assinatura não foi feita por essa carteira. Selecione a conta certa na MetaMask e tente de novo.');
    }
    desafios.delete(user.id);
    const db = (0, database_1.getDb)();
    const removidos = db.transaction(() => {
        // Quem provou a posse fica com a carteira; cadastros de outros membros saem.
        const outros = db
            .prepare(`SELECT discord_user_id FROM registered_wallets WHERE wallet_address = ? AND discord_user_id <> ?`)
            .all(addr, user.id)
            .map((r) => r.discord_user_id);
        db.prepare(`DELETE FROM registered_wallets WHERE wallet_address = ? AND discord_user_id <> ?`).run(addr, user.id);
        const existente = db
            .prepare(`SELECT id FROM registered_wallets WHERE discord_user_id = ? AND wallet_address = ?`)
            .get(user.id, addr);
        if (existente) {
            db.prepare(`UPDATE registered_wallets
         SET verified_at = datetime('now'), signed_message = ?, assinatura = ?, source = 'assinatura', discord_username = ?
         WHERE id = ?`).run(desafio.message, String(signature), user.username, existente.id);
        }
        else {
            db.prepare(`INSERT INTO registered_wallets
         (discord_user_id, discord_username, wallet_address, source, signed_message, assinatura, created_at, verified_at)
         VALUES (?, ?, ?, 'assinatura', ?, ?, datetime('now'), datetime('now'))`).run(user.id, user.username, addr, desafio.message, String(signature));
        }
        return outros;
    })();
    return { address: addr, removidosDeOutros: removidos };
}
function listarCarteiras(userId) {
    return (0, database_1.getDb)()
        .prepare(`SELECT wallet_address AS address, verified_at AS verifiedAt, created_at AS createdAt
       FROM registered_wallets WHERE discord_user_id = ? ORDER BY verified_at IS NULL, id`)
        .all(userId);
}
function removerCarteira(userId, address) {
    const addr = normalizar(address);
    if (!addr)
        throw new WalletVerifyError('Endereço inválido.');
    const info = (0, database_1.getDb)()
        .prepare(`DELETE FROM registered_wallets WHERE discord_user_id = ? AND wallet_address = ?`)
        .run(userId, addr);
    if (info.changes === 0)
        throw new WalletVerifyError('Essa carteira não está no seu perfil.');
}
setInterval(() => {
    const now = Date.now();
    for (const [k, v] of desafios)
        if (v.exp < now)
            desafios.delete(k);
}, 5 * 60 * 1000).unref();
