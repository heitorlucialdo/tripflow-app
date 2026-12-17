# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Grupos de amigos no Brasil que viajam juntos, e também quem viaja sozinho. Maiores de 18 anos, falando português do Brasil. Uma pessoa costuma organizar e convida as outras por link; todas precisam de conta.

O app é usado em dois momentos que pesam igual:
- **Antes da viagem**, em casa e com calma: montar o roteiro com a IA, convidar amigos, votar nos passeios.
- **Durante a viagem**, na rua, no celular, com pressa e internet ruim: ver o roteiro do dia, lançar um gasto, achar o grupo no mapa, mandar fotos.

## Product Purpose

Juntar num lugar só tudo o que um grupo usa numa viagem: roteiro, votação, gastos divididos com acerto por Pix, fotos do grupo, mapa e localização ao vivo. A IA (a assistente Renata) monta e ajusta o roteiro e lança gastos a partir de texto, voz, foto de nota ou documento.

Sucesso é o grupo viajar sem precisar de WhatsApp, planilha e outro app de contas ao mesmo tempo, e chegar ao fim da viagem com as contas fechadas sem discussão.

## Positioning

Tudo num lugar só e com IA: o mesmo app que planeja o roteiro com o grupo também divide as contas, guarda as fotos e mostra onde cada um está. Quem junta WhatsApp, Splitwise e Google Maps não tem a IA que conhece a viagem inteira (roteiro, datas, gastos e pessoas) para agir sobre ela.

## Operating Context

- Celular primeiro: o mesmo código roda como site (PWA na Vercel) e como app instalado no iPhone e no Android (Capacitor). Também abre no computador.
- Na viagem a conexão cai; os dados do grupo se atualizam em tempo real quando ela volta.
- Convites chegam por link no WhatsApp.
- Pagamentos entre amigos são por Pix; valores em reais.

## Capabilities and Constraints

- Login com Google ou e-mail; cadastro com nome, usuário, nascimento e CPF opcional; aceite de termos e política.
- Viagens com origem, destino, datas, hospedagem e estilo de roteiro (econômico, médio, premium, personalizado).
- Roteiro por dia com horários, votação (vou, não vou, vou em outro), mapa com rotas e globo da viagem.
- Gastos com divisão e acerto calculado no servidor; chave Pix de cada membro.
- Fotos do grupo, localização ao vivo criptografada e só com autorização, chat com a Renata (texto, voz, foto, PDF e Word), busca de passagens.
- Denunciar e bloquear; autorização separada para IA, localização e novidades; baixar dados e excluir conta.
- Tema claro e escuro.
- Sem dados de exemplo: todo conteúdo vem do banco ou da IA.
- Em aberto: o nome definitivo, o logo e os planos pagos ainda não foram decididos. O nome "TripFlow" vai mudar.

## Brand Commitments

- Passar confiança e organização, principalmente onde há dinheiro e localização.
- Texto em português simples, direto, sem jargão.
- A assistente de IA se chama Renata, da ZordIA (empresa dona do app).
- Home aprovada em 07/12/2026, com e sem viagem; preservar.

## Evidence on Hand

- Referências de telas do cadastro de viagem em `referencias-ui/` (nome, destino, datas, hospedagem, com quem, interesses, ritmo, permissões).
- Não há depoimentos, números de uso nem preços para mostrar; não inventar.

## Product Principles

1. Uma coisa por vez na tela: a pessoa na rua precisa achar o que quer com uma mão e em segundos.
2. Dinheiro e localização são assuntos sérios: sempre claros, conferíveis e com o controle na mão de quem usa.
3. O grupo decide junto: toda escolha importante mostra quem votou e quem pagou.
4. A IA ajuda, a pessoa confirma: nada que a IA propõe vale sem o toque de alguém.
