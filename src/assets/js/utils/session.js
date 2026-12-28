/**
 * @author Luuxis
 * Luuxis License v1.0 (voir fichier LICENSE pour les détails en FR/EN)
 *
 * Session helpers for the Marandara fork. The previous launcher renewed
 * Microsoft tokens with a safety margin and revalidated the account on Play.
 */
const { Microsoft } = require('minecraft-java-core');

const SESSION_SAFETY_MS = 60 * 60 * 1000;

async function refreshMicrosoftAccount(clientId, account) {
    if (!account || account?.meta?.type !== 'Xbox') return account;

    const expiresAt = Number(account?.meta?.access_token_expires_in) || 0;
    const needsRefresh = Date.now() + SESSION_SAFETY_MS >= expiresAt;
    const payload = needsRefresh
        ? { ...account, meta: { ...account.meta, access_token_expires_in: 0 } }
        : account;

    return await new Microsoft(clientId).refresh(payload);
}

export {
    refreshMicrosoftAccount as refreshMicrosoftAccount,
    SESSION_SAFETY_MS as SESSION_SAFETY_MS
};
