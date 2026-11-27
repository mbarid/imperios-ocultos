# Impérios Ocultos

Jogo de estratégia de peças secretas em pixel art: capture o Estandarte rival.

**Jogar agora:** https://imperios-ocultos.onrender.com

- **Contra o bot:** batalha rápida (exército montado ao acaso) ou montagem manual arrastando as peças.
- **2 jogadores online:** um cria a sala e recebe um código de 4 letras; o outro entra com o código ou pelo link de convite.
- Quem cria a sala pode ligar o tempo por jogada (30 segundos; quem não mexer passa a vez).
- Se o rival sair ou fechar a aba no meio da partida, você escolhe entre continuar contra o bot ou encerrar.
- Animações de duelo, 5 temas de cor, cursor e menus no estilo do jogo, e a opção de as peças reveladas voltarem a se esconder.

## Rodar no computador

Precisa só do Python 3 (sem dependências):

```bash
python3 server.py
```

Depois abra http://localhost:8000. Para testar o modo online sozinho, abra duas janelas (uma delas anônima).

## Como funciona o online

O `server.py` guarda a partida inteira e envia a cada jogador só o que ele pode ver, então as peças
ocultas do rival nunca chegam ao navegador. A comunicação é por HTTP com espera longa (long-polling).
As salas ficam na memória do servidor e somem depois de 3 horas paradas.

## Versões

- `main`: versão com bot e com 2 jogadores online.
- `bot-mode`: versão só contra o bot (um site estático, sem servidor).

## Publicar no Render

O `render.yaml` já descreve o serviço (Python, plano gratuito, `python server.py`).
No Render: **New → Blueprint**, escolha este repositório e confirme.
