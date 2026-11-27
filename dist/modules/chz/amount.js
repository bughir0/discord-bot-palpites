"use strict";
const DECIMALS = 18;
const WEI_PER_CHZ = 10n ** BigInt(DECIMALS);
/** Aceita "50", "50.5", "0,75" e devolve o valor em wei. Lança erro com texto pronto pro usuário. */
function parseChz(input) {
    const raw = String(input ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(raw)) {
        throw new Error('Valor inválido. Use apenas números, por exemplo `50` ou `12.5`.');
    }
    const [intPart, decPart = ''] = raw.split('.');
    if (decPart.length > DECIMALS) {
        throw new Error(`CHZ aceita no máximo ${DECIMALS} casas decimais.`);
    }
    const padded = (decPart + '0'.repeat(DECIMALS)).slice(0, DECIMALS);
    return BigInt(intPart) * WEI_PER_CHZ + BigInt(padded);
}
/** Converte wei em texto amigável (pt-BR), sem zeros à direita: 1234500000000000000000 -> "1.234,5" */
function formatChz(wei, decimals = 4) {
    const value = toBigInt(wei);
    const negative = value < 0n;
    const abs = negative ? -value : value;
    const inteiro = abs / WEI_PER_CHZ;
    const resto = abs % WEI_PER_CHZ;
    const casas = resto
        .toString()
        .padStart(DECIMALS, '0')
        .slice(0, Math.max(0, Math.min(DECIMALS, decimals)))
        .replace(/0+$/, '');
    return `${negative ? '-' : ''}${inteiro.toLocaleString('pt-BR')}${casas ? `,${casas}` : ''}`;
}
function formatChzLabel(wei, decimals = 4) {
    return `${formatChz(wei, decimals)} CHZ`;
}
/** Aceita BigInt, número inteiro, decimal string em wei ou hex "0x..." do RPC. */
function toBigInt(value) {
    if (typeof value === 'bigint')
        return value;
    if (typeof value === 'number') {
        if (!Number.isInteger(value))
            throw new Error('Valores em wei não podem ser float.');
        return BigInt(value);
    }
    const raw = String(value ?? '0').trim();
    if (raw === '')
        return 0n;
    return BigInt(raw);
}
function toWeiString(value) {
    return toBigInt(value).toString();
}
/** Multiplica um valor em wei por um multiplicador decimal (ex.: "1.8") sem perder precisão. */
function multiplyWei(wei, multiplier) {
    const raw = String(multiplier ?? '1').trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(raw))
        throw new Error('Multiplicador inválido.');
    const [intPart, decPart = ''] = raw.split('.');
    const scale = 10n ** BigInt(decPart.length);
    const scaled = BigInt(intPart) * scale + BigInt(decPart || '0');
    return (toBigInt(wei) * scaled) / scale;
}
function isValidMultiplier(value) {
    const raw = String(value ?? '').trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(raw))
        return false;
    return Number(raw) >= 1 && Number(raw) <= 100;
}
module.exports = {
    DECIMALS,
    WEI_PER_CHZ,
    parseChz,
    formatChz,
    formatChzLabel,
    toBigInt,
    toWeiString,
    multiplyWei,
    isValidMultiplier,
};
