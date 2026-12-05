# Minhas Milhas — Leva 1 (base)

App pessoal para controlar pontos e milhas da família. Funciona no celular e no computador, abre na hora e continua funcionando sem internet. Os dados ficam numa planilha Google sua.

## O que veio nesta leva

| Tela | O que faz |
|---|---|
| **Carteira** | Saldo da família ou de cada pessoa, quanto vence em 90 dias, aviso do próximo vencimento, lista por programa |
| **Lançar (+)** | Entrou/Saiu, pessoa, programa, quantidade (teclado próprio), origem, data. Mostra na hora quando aquele crédito vai vencer pela regra do programa; dá para trocar a data se o extrato disser outra |
| **Saldo atual** | Cadastro do saldo que você já tem. Pode informar quanto vence e quando (do extrato). **Não entra no custo do milheiro** |
| **Programa** | Saldo por pessoa, chave "clube ativo", "status até", "última atividade", cada lote com vencimento, histórico com exclusão (toque duplo) |
| **Vencimentos** | Próximos 90 dias / 12 meses / todos, os que já passaram do prazo (botão "Dar baixa") e os que não vencem por clube/status |
| **Programas e regras** | Criar/editar programa: sigla, cor, tipo, prazo padrão ou próprio, "não vence com status", "clube interrompe", "renova com atividade", link do regulamento |
| **Mais** | Família (nomes e cores), vencimento padrão (24 meses, ajustável), sincronização, conta Google |

Regras já cadastradas: **Livelo** (clube interrompe), **LATAM Pass** (não vence com status), **Accor ALL** (renova 12 meses após a última atividade). Os demais seguem o padrão de 24 meses até você mudar.

## Pastas

```
MinhasMilhas/
├─ docs/      → o app (vai para o GitHub Pages)
├─ gas/       → o servidor (Apps Script)
├─ tests/     → testes automáticos
└─ LEIA-ME.md
```

## Testar agora, sem configurar nada

Na pasta `MinhasMilhas`, abra o terminal e rode:

```
python -m http.server 8000 -d docs
```

Abra `http://localhost:8000` e toque em **Experimentar só neste aparelho**. Tudo funciona, mas fica só nesse navegador. Depois, em *Mais › Levar para a nuvem*, os dados sobem para a planilha.

## Ligar a nuvem (uma vez, ~20 minutos)

### 1. Servidor (Apps Script)

```
cd MinhasMilhas
clasp create --type standalone --title "Minhas Milhas API" --rootDir gas
clasp push
clasp open
```

No editor, escolha a função **setup** e clique em **Executar**. Autorize. Ela cria a planilha *Minhas Milhas — Banco de dados* no seu Drive, com as abas e os programas iniciais.

### 2. Login Google (ID do cliente)

1. Abra <https://console.cloud.google.com>, crie o projeto **Minhas Milhas**.
2. *APIs e serviços › Tela de consentimento OAuth*: tipo **Externo**, nome "Minhas Milhas", seu e-mail. Em **Usuários de teste**, adicione o seu e-mail.
3. *Credenciais › Criar credenciais › ID do cliente OAuth › Aplicativo da Web*.
   Em **Origens JavaScript autorizadas**, adicione:
   - `https://denisjuunior.github.io`
   - `http://localhost:8000` (para testar no computador)
4. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`).

### 3. Propriedades do script

No Apps Script: *Configurações do projeto › Propriedades do script*:

| Propriedade | Valor |
|---|---|
| `CLIENT_ID` | o ID do passo 2 |
| `EMAILS_PERMITIDOS` | seu e-mail Google |

(`PLANILHA_ID` já foi preenchida pelo setup.) Rode **diagnostico** para conferir.

### 4. Publicar o servidor

*Implantar › Nova implantação › App da Web*
- Executar como: **Eu**
- Quem pode acessar: **Qualquer pessoa**

Copie a URL que termina em `/exec`.

> "Qualquer pessoa" só deixa o endereço acessível. Cada pedido precisa de um login Google válido **deste app** e de um e-mail da lista `EMAILS_PERMITIDOS`; sem isso o servidor não devolve nada.

### 5. Configurar o app

Edite `docs/config.js`:

```js
API_URL: 'https://script.google.com/macros/s/…/exec',
CLIENT_ID: '…apps.googleusercontent.com',
```

### 6. Publicar o app (GitHub Pages)

1. Crie o repositório `minhas-milhas` em github.com/denisjuunior (público — o código fica visível, os seus dados não, eles estão na planilha).
2. Envie a pasta inteira.
3. *Settings › Pages*: Branch **main**, pasta **/docs**.
4. Em 1–2 minutos o app está em `https://denisjuunior.github.io/minhas-milhas/`.

### 7. Instalar

- **Android / Chrome no computador**: abra o endereço › menu › **Instalar app**.
- **iPhone**: Safari › Compartilhar › **Adicionar à Tela de Início**.

## Como funciona por dentro

- O app guarda tudo no aparelho (IndexedDB) e lê de lá: abre instantâneo e funciona offline.
- Cada alteração entra numa fila e sobe para a planilha em segundo plano; vale a alteração mais recente.
- O saldo nunca é digitado: é a soma dos lançamentos. Cada crédito vira um **lote** com vencimento; saídas consomem primeiro o lote que vence antes.
- Abas da planilha: Membros, Programas, Contas (pessoa × programa: clube, status, última atividade), Movimentos, Config.

## Testes automáticos

```
node --test tests/*.test.js          # 23 testes: regras de vencimento e servidor
python tests/ui_test.py              # teste no navegador (precisa de Playwright)
```

## Ao atualizar o app numa próxima leva

Troque a versão em `docs/sw.js` (`VERSAO`) e os `?v=` do `index.html`, para o celular baixar a versão nova.

## Próximas levas

2. Sala VIP (aba fixa) + cofre de senhas
3. Clubes com crédito automático, custo do milheiro, transferências com bônus e histórico
4. IA (Gemini): importar extrato/print com Ctrl+V, arte do cartão, logos
5. Promoções (varredura diária), metas de viagem e radar
