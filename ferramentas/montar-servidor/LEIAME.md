# Montador do servidor do Palpito

Monta o servidor oficial do Palpito no Discord: cargos, categorias, canais com permissões, ajustes do servidor e mensagens de boas-vindas. Roda no seu computador.

```
npm run montar-servidor
```

Abre `http://localhost:3210` no navegador. Requer só o Node 18+, sem `npm install`.

1. **Conectar:** cole o token do bot (Discord Developer Portal → seu app → Bot → Reset Token) ou use **Usar o .env do bot**. O token fica só na memória do programa. Ele não é salvo e não sai do computador, a não ser para o próprio Discord.
2. **Adicionar o bot:** crie um servidor vazio no Discord e use o botão **Adicionar o bot ao servidor**. Esse link pede Administrador para a montagem; depois dá para tirar.
3. **Escolher e montar:** escolha o servidor, confira a prévia e toque em **Montar o servidor**. O progresso aparece na hora.

Rodar de novo não duplica nada: o que já existe com o mesmo nome fica como está. O `#geral` que todo servidor novo traz não é apagado. Se quiser, apague-o à mão.

**Onde mudar o servidor:** `estrutura.js` (cargos, categorias, canais, permissões e textos das mensagens).

**Depois de montar, no Discord:**
- `/dono`: escolher este servidor como oficial da liga.
- `/servidor canais`: canal da rodada e dos resultados.
- `/comunidade-config canal-resumo` e `/equipe canais`: anúncios, alertas e backup.
- `/setup-painel`, `/ticket setup` e `/setup-loja`.

A página só aceita conexões do próprio computador (`localhost`). Para testar sem o Discord de verdade, aponte `DISCORD_API` para um servidor falso.
