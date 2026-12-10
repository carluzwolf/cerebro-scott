# 🧠 Cérebro do Scott

Painel **só de leitura** da memória do bot Scott (Billie Global BR).

Mostra, ao vivo, quem o Scott conhece, o que ele sabe de cada pessoa
(nome, cargo, notas, fatos, últimas trocas, humor de -5 a +5) e como ele
trata cada um — além do estado do bot (grupos, marcas, avisos de menção
no Status, DMs da campanha).

## Como funciona

- Site estático (GitHub Pages), sem servidor próprio.
- Lê o Firebase Realtime Database do site (nós `scott/memory` e
  `scott/state`) com login anônimo — as mesmas regras que o bot usa.
- **Não escreve nada**: não há botão de editar, e o bot sobrescreveria
  qualquer edição externa na próxima vez que salvasse a memória.
- Não precisa vincular o número de novo: o site lê o Firebase direto,
  sem tocar no bot.

## Privacidade

O link do site é público — quem tiver o endereço vê a memória do Scott.
Não compartilhe o link. A chave do Firebase no `firebase-config.js` é
só um identificador público do projeto (não é senha); o que protege os
dados são as regras do Firebase.

## Arquivos

- `index.html` — estrutura da página
- `styles.css` — visual (preto + vermelho do Billie Global BR)
- `app.js` — leitura do Firebase e renderização
- `firebase-config.js` — gerado por script a partir do `config.json`
  do bot (só `apiKey` + `databaseURL`, nunca chaves de API do bot)
