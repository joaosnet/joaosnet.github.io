# Decisões do dono para o agente de melhoria

O agente (`scripts/portfolio_agent.py`) lê este arquivo em toda execução, junto com as
instruções dele. Só o dono muda este arquivo: o agente não escreve em `.github/`.

O arquivo é público. Nada de dado pessoal nem segredo aqui; para isso existe o segredo
`AGENT_OWNER_NOTES`.

Decisões de 4 de dezembro de 2026.

## Como trabalhar

- Encontre os problemas sozinho. Olhe o site como alguém que chega pela primeira vez, no
  celular e no computador, e corrija o que estiver errado sem esperar uma issue do dono.
- Uma issue do dono continua sendo pedido e tem prioridade.
- O que foi visto e não foi corrigido na execução vira issue, com a evidência.

## Para que serve o site

- Primeiro, conseguir uma vaga remota. A primeira tela fala com quem recruta.
- Depois, clientes de freela: eles precisam de um caminho curto e visível até `/services/`,
  sem disputar a primeira tela com a vaga.

## Visual

- A identidade atual fica: fundo escuro, ciano como destaque, as fontes e o tom técnico.
  Corrija erros; não redesenhe.
- O dono quer efeitos que impressionem quem entra: cursor próprio, respostas ao ponteiro,
  movimento bem feito. Eles combinam com o site, usam as cores do tema, não existem em telas
  de toque, respeitam "movimento reduzido" e podem ser desligados pelo visitante.
- Outros sites servem de inspiração, nunca de fonte: não copie imagens, fontes, textos nem o
  desenho de ninguém.

## Erros que não podem voltar

- Nada fica na frente da página quando ela abre. As perguntas ao visitante são opcionais,
  ficam num canto e fecham sem resposta. O aviso de métricas é uma linha na borda de baixo
  (ou o fim da barra de status em janelas largas), nunca uma caixa sobre o conteúdo.
- Mídia pesada não carrega sozinha: primeiro uma imagem leve, a animação só quando o
  visitante pede.
- Legenda, rótulo e imagem falam do mesmo projeto.
- Nome, botões e textos não ficam cortados no celular.

## Texto

- A história é em primeira pessoa e usa só fatos que já estão no site ou nos currículos. Não
  invente biografia, números nem datas; se faltar um dado, abra uma issue perguntando.
- Formatura em Engenharia de Computação na UFPA: prevista para 2027.
