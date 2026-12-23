import { parseAvatar } from './avatar.js';

// Como uma conta aparece para os outros e para ela mesma: o nome escolhido ou o @usuário
export const displayName = profile => profile?.display_name || profile?.username || 'Alguém';

// O que src/ui/avatar.js desenha. Sem conta (convidado), null.
export const personOf = profile => profile && { name: displayName(profile), avatar: parseAvatar(profile.avatar_url) };
