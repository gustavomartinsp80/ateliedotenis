/* ──────────────────────────────────────────────────────────────────────
   Conteúdo da Central de Ajuda do Ateliê do Tênis.

   Texto versionado junto com o sistema: a ajuda sobe no mesmo deploy da
   funcionalidade que ela explica.

   Cada artigo:
     slug      · endereço (#ajuda/slug). Não mude depois de publicado.
     titulo    · como aparece na lista
     categoria · id de AJ_CATEGORIAS
     resumo    · uma linha, aparece na lista e na busca
     tags      · palavras que a pessoa digitaria na busca mas não estão no texto
     telas     · telas em que o artigo aparece em "Sobre esta tela" ao clicar no ?
     papeis    · funções que veem o artigo (sem o campo: todas). O administrador vê tudo.
     admin     · true = só administrador
     corpo     · ## título · ### subtítulo · - lista · 1. numerada · **negrito** · `código`
                 > aviso · [texto](slug-de-outro-artigo) ou [texto](#tela) · | tabela |
                 ![legenda](imagem.webp)

   Passo a passo animado:
     :::passos Título
     1. imagem.webp | tela.ponto | o que a pessoa faz neste passo
     :::
   O ponto vem de ajuda_pontos.js, medido na tela real pelo capturador
   (ferramentas/ajuda_prints.py). Passo sem ponto mostra só a imagem.
   As telas dos prints são do cenário de demonstração: nomes, telefones e
   valores são inventados.
   ────────────────────────────────────────────────────────────────────── */

window.AJ_CATEGORIAS = [
  { id:"inicio",     titulo:"Primeiros passos",        desc:"como o sistema se organiza" },
  { id:"atendimento",titulo:"Atendimento no box",      desc:"abrir OS, etiqueta, WhatsApp", papeis:["atendente","gerente"] },
  { id:"fluxo",      titulo:"Fluxo dos pares",         desc:"do box à central e de volta", papeis:["atendente","central","gerente"] },
  { id:"entrega",    titulo:"Entrega e pagamento",     desc:"avisar, receber, entregar", papeis:["atendente","gerente"] },
  { id:"caixa",      titulo:"Caixa do dia",            desc:"vendas no balcão e saídas", papeis:["atendente","gerente"] },
  { id:"painel",     titulo:"Painel e avisos",         desc:"o que precisa de atenção", papeis:["atendente","central","gerente"] },
  { id:"gestao",     titulo:"Gestão",                  desc:"relatórios, clientes, financeiro, notas", papeis:["contador","gerente"] },
  { id:"config",     titulo:"Configurações",           desc:"lojas, serviços, usuários", admin:true }
];

window.AJ_ARTIGOS = [

/* ═══════════════════ PRIMEIROS PASSOS ═══════════════════ */
{
  slug:"visao-geral",
  titulo:"Como o sistema se organiza",
  categoria:"inicio",
  resumo:"O caminho de um par: da entrada no box até o cliente retirar.",
  tags:["começar","primeiro acesso","menu","navegação","onde fica","etapas"],
  telas:["painel"],
  corpo:`
O sistema registra o mesmo caminho que o par já faz no Ateliê: entra no box, é lavado ou consertado (no próprio box ou na Central de Operações), volta e é retirado pelo cliente.

## O caminho de um par

1. O cliente deixa o tênis no box. A atendente abre uma **ordem de serviço (OS)** com os pares e os serviços. Cada par ganha um código, por exemplo \`CTU-0012-1\` (loja, número da OS e número do par), que sai impresso na etiqueta.
2. Se o par vai para a central, ele espera no box até a saída do motoboy e é marcado como **Enviado à central**. Se é feito no box, segue direto para **Em serviço**.
3. Na central, quem recebe marca **Recebido, iniciar** e, ao terminar, **Concluir**.
4. O par volta ao box. A atendente marca **Chegou no box** e avisa o cliente pelo WhatsApp.
5. O cliente vem buscar, paga o que falta e a atendente registra a **entrega**.

> Cada clique fica gravado com data, hora e quem fez. É isso que alimenta os prazos do Painel, os avisos do dia e os relatórios de tempo em cada etapa. Marque na hora em que acontece.

## As etapas

| Etapa | Onde o par está | Quem marca |
| --- | --- | --- |
| Recebido | No box, acabou de entrar | Sistema, ao salvar a OS |
| Enviado à central | No trajeto para a central | Atendente do box |
| Em serviço | Na central (ou no box, se for feito lá) | Central (ou atendente) |
| Pronto | Pronto na central, esperando voltar | Central |
| No box p/ retirada | Na loja, esperando o cliente | Atendente do box |
| Entregue | Com o cliente | Atendente do box |

Pares feitos no próprio box pulam o envio: Recebido › Em serviço › Pronto p/ retirada › Entregue.

## O que é cada tela

| Tela | Para que serve |
| --- | --- |
| Painel | O que precisa de atenção hoje: atrasados, vencendo, prontos parados |
| Nova OS | Abrir a ordem de serviço quando o cliente deixa o tênis |
| Ordens | Todas as OS, com busca por nome, telefone ou número |
| Fluxo dos pares | Onde cada par está agora, com os botões para mudar de etapa |
| Caixa do dia | O que entrou e saiu de dinheiro na loja hoje |
| Avisos do dia | O resumo das 7h30 (administrador) |
| Relatórios, Clientes, Financeiro, Notas fiscais | Gestão (administrador e contador) |
| Configurações | Lojas, serviços, preços, mensagens e usuários (administrador) |

:::passos Onde ficam as coisas
1. painel.webp | painel.menu | O **menu da esquerda** leva a todas as telas da sua função. A seta no topo dele recolhe o menu para ganhar espaço.
2. painel.webp | painel.ajuda | O **?** abre esta ajuda de qualquer tela. A tecla \`?\` faz o mesmo.
3. painel.webp | painel.busca | A **busca** acha uma OS pelo número, pelo lacre, pelo nome ou pelo telefone do cliente. Atalho: tecla \`/\`.
4. painel.webp | painel.unid | O **seletor de unidade** filtra as telas por loja. A atendente vê só a loja dela.
5. painel.webp | painel.eu | Clicando na sua **foto ou nome** você abre o Meu perfil, onde troca a foto, o nome e a senha.
:::

> Cada função vê o que usa: a atendente vê a loja dela; a central vê a produção de todas as lojas; o contador vê financeiro, relatórios e notas. Veja em [Quem vê o quê](funcoes).
`
},
{
  slug:"funcoes",
  titulo:"Quem vê o quê (funções)",
  categoria:"inicio",
  resumo:"Administrador, gerente, atendente do box, Central de Operações e contador.",
  tags:["perfil","permissão","acesso","papel","função","atendente","contador","central","administrador","gerente"],
  corpo:`
Cada pessoa entra com o próprio e-mail e senha. O que ela vê depende da **função** escolhida pelo administrador em Configurações › Usuários. As telas de cada função podem ser ajustadas em Configurações › Permissões por perfil; a tabela abaixo mostra o padrão.

| Função | O que vê | O que pode fazer |
| --- | --- | --- |
| Administrador | Tudo, de todas as lojas | Tudo, inclusive configurações, financeiro e usuários |
| Gerente | Todas as lojas (ou só as marcadas no cadastro), financeiro, relatórios, equipe e notas | O mesmo que a atendente em qualquer loja, mais lançar e pagar despesas, marcar quem fez cada serviço e fechar a semana da equipe |
| Atendente do box | Só as lojas dela, uma ou mais (sem os pagamentos da equipe) | Abrir OS, enviar à central, receber de volta, avisar, receber pagamento, entregar, caixa do dia, pedir cancelamento |
| Central de Operações | Os pares de todas as lojas (sem cadastro de clientes, financeiro, caixa ou equipe) | Receber os pares que chegam, iniciar, concluir |
| Contador | Financeiro, relatórios e notas fiscais | Consultar, exportar, registrar notas emitidas |

## O que cada uma pode marcar no fluxo

- **Atendente:** Enviar à central, Chegou no box, Entregar. Nos pares feitos no próprio box, todas as etapas.
- **Central:** Recebido, iniciar · Concluir · e voltar a etapa se marcou errado.
- **Gerente e administrador:** qualquer etapa, para corrigir.

> Só o administrador cancela OS, altera valores, muda a loja, o número ou a data de entrada de uma OS, mexe em pagamento já lançado, muda configurações, cadastra a equipe e vê o relatório de descontos. O gerente e as outras funções pedem o cancelamento e ele aprova. Isso vale mesmo que a tela seja liberada, porque a trava está no banco. A atendente não vê OS de outra loja nem, no padrão, o financeiro. Os clientes, porém, são um cadastro único: ao digitar o WhatsApp de quem já foi em outra loja, o nome aparece sozinho. Veja [Cliente que já veio antes](cliente-cadastrado).
`
},
{
  slug:"entrar-e-senha",
  titulo:"Entrar, trocar a senha e Meu perfil",
  categoria:"inicio",
  resumo:"Primeiro acesso, senha esquecida, foto e nome de exibição.",
  tags:["login","senha","esqueci","perfil","foto","nome","sair","entrar","trocar senha"],
  telas:["perfil"],
  corpo:`
## Entrar

Abra o endereço do sistema, digite o seu e-mail e a senha e clique em **Entrar**. O olho ao lado da senha mostra o que você digitou.

No primeiro acesso, troque a senha provisória que recebeu: clique na sua foto (ou nas iniciais) no canto de baixo do menu e vá em **Senha de acesso**.

## Esqueci minha senha

1. Na tela de entrada, clique em **Esqueci minha senha**.
2. Digite o seu e-mail. Chega um link para criar uma senha nova.
3. Abra o link no mesmo aparelho e escolha a senha nova.

> A senha precisa de pelo menos 8 caracteres, com letras e números. Ninguém do Ateliê deve pedir a sua senha: o administrador consegue mudar a sua função sem ela.

## Meu perfil

:::passos Trocar foto, nome e senha
1. perfil.webp | perfil.foto | **Trocar foto:** escolha uma imagem. O sistema reduz o tamanho sozinho.
2. perfil.webp | perfil.nome | **Nome de exibição:** é o nome que aparece no menu, na auditoria e nas OS que você registra. Clique em Salvar.
3. perfil.webp | perfil.senha | **Senha de acesso:** digite a senha atual, a nova duas vezes e clique em Alterar senha.
:::

O e-mail, a função e a loja só o administrador altera, em Configurações › Usuários.

## Sair

Use **Sair** no canto de baixo do menu (no celular, em Mais). Em computador compartilhado da loja, saia ao fim do turno: o que você registra fica no seu nome.
`
},
{
  slug:"buscar-na-ajuda",
  titulo:"Achar a resposta rápido",
  categoria:"inicio",
  resumo:"O ? do topo, a busca por frase e os atalhos de teclado.",
  tags:["ajuda","manual","dúvida","como faço","atalho","teclado"],
  telas:["ajuda"],
  corpo:`
## O ? de qualquer tela

O **?** no topo abre a janela "Em que podemos ajudar?". Escreva do jeito que você falaria, por exemplo "avisar o cliente" ou "imprimir etiqueta", e escolha o artigo com as setas e Enter.

:::passos Buscar na ajuda
1. ajuda_janela.webp | ajuda.campo | Escreva o que você quer fazer. A lista vai mudando enquanto você digita.
2. ajuda_janela.webp | ajuda.tela | Antes de digitar, aparecem os artigos **sobre a tela em que você está** e os mais procurados.
3. ajuda_janela.webp | ajuda.todos | **Ver todos os artigos** abre a lista completa por tema.
:::

Nas telas também há o **?** pequeno ao lado de alguns títulos e campos. Ele explica só aquele item, sem sair da tela.

## Atalhos de teclado

| Tecla | O que faz |
| --- | --- |
| \`?\` | Abre a ajuda |
| \`/\` | Vai para a busca de OS, lacre ou cliente |
| \`N\` | Abre uma Nova OS |
| \`Ctrl\` + \`Enter\` | Salva a Nova OS |
| \`Esc\` | Fecha janelas |

## No celular

O **?** fica no topo, ao lado da busca. A Central de ajuda também está em **Mais**, no fim da lista.
`
},
{
  slug:"nova-versao",
  titulo:"Aviso de nova versão do sistema",
  categoria:"inicio",
  resumo:"A faixa \"Nova versão disponível\" e o botão Atualizar agora.",
  tags:["atualizar","atualização","nova versão","recarregar","versão","faixa","aviso","f5"],
  corpo:`
Quando sai uma melhoria no sistema, aparece uma faixa escura na parte de baixo da tela: **Nova versão do sistema disponível**, com o botão **Atualizar agora**.

- Você pode terminar o que está fazendo e clicar quando for melhor. Nada muda sozinho.
- Ao clicar, a página recarrega já na versão nova. O que estiver sendo digitado na Nova OS fica guardado.
- O sistema confere se há versão nova a cada poucos minutos e sempre que você volta para a aba dele.

> No celular, a faixa aparece logo acima da barra de menu.
`
},
{
  slug:"celular",
  titulo:"Usar no celular e instalar na tela inicial",
  categoria:"inicio",
  resumo:"Barra de baixo, menu Mais e o atalho como aplicativo.",
  tags:["celular","iphone","android","instalar","app","tela inicial","mobile"],
  corpo:`
O sistema funciona no navegador do celular, do jeito que está no computador, com as telas ajustadas.

## A barra de baixo

No celular, as telas mais usadas ficam na barra de baixo. O botão **+ Nova OS** fica no meio. Todo o resto (Configurações, Meu perfil, tema escuro, Sair, esta ajuda) está em **Mais**.

:::passos Navegar no celular
1. celular.webp | cel.nova | **Nova OS** abre o formulário de uma ordem de serviço.
2. celular.webp | cel.mais | **Mais** abre a lista com todas as outras telas, o seu perfil e o Sair.
3. celular.webp | cel.ajuda | O **?** abre a ajuda.
:::

## Instalar como aplicativo

- **iPhone (Safari):** botão Compartilhar › Adicionar à Tela de Início.
- **Android (Chrome):** menu ⋮ › Instalar app (ou Adicionar à tela inicial).

O ícone do Ateliê aparece junto com os outros aplicativos. No iPhone, as notificações só funcionam com o sistema instalado assim. Veja [Ativar notificações](notificacoes).
`
},

/* ═══════════════════ ATENDIMENTO NO BOX ═══════════════════ */
{
  slug:"abrir-os",
  titulo:"Abrir uma ordem de serviço",
  categoria:"atendimento",
  resumo:"Cliente, pares, serviços, pagamento e salvar: a OS do começo ao fim.",
  tags:["nova os","abrir","cadastrar","receber tênis","entrada","ordem","criar os","retroativa","data antiga","esqueci de lançar","esqueci de emitir"],
  telas:["nova"],
  papeis:["atendente","gerente"],
  corpo:`
A OS é aberta na hora em que o cliente deixa o tênis. Leva menos de um minuto com cliente que já veio, e é ela que gera o código de cada par, a etiqueta e a mensagem de WhatsApp.

## Passo a passo

:::passos Abrir a OS
1. nova_vazia.webp | nova.tel | Digite o **WhatsApp do cliente** com DDD. Se ele já veio, o nome aparece sozinho. Cliente com número de fora do Brasil: comece com **+** e o código do país (ex.: +43 664 3965104).
2. nova_vazia.webp | nova.nome | Confira o **nome**. CPF e e-mail são opcionais: só peça se o cliente quiser nota fiscal.
3. nova_vazia.webp | nova.item | Escolha o **item** (tênis, sapato, sapatilha, bota, bolsa, camisa, calça, bermuda...), a cor, o número e a marca. A marca vem com sugestões.
4. nova_vazia.webp | nova.central | **Enviar este par para a central:** marque se o serviço for feito na central. Desmarcado, o par é feito no box.
5. nova_vazia.webp | nova.servico | Toque nos **serviços** do par. Dá para marcar vários. O preço e o prazo de cada um aparecem no botão.
6. nova_cheia.webp | nova2.addPar | Mais de um par? **+ Adicionar outro tênis / par**. Para um par igual, use **Duplicar par**.
7. nova_cheia.webp | nova2.pag | Escolha como o cliente vai **pagar**: na retirada, tudo agora ou uma parte. Veja [Pagamento na entrada e desconto](pagamento-entrada).
8. nova_cheia.webp | nova2.resumo | Confira o **resumo**: total, quanto foi pago, quanto falta e a previsão de entrega.
9. nova_cheia.webp | nova2.salvar | Clique em **Salvar OS** (ou \`Ctrl\` + \`Enter\`). A OS abre na tela com o WhatsApp e as etiquetas prontos.
:::

## Campos obrigatórios

Os campos com **\\*** são obrigatórios: unidade, WhatsApp, nome e pelo menos um serviço em cada par. Se faltar algo, o sistema avisa ao salvar e marca o campo.

## Fotos e observações

- **Fotos do par:** tire foto de manchas, rasgos e detalhes antes do serviço. Protege a loja em caso de reclamação. As fotos são reduzidas para ocupar pouco espaço.
- **Observação do par:** o que a central precisa saber ("cuidado com a costura do calcanhar").
- **Deixou palmilha / Deixou cadarço:** marque para ninguém esquecer de devolver.

## A previsão de entrega

O sistema calcula sozinho: pega o serviço de maior prazo do par e conta os **dias úteis** pelo calendário da loja (domingos, feriados e dias em que a loja fecha não contam). Quando a OS tem vários pares, a previsão da OS é a do par que fica pronto por último.

## Lista de serviço (folha da bancada)

Em **Fluxo**, toque na aba **Lista de serviço**. Ela mostra todos os pares que ainda não ficaram prontos, separados por tipo de serviço (Lavagem, Consertos, Pintura, Renovação, Tingimento), do mais urgente para o menos. Cada linha tem a OS, o lacre, o par, o serviço e a entrega; atrasados em vermelho, os de hoje em laranja. Par com serviço misturado aparece em cada grupo, com o aviso "também: …".

- **Na tela:** use as abas e a busca por OS ou lacre. O quadradinho marca aquele serviço como feito (fica registrado na OS). Quando todos os serviços do par estiverem feitos, aparece **marcar pronto**.
- **No papel:** **Imprimir todas as folhas (A4)** gera uma folha por tipo de serviço, para deixar uma em cada bancada. O botão **Imprimir** de cada grupo gera só aquela folha.
- Use o seletor de unidade no topo para a lista de uma loja só.

## Editar uma OS já lançada

Telefone errado, cor trocada ou o cliente pediu mais um serviço depois? Abra a OS e clique em **Editar OS** (só enquanto ela está aberta).

1. Corrija o nome, o **WhatsApp**, a observação ou os dados de cada par (item, cor, número, marca, lacre).
2. Para incluir um serviço, use **+ incluir serviço…** no par. O novo total aparece embaixo.
3. Escreva o **motivo** e clique em **Salvar alterações**. Fica registrado em "Alterações nesta OS", com data, quem fez e o motivo.

**Lacre de plástico numerado:** se o lacre colocado no par tem outro número, corrija no campo **Lacre**. Se o número já estiver em outro par em aberto (lotes diferentes podem repetir), o sistema mostra em qual OS ele está e pergunta se quer usar assim mesmo.

Atendente e gerente podem corrigir dados e **incluir** serviços. **Tirar** serviço ou **mudar preço** só o administrador, porque baixa o valor da OS. A previsão não muda sozinha: se o serviço novo pede mais tempo, use **Mudar previsão**.

## Cliente desistiu: cancelar a OS

Abra a OS e clique em **Solicitar cancelamento** (o administrador vê **Cancelar OS**). Escreva o motivo. Se o cliente já tinha pago, marque **Devolver** e escolha como o dinheiro voltou: a devolução sai do caixa do dia. O cancelamento só vale depois que um administrador aprovar.

## Número do talão de papel

Quando o cliente fizer questão do número do papel, marque **Usar o número do talão de papel** na Nova OS e digite o número. A OS fica com P na frente (ex.: CTU-P0312). O sistema não deixa repetir.

## Mudar a previsão depois

Se a semana tem feriado, falta material ou o cliente pediu outra data, a previsão pode ser mudada na própria OS:

1. Abra a OS e, no par, clique em **Mudar previsão** (ao lado da data de entrega).
2. Escolha a **nova data** (não pode ser antes de hoje) e escreva o **motivo**. Ele é obrigatório. Os botões *Feriado*, *Pedido do cliente* e outros preenchem o motivo mais rápido.
3. Clique em **Salvar nova previsão**. O par ganha a marca *data alterada* e a linha "Previsão alterada de… para… em… por… · motivo".
4. Use **WhatsApp: avisar nova data** para mandar a mensagem ao cliente. O selo verde mostra quando o aviso foi aberto e por quem.

Atendente, gerente e administrador podem mudar; a central e o contador não. O histórico das mudanças não pode ser apagado e também fica na Auditoria. Se o feriado vale para todo mundo, o melhor é cadastrar o dia em Configurações › Unidades, assim as próximas OS já saem com a data certa.

## Esqueceu de lançar no dia?

Se o cliente deixou os pares num dia e a OS só está sendo lançada depois, marque **Lançar com data retroativa** em *Entrada do cliente*. Informe a data em que o cliente deixou (até 90 dias atrás) e escreva o motivo, por exemplo "esqueci de emitir no dia".

- A entrada, a previsão de entrega e o sinal pago (se houver) ficam com a data informada.
- A OS mostra quando foi lançada de verdade, por quem e o motivo.
- Se o mês daquela data já estiver fechado no financeiro, não dá para registrar sinal: lance a OS como *Paga na retirada*.

> O formulário guarda o que você digitou se a tela recarregar. Para começar do zero, use **Limpar formulário** no fim da página.

## Depois de salvar

A OS abre com os botões **WhatsApp: enviar OS**, **Baixar PDF** e **Etiqueta**. Mande a OS para o cliente na hora (ele fica com o comprovante) e imprima a etiqueta de cada par. Veja [Mandar a OS no WhatsApp](whatsapp-os) e [Imprimir a etiqueta do par](etiqueta).
`
},
{
  slug:"cliente-cadastrado",
  titulo:"Cliente que já veio antes",
  categoria:"atendimento",
  resumo:"O WhatsApp preenche nome, CPF e e-mail de quem já tem cadastro.",
  tags:["cadastro","cliente antigo","recorrente","telefone","celular","cpf","email","preencher sozinho"],
  telas:["nova"],
  papeis:["atendente","gerente"],
  corpo:`
Os clientes ficam num **cadastro único**, compartilhado por todas as lojas. A chave é o WhatsApp.

## Como funciona

1. Na Nova OS, digite o WhatsApp do cliente.
2. Se ele já tem cadastro (em qualquer loja), aparece "Cliente já cadastrado" embaixo do campo e o nome, o CPF e o e-mail são preenchidos. Cliente novo mostra "Cliente novo: o cadastro é criado ao salvar a OS".
3. Confira com o cliente. Se algo mudou, corrija ali mesmo: ao salvar a OS, o cadastro é atualizado.

Cliente novo entra no cadastro sozinho quando a primeira OS é salva. A data da primeira visita é a dessa OS.

> A atendente consulta o cadastro só pelo WhatsApp digitado. Não existe lista de clientes para a atendente: a tela Clientes é do administrador.

## CPF e e-mail

São opcionais. Peça o CPF (ou CNPJ) só quando o cliente quiser nota fiscal. O CPF **não** aparece na etiqueta nem nas mensagens de WhatsApp.
`
},
{
  slug:"pagamento-entrada",
  titulo:"Pagamento na entrada e desconto",
  categoria:"atendimento",
  resumo:"Paga na retirada, pagou tudo agora ou deu um sinal; desconto com motivo.",
  tags:["sinal","adiantamento","pagar antes","pix","cartão","desconto","abatimento","valor"],
  telas:["nova"],
  papeis:["atendente","gerente"],
  corpo:`
No bloco **Pagamento** da Nova OS há três opções:

| Opção | Quando usar | O que acontece |
| --- | --- | --- |
| Paga na retirada | O cliente paga quando vier buscar | Nada é lançado agora; o valor fica a receber |
| Pagou tudo agora | Quitou ao deixar o tênis | Escolha a forma; o total entra no caixa de hoje |
| Pagou uma parte | Deu um sinal | Digite o valor e a forma; o resto fica para a retirada |

:::passos Registrar um pagamento na entrada
1. nova_cheia.webp | nova2.pag | Escolha **Pagou tudo agora** ou **Pagou uma parte**.
2. nova_cheia.webp | nova2.resumo | Confira no resumo o **Pago agora** e o que fica **Na retirada**.
:::

## Desconto

Marque **Dar desconto**, digite o valor e o **motivo** (obrigatório). O desconto aparece no resumo, no PDF da OS e nos relatórios, com o nome de quem deu.

> A forma de pagamento importa: cartão e Pix na maquininha têm taxa, que o Ateliê absorve. O cliente paga o valor da OS; a taxa aparece no caixa e no financeiro.
`
},
{
  slug:"etiqueta",
  titulo:"Imprimir a etiqueta do par",
  categoria:"atendimento",
  resumo:"Etiqueta térmica ou folha A4, e o que cada parte significa.",
  tags:["etiqueta","lacre","imprimir","impressora","código","a4","térmica","reimprimir"],
  telas:["nova","ordens"],
  papeis:["atendente","gerente"],
  corpo:`
Cada par sai com uma etiqueta. É por ela que a central e o box sabem de quem é o par, o que fazer e para quando.

## Imprimir

Abra a OS (logo depois de salvar ela já abre) e escolha:

- **Imprimir etiquetas:** abre a janela de impressão com uma etiqueta 60 × 40 mm por par. Escolha a impressora térmica na primeira vez; o navegador guarda a escolha. Para sair sozinho ao salvar a OS, o dono liga em Configurações › Dados gerais a opção **Imprimir as etiquetas dos pares assim que a OS for salva**.
- **Baixar etiqueta térmica:** uma etiqueta 60 × 40 mm por par, para impressora térmica. A faixa de cima sai preta.
- **Etiquetas em folha A4:** 24 por folha, com a faixa na cor da loja. Recorte na linha pontilhada.

Para reimprimir, abra a OS em [Ordens](#ordens) ou pela busca e clique de novo.

:::passos Etiquetas na OS
1. os_nova.webp | os.etq | **Etiqueta térmica** baixa um PDF com uma etiqueta por par.
2. os_nova.webp | os.a4 | **Etiquetas em folha A4** baixa a folha para impressora comum.
:::

## O que tem na etiqueta

![Exemplo de etiqueta do Center Um](etiqueta.webp)

| Parte | Significado |
| --- | --- |
| Faixa colorida (CTU, Center Um) | Sigla e nome da loja de origem. A central bate o olho e sabe de onde veio. |
| CTU-0012-1 | OS número 0012, par 1. É o código para achar o par na busca. |
| Cliente, item e serviços | Para conferir na hora de entregar. |
| AZUL, VERMELHO, AMARELO | O setor de cada serviço, na ordem em que o par passa: azul = lavagem, vermelho = conserto, amarelo = pintura (renovação, brilho, tinta). Coloque no par o prendedor de cada cor que aparece; cada setor tira o seu ao terminar. TERCEIRIZ. = tingimento, que vai para o terceirizado. |
| Obs | A observação do par, para quem for fazer o serviço ler antes. |
| NICHO 2 | Último número da OS (00**12** › nicho 2). Quando o par fica pronto, ele é guardado nesse nicho da prateleira de prontos. Veja [Onde guardar o par pronto](nichos). |
| Entrega 16/12 | Data prometida ao cliente para este par. |
| Par 1/2 | É o 1º de 2 pares da mesma OS. Evita entregar um e esquecer o outro. |
| CENTRAL ou BOX | Onde o par vai ser feito: CENTRAL sai da loja; BOX fica e é feito na loja. |

> O código \`CTU-0012-1\` é criado sozinho ao salvar. Ninguém digita número de lacre, a menos que o administrador ligue a opção de lacres pré-numerados. Veja [Lacres pré-numerados](lacres).
`
},
{
  slug:"whatsapp-os",
  titulo:"Mandar a OS no WhatsApp",
  categoria:"atendimento",
  resumo:"O comprovante da OS vai pronto para o cliente com um clique.",
  tags:["whatsapp","mensagem","comprovante","enviar","cliente","zap","pdf"],
  telas:["ordens","nova"],
  papeis:["atendente","gerente"],
  corpo:`
Logo depois de salvar, a OS abre com o botão **WhatsApp: enviar OS**. Ele abre o WhatsApp (no celular ou no WhatsApp Web) já na conversa com o cliente e com a mensagem escrita: número da OS, pares, serviços, valores e previsão de entrega.

:::passos Enviar a OS
1. os_nova.webp | os.whats | Clique em **WhatsApp: enviar OS**. Confira a mensagem e toque em enviar no WhatsApp.
2. os_nova.webp | os.copiar | Prefere colar em outro lugar? **Copiar texto da OS** copia a mesma mensagem.
3. os_nova.webp | os.pdf | **Baixar PDF** gera a OS completa, com as condições gerais e a linha para assinatura.
:::

O sistema registra quando o WhatsApp foi aberto. No pé da OS aparece "WhatsApp aberto em…".

> O texto dessa mensagem é um modelo editável pelo administrador. Veja [Modelos de mensagem do WhatsApp](modelos-whatsapp).

## Outras mensagens prontas

Se o administrador criou outros modelos (lembrete de retirada, pedido de avaliação...), eles aparecem na OS em **Outras mensagens**, cada um com **Copiar** e **WhatsApp**, já com os dados daquela OS.
`
},
{
  slug:"buscar-os",
  titulo:"Achar uma OS, um par ou um cliente",
  categoria:"inicio",
  resumo:"Busca do topo, tela Ordens e filtros de situação.",
  tags:["procurar","pesquisar","encontrar","lacre","número","telefone","ordens","filtro","ordenar","papel","talão","importada"],
  telas:["ordens"],
  papeis:["atendente","central","gerente"],
  corpo:`
## A busca do topo

Fica no alto de todas as telas (atalho \`/\`). Digite e tecle Enter:

- o **número da OS** (\`CTU-0012\`, ou \`CTU-P0181\` para as do papel) ou o **código do par** (\`CTU-0012-1\`): a OS abre direto;
- o **nome** ou o **telefone** do cliente: leva para a tela Ordens com a busca aplicada.

## A tela Ordens

:::passos Filtrar as ordens
1. ordens.webp | ordens.busca | Busque por **nome, telefone ou número**.
2. ordens.webp | ordens.situacao | Escolha a **situação**: abertas, com saldo a receber, entregues, canceladas, OS em papel ou todas.
3. ordens.webp | ordens.linha | Clique na linha para **abrir a OS**.
:::

A coluna **Saldo** mostra o que falta receber. "1 pronto(s)" na coluna Pares indica que já tem par esperando o cliente.

## Ordenar a lista

Clique no nome de qualquer coluna (OS, Cliente, Entrada, Previsão, Total, Saldo...) para ordenar por ela. Clique de novo para inverter. A setinha mostra a coluna e o sentido. No padrão, a lista vem da entrada mais recente para a mais antiga.

1. ordens.webp | ordens.ordenar | Clique no **nome da coluna** para ordenar. A setinha ▲ ou ▼ mostra o sentido; clique de novo para inverter.

## OS do talão de papel

As OS feitas no talão antes do sistema foram cadastradas depois, com um **P** no número: a 0181 do papel é a **CTU-P0181**, e o código do par é CTU-P0181-1. Elas aparecem com "em papel" embaixo do número e têm a situação **OS em papel (importadas)** no filtro. Para achar uma, digite o número do papel (por exemplo, 0181). As OS do sistema seguem numeração própria (CTU-0001, CTU-0002...), então as duas nunca se confundem.
`
},

/* ═══════════════════ FLUXO DOS PARES ═══════════════════ */
{
  slug:"fluxo-dos-pares",
  titulo:"A tela Fluxo dos pares",
  categoria:"fluxo",
  resumo:"As colunas do caminho do par e os botões para mudar de etapa.",
  tags:["produção","kanban","colunas","etapa","onde está","andamento","fluxo"],
  telas:["producao"],
  papeis:["atendente","central","gerente"],
  corpo:`
A tela mostra cada par na coluna da etapa em que está, agrupado por loja. Os botões embaixo de cada par mudam a etapa; os botões do grupo mudam todos de uma vez.

## As colunas

| Coluna | O que está ali | Botão |
| --- | --- | --- |
| Aguardando envio (no box) | Pares que vão para a central e ainda estão na loja | Enviar à central |
| Em trânsito para a central | Saíram da loja e ainda não foram recebidos | Recebido, iniciar (central) |
| Em serviço na central | Sendo lavados ou consertados | Concluir (central) |
| Prontos, devolver ao box | Prontos na central, esperando voltar | Chegou no box (atendente) |
| No box, aguardando o cliente | Na loja, esperando retirada | Avisar e Entregar |

Embaixo ficam os **Pares feitos no próprio box**, que não passam pela central.

:::passos Ler a tela
1. fluxo.webp | fluxo.coluna1 | Cada coluna mostra quantos pares tem. Os pares ficam agrupados pela **loja**, com a sigla colorida.
2. fluxo.webp | fluxo.lacre | Clique no **código do par** para abrir a OS completa.
3. fluxo.webp | fluxo.prazo | A **data** é a entrega prometida. Em vermelho: atrasado; "hoje": vence hoje.
4. fluxo.webp | fluxo.cliente | Na última coluna, cada par mostra há quantos **dias** está pronto, se o cliente foi **avisado** e quanto falta **receber**.
:::

> A atendente vê só os pares da loja dela. A central vê todas as lojas. Para ver uma loja só, use o seletor de unidade no topo.
`
},
{
  slug:"enviar-central",
  titulo:"Enviar os pares para a central (romaneio)",
  categoria:"fluxo",
  resumo:"Marcar a saída do motoboy, um par ou todos, e imprimir o romaneio.",
  tags:["enviar","motoboy","romaneio","lote","saída","transporte","levar"],
  telas:["producao"],
  papeis:["atendente","gerente"],
  corpo:`
Quando o motoboy vai sair com os pares para a central:

:::passos Envio para a central
1. fluxo.webp | fluxo.romaneio | Clique em **Romaneio** para baixar a lista dos pares que vão sair. Imprima ou mande a foto para quem leva: a central confere par a par na chegada.
2. fluxo.webp | fluxo.enviarTodos | Clique em **Enviar à central: todos** para marcar a saída de todos os pares da loja de uma vez.
3. fluxo.webp | fluxo.enviar1 | Se só alguns vão agora, use **Enviar à central** em cada par.
:::

Os pares passam para **Em trânsito para a central**. Se um par fica mais de 24 horas em trânsito sem ser recebido, ele aparece no resumo das 7h30 como possível par perdido no trajeto.

> Marque o envio na hora em que o par sai, não antes. O tempo de "Espera no box" e de "Ida à central" dos relatórios depende disso.

## Marquei errado

Abra a OS (clique no código do par) e use **Voltar etapa** naquele par.
`
},
{
  slug:"central-receber",
  titulo:"Na central: receber, iniciar e concluir",
  categoria:"fluxo",
  resumo:"O trabalho da Central de Operações no sistema.",
  tags:["central","receber","iniciar","concluir","pronto","produção","lavagem","conserto"],
  telas:["producao","painel"],
  papeis:["central","gerente"],
  corpo:`
Na central, a tela principal é **Produção**. São três cliques por par:

:::passos O par na central
1. fluxo.webp | fluxo.recebido | Quando o motoboy chega, confira com o romaneio e clique em **Recebido, iniciar** em cada par (ou **Recebido, iniciar: todos** no grupo da loja).
2. fluxo.webp | fluxo.concluir | Terminou o serviço? **Concluir**. O par vai para "Prontos, devolver ao box".
3. fluxo.webp | fluxo.romaneioVolta | Na hora de devolver, baixe o **Romaneio** da volta para conferência na loja.
:::

Quem marca **Chegou no box** é a atendente, quando o par chega na loja.

## Prioridade

A coluna **Em serviço na central** vem ordenada pela data de entrega. Use também a tela **Prazos**: ela lista os atrasados, os que vencem hoje e os do próximo dia útil, que são o foco do dia.

> Faltou um par que está no romaneio? Não marque como recebido. Avise a loja: ele continua em "Em trânsito" e aparece no resumo do administrador se passar de 24 horas.
`
},
{
  slug:"chegou-no-box",
  titulo:"O par voltou para a loja",
  categoria:"fluxo",
  resumo:"Marcar Chegou no box e avisar o cliente.",
  tags:["voltou","devolvido","chegou","retorno","pronto na loja"],
  telas:["producao"],
  papeis:["atendente","gerente"],
  corpo:`
Quando os pares prontos chegam da central:

:::passos Recebendo de volta
1. fluxo.webp | fluxo.chegou | Em **Prontos, devolver ao box**, clique em **Chegou no box** em cada par que chegou (ou no botão do grupo, para todos). Guarde cada par no **nicho** escrito na etiqueta.
2. fluxo.webp | fluxo.avisar | O par passa para **No box, aguardando o cliente**. Clique em **Avisar** para mandar a mensagem de pronto no WhatsApp.
:::

Só marque os que de fato chegaram. Confira pelo código da etiqueta.

A partir de 3 dias esperando, o par fica em vermelho e entra em **Prontos parados** no Painel. Veja [Avisar o cliente que está pronto](avisar-pronto).
`
},
{
  slug:"feito-no-box",
  titulo:"Pares feitos no próprio box",
  categoria:"fluxo",
  resumo:"Quando o serviço é feito na loja, sem passar pela central.",
  tags:["box","local","sem central","fazer na loja","iniciar serviço"],
  telas:["producao"],
  papeis:["atendente","gerente"],
  corpo:`
Se na Nova OS a caixa **Enviar este par para a central** ficou desmarcada, o par é feito na própria loja. Ele aparece no fim do Fluxo dos pares, em **Pares feitos no próprio box**.

1. Ao começar o serviço: **Iniciar serviço**.
2. Ao terminar: **Pronto p/ retirada**. O par vai direto para "No box, aguardando o cliente".
3. Avise o cliente e entregue normalmente.

> Cada loja tem um padrão (caixa marcada ou desmarcada) definido pelo administrador no cadastro da unidade. A atendente pode mudar par a par na Nova OS.
`
},
{
  slug:"corrigir-etapa",
  titulo:"Marquei a etapa errada",
  categoria:"fluxo",
  resumo:"Voltar etapa na OS e o que fica registrado.",
  tags:["errei","desfazer","voltar","corrigir","engano","etapa errada"],
  telas:["producao","ordens"],
  papeis:["atendente","central","gerente"],
  corpo:`
1. Abra a OS: clique no código do par no Fluxo dos pares, ou busque pelo número.
2. No par certo, clique em **Voltar etapa**.

:::passos Voltar uma etapa
1. os_pronto.webp | osp.voltar | **Voltar etapa** desfaz o último passo daquele par.
:::

A volta fica no histórico do par (aparece na linha "Recebido … → Enviado …" da OS) e na auditoria. Cada função só volta as etapas que pode marcar: a atendente desfaz um envio; a central desfaz um início ou uma conclusão. Para outros casos, peça ao administrador.

> Par já **Entregue** não volta pelo sistema. Se a entrega foi registrada por engano, avise o administrador.
`
},

/* ═══════════════════ ENTREGA E PAGAMENTO ═══════════════════ */
{
  slug:"avisar-pronto",
  titulo:"Avisar o cliente que está pronto",
  categoria:"entrega",
  resumo:"A mensagem de pronto no WhatsApp e o controle de quem já foi avisado.",
  tags:["avisar","pronto","whatsapp","mensagem","retirada","buscar","lembrar","cobrar"],
  telas:["producao","painel","ordens"],
  papeis:["atendente","gerente"],
  corpo:`
Assim que o par está na loja, avise o cliente. O botão **Avisar** abre o WhatsApp com a mensagem de pronto escrita: número da OS, o que está pronto, o valor a pagar e o endereço da loja.

Ele aparece em três lugares:

- no Fluxo dos pares, coluna **No box, aguardando o cliente**;
- no Painel, em **Prontos parados**;
- na OS, no botão **WhatsApp: avisar que está pronto**.

:::passos Avisar pela OS
1. os_pronto.webp | osp.avisar | **WhatsApp: avisar que está pronto** abre a conversa com a mensagem. Envie no WhatsApp.
:::

O sistema registra o clique na hora. Aparece o selo verde **"✓ Avisado em DD/MM/AAAA às HH:MM por (nome)"** no par, na OS e no Painel, o botão passa a ser **Avisar de novo** e o par sai do contador **Prontos sem aviso**. O mesmo vale para **WhatsApp: enviar OS**, que mostra quando a OS foi enviada ao cliente. Na OS, **Histórico de envios pelo WhatsApp** lista todos os cliques, com data, hora e quem clicou.

O registro mostra que o WhatsApp foi aberto com a mensagem pronta. Não é confirmação de que a mensagem foi enviada ou lida: se fechar o WhatsApp sem enviar, o selo aparece do mesmo jeito.

## O cliente não veio buscar

Depois de 3 dias o par entra em **Prontos parados**. Use **Avisar de novo**. Se o administrador criou um modelo de lembrete, ele está na OS em **Outras mensagens**.
`
},
{
  slug:"entregar",
  titulo:"Receber e entregar",
  categoria:"entrega",
  resumo:"Cobrar o saldo e registrar a entrega num clique só.",
  tags:["entregar","receber","cobrar","pagar","retirada","baixa","finalizar","saldo"],
  telas:["ordens","producao"],
  papeis:["atendente","gerente"],
  corpo:`
Quando o cliente chega para buscar:

:::passos Entrega com pagamento
1. os_pronto.webp | osp.forma | Abra a OS (pela busca ou em **Entregar** no Fluxo) e escolha em **Cliente paga com** a forma de pagamento.
2. os_pronto.webp | osp.receber | Clique em **Receber R$ … e entregar**. O pagamento entra no caixa de hoje e os pares prontos são marcados como entregues.
:::

O par está no **nicho** que aparece no alto da OS ("Está no nicho 9"), que é o último número da OS. Confira a etiqueta do par com a OS antes de entregar, principalmente o **Par 1/2**: o cliente leva todos os pares prontos.

## Entrega de parte dos pares

Se só alguns pares estão prontos, o botão mostra quantos serão entregues ("…e entregar 1 par(es)"). A OS continua aberta até o último par sair.

## Entregar sem receber

Para quando o pagamento foi combinado de outro jeito. O sistema pede confirmação (**Confirmar: entregar sem receber**) e a OS fica com saldo a receber, visível em Ordens › Com saldo a receber e no financeiro.

## Receber sem entregar

No bloco **Pagamento** da OS, digite o valor, escolha a forma e clique em **Registrar pagamento**. Serve para sinal pago depois ou cliente que paga antes de o par ficar pronto.

> Se o mês da loja já foi fechado no financeiro, o sistema não aceita pagamento com data desse mês. Fale com o administrador.
`
},
{
  slug:"nichos",
  titulo:"Onde guardar o par pronto (nichos da prateleira)",
  categoria:"entrega",
  resumo:"O par pronto fica no nicho do último número da OS: CTU-0089 vai no nicho 9.",
  tags:["prateleira","nicho","guardar","organizar","achar o tênis","onde está","estoque","conferência","inventário","gaveta"],
  telas:["producao","ordens"],
  papeis:["atendente","gerente"],
  corpo:`
A prateleira de prontos é dividida em **10 nichos, de 0 a 9**. Cada par pronto fica no nicho do **último número da OS**. Ninguém escolhe e ninguém digita nada.

| OS | Nicho |
| --- | --- |
| CTU-008**9** | 9 |
| CTU-010**0** | 0 |
| EUS-004**5** | 5 |

Todos os pares da mesma OS ficam juntos no mesmo nicho.

## Guardar

Quando o par chega da central (**Chegou no box**) ou fica pronto no box, olhe o quadrado **NICHO** no canto da etiqueta e guarde nele.

## Achar quando o cliente chega

1. Busque pelo nome, telefone ou número da OS.
2. A OS abre com o quadro **Está no nicho 9** no alto, à direita. Vá direto a esse nicho e procure a etiqueta com o número da OS.

O nicho também aparece no Fluxo dos pares (coluna **No box, aguardando o cliente**), na lista Ordens e nos Prontos parados do Painel.

:::passos Nicho no sistema
1. fluxo.webp | fluxo.nicho | No Fluxo dos pares, cada par pronto mostra o **nicho** ao lado do código.
2. fluxo.webp | fluxo.conferencia | **Conferência por nicho** baixa a lista dos pares que devem estar em cada nicho.
3. os_pronto.webp | osp.nicho | Na OS, o nicho fica no quadro do alto, à direita. Enquanto o par não está pronto, o quadro diz "Quando ficar pronto".
:::

## Conferência da prateleira

Uma vez por semana (ou quando faltar um par), baixe a **Conferência por nicho**, passe nicho por nicho marcando o que está lá e:

- par da lista que **não está** no nicho: procure nos nichos vizinhos ou pergunte se já foi entregue sem registrar;
- par no nicho que **não está** na lista: foi entregue sem baixa no sistema ou ainda não foi marcado como "Chegou no box". Abra a OS e acerte.

> Pares que ainda vão para a central ou estão esperando serviço **não** vão para os nichos. Os nichos são só para o que está pronto para o cliente.
`
},
{
  slug:"cancelar-os",
  titulo:"Cancelar uma OS",
  categoria:"entrega",
  resumo:"Quando o cliente desiste ou a OS foi aberta por engano: a atendente pede e o administrador aprova.",
  tags:["cancelar","desistiu","excluir","apagar","errada","duplicada","aprovar","pedido","solicitar"],
  telas:["ordens"],
  papeis:["atendente","gerente"],
  corpo:`
Quem cancela de fato é o **administrador**. A atendente e a central **solicitam** o cancelamento, e ele só vale depois da aprovação.

**Atendente ou central: solicitar**

1. Abra a OS.
2. Em **Entrega e nota fiscal**, clique em **Solicitar cancelamento**.
3. Escreva o **motivo** (obrigatório) e clique em **Enviar para aprovação**.

A OS continua aberta, com o aviso *Cancelamento pendente de aprovação*. Se o administrador recusar, a OS segue normalmente e aparece quem recusou e por quê.

**Administrador: aprovar ou recusar**

Os pedidos aparecem no topo do **Painel**, em amarelo. Clique no pedido para abrir a OS e escolha **Aprovar cancelamento** ou **Recusar**. O administrador também pode cancelar direto, pelo botão **Cancelar OS**.

A OS não é apagada: ela fica em Ordens › Canceladas, com o motivo, a data, quem pediu e quem aprovou. O número não é reaproveitado. Toda alteração fica registrada na auditoria, com o nome de quem fez.

> Se o cliente já pagou algo, resolva a devolução do dinheiro antes e registre como saída no caixa, se foi em dinheiro. Veja [Saída de dinheiro do caixa](caixa-saida).
`
},

/* ═══════════════════ CAIXA ═══════════════════ */
{
  slug:"caixa-do-dia",
  titulo:"Ler o caixa do dia",
  categoria:"caixa",
  resumo:"O que entrou por forma de pagamento, as taxas e o dinheiro em espécie.",
  tags:["caixa","fechamento","dinheiro","espécie","conferir","movimento","dia"],
  telas:["caixa"],
  papeis:["atendente","gerente"],
  corpo:`
O caixa é montado sozinho com tudo o que foi registrado no dia: pagamentos de OS (na entrada, depois ou na entrega), vendas no balcão e saídas.

:::passos O caixa
1. caixa.webp | caixa.dia | Escolha o **dia**. Por padrão é hoje.
2. caixa.webp | caixa.kpis | **Recebido (bruto)**, **taxas da maquininha**, **saídas** e **dinheiro em espécie no caixa** (o que deve estar na gaveta).
3. caixa.webp | caixa.formas | **Por forma de pagamento:** confira com o relatório da maquininha e com o extrato do Pix.
4. caixa.webp | caixa.mov | **Movimento do dia:** cada entrada e saída com hora, origem e forma.
:::

## Conferência no fim do dia

1. Conte o dinheiro da gaveta e compare com **Dinheiro em espécie no caixa**.
2. Compare débito, crédito e Pix na maquininha com o relatório da maquininha.
3. Diferença? Procure no **Movimento do dia** o lançamento com forma errada. Para corrigir, avise o administrador.

> O administrador escolhe a loja no seletor do topo para ver o caixa de cada uma.
`
},
{
  slug:"venda-balcao",
  titulo:"Vender meia, palmilha ou cadarço",
  categoria:"caixa",
  resumo:"Venda no balcão sem abrir OS.",
  tags:["venda","balcão","produto","meia","palmilha","cadarço","acessório","vender"],
  telas:["caixa"],
  papeis:["atendente","gerente"],
  corpo:`
Produtos vendidos na hora não precisam de OS.

:::passos Venda no balcão
1. caixa.webp | caixa.produto | Em **Venda no balcão**, escolha o **produto**. O preço vem da tabela (categoria Acessórios).
2. caixa.webp | caixa.qtd | Informe a **quantidade** e a **forma** de pagamento.
3. caixa.webp | caixa.vender | Clique em **Registrar venda**. Ela entra no movimento do dia.
:::

Produto que não está na lista? Escolha **Outro** e digite a descrição e o valor.

**Venda errada ou cliente devolveu?** No **Movimento do dia**, clique em **Estornar** na linha da venda e escreva o motivo. A venda fica marcada como *estornada* e o valor sai do caixa. Atendente e gerente estornam só no mesmo dia; depois disso, só o administrador.
`
},
{
  slug:"caixa-saida",
  titulo:"Saída de dinheiro do caixa",
  categoria:"caixa",
  resumo:"Pagou algo com o dinheiro da gaveta: registre a saída.",
  tags:["saída","sangria","pagar","despesa","motoboy","troco","retirada de dinheiro"],
  telas:["caixa"],
  papeis:["atendente","gerente"],
  corpo:`
Sempre que sair dinheiro da gaveta (motoboy, material, devolução a cliente):

:::passos Registrar a saída
1. caixa.webp | caixa.saidaDesc | Em **Saída do caixa**, escreva o que foi pago.
2. caixa.webp | caixa.saidaValor | Digite o **valor** e escolha a **categoria**.
3. caixa.webp | caixa.saida | Clique em **Registrar saída**. O dinheiro em espécie do caixa diminui e a despesa vai para o financeiro.
:::

Guarde o comprovante. Saídas pagas com Pix ou cartão da empresa não são do caixa: o administrador lança em Financeiro.
`
},

/* ═══════════════════ PAINEL E AVISOS ═══════════════════ */
{
  slug:"painel",
  titulo:"Ler o Painel",
  categoria:"painel",
  resumo:"Os números do topo, onde estão os pares e a lista de urgentes.",
  tags:["painel","dashboard","início","urgentes","atrasados","indicadores","kpi","prazos"],
  telas:["painel"],
  papeis:["atendente","central","gerente","dono"],
  corpo:`
O Painel responde uma pergunta: **o que precisa de atenção agora?**

:::passos O Painel
1. painel.webp | painel.acoes | **O que você pode fazer:** atalhos para as tarefas mais comuns.
2. painel.webp | painel.kpis | **Os números do topo** são filtros: clique em um e a tela desce até a lista dele, com uma explicação do que fazer naquele caso.
3. painel.webp | painel.pipe | **Onde estão os pares:** quantos pares estão em cada etapa agora.
4. painel.webp | painel.hoje | **Hoje:** OS abertas, pares recebidos, dinheiro recebido e pares entregues no dia.
5. painel.webp | painel.lista | **A lista** traz os pares do filtro escolhido, com o botão da próxima ação.
6. painel.webp | painel.parados | **Prontos parados:** pares prontos há 3 dias ou mais. O botão Avisar manda o lembrete.
:::

## O que cada número conta

| Número | O que entra |
| --- | --- |
| Urgentes | Atrasados + vencem hoje + vencem no próximo dia útil, ainda não prontos. É a lista de trabalho do dia. |
| Atrasados | Prazo passou e o par ainda não está pronto para o cliente |
| Vencem hoje | Prazo é hoje e o par ainda não está pronto |
| Próximo dia útil | Prazo é o próximo dia em que a loja abre |
| Prontos sem aviso | Prontos na loja e o cliente ainda não recebeu o WhatsApp |
| Prontos p/ retirada | Na loja, esperando o cliente |
| Em andamento | Todos os pares ainda não entregues |

> Para a central, o Painel se chama **Prazos**.

## Cancelamentos para aprovar (administrador)

Quando alguém pede o cancelamento de uma OS, o pedido aparece em amarelo no topo do Painel do administrador, com o número, o cliente, quem pediu e o motivo. Clique para abrir a OS e escolher **Aprovar cancelamento** ou **Recusar**. Veja [Cancelar uma OS](cancelar-os).
`
},
{
  slug:"avisos-do-dia",
  titulo:"Avisos do dia (resumo das 7h30)",
  categoria:"painel",
  resumo:"O resumo diário e o semanal, e como ver a situação de agora.",
  tags:["avisos","resumo","manhã","7h30","semanal","segunda","alerta","sino"],
  telas:["avisos"],
  admin:true,
  corpo:`
De segunda a sábado, às 7h30, o sistema monta o **resumo do dia** e manda por notificação. Às segundas vem também o **resumo da semana**. Os resumos ficam guardados por 90 dias.

:::passos A tela Avisos do dia
1. avisos.webp | avisos.lista | À esquerda, os **resumos anteriores**: "Dia" ou "Semana".
2. avisos.webp | avisos.detalhe | À direita, o resumo escolhido: atrasados, vencem hoje, próximo dia útil, prontos parados, pares há mais de 24 horas em trânsito e notas pendentes, por loja.
3. avisos.webp | avisos.agora | **Ver a situação de agora / Atualizar** monta o resumo com os dados deste momento.
:::

A tela abre pelo menu **Avisos do dia** e pela notificação das 7h30. Os avisos que pedem ação ao longo do dia ficam no [sino](notificacoes).

## O que olhar primeiro

- **Em trânsito +24h:** par que saiu da loja e a central não marcou como recebido. Confira com a central: pode ter ficado no carro ou ter sido esquecido de marcar.
- **Prontos parados sem aviso:** dinheiro parado na prateleira. Peça à loja para avisar.
- **NF pendentes:** a mais antiga aparece com os dias desde a entrada.
`
},
{
  slug:"notificacoes",
  titulo:"Sino de notificações e avisos no celular",
  categoria:"painel",
  resumo:"O que chega no sino, quem recebe, quando escala e como receber no celular.",
  tags:["sino","notificação","notificações","push","alerta","gatilho","escalar","escalado","celular","ativar","não chega","permitir","lida","não lida","prazo"],
  telas:["config","avisos","painel"],
  corpo:`
O **sino** no topo da tela junta os avisos que pedem ação. O número vermelho mostra quantos você ainda não leu. Cada pessoa recebe só o que é da função dela e da loja dela.

:::passos Usar o sino
1. sino.webp | sino.botao | Clique no **sino** para abrir as notificações. O número mostra quantas estão sem ler.
2. sino.webp | sino.abas | **Não lidas** mostra o que está pendente; **Lidas** guarda o histórico (as que se resolveram sozinhas aparecem como "resolvida").
3. sino.webp | sino.item | Clique na notificação para abrir a OS ou a tela certa. Ela passa para Lidas.
4. sino.webp | sino.lida | O **✕** marca uma notificação como lida sem abrir. **Marcar todas como lidas** limpa a lista de uma vez.
5. sino.webp | sino.config | **Configurar notificações** leva para a ativação no celular e para a escolha do que chega lá.
:::

## O que chega e para quem

| Gatilho | Avisa primeiro | Se ninguém resolver, escala para |
| --- | --- | --- |
| Par passou do prazo sem ficar pronto | Atendente da loja (e a central, se o par está com ela) | Gerente, com 2 dias de atraso |
| Par pronto e o cliente ainda não foi avisado | Atendente da loja, com 2 dias | Gerente, com 4 dias |
| Enviado à central e não recebido | Central, com 24 horas | Gerente e administrador, com 48 horas |
| Conta a pagar vence amanhã, hoje ou venceu | Administrador e gerente | — |
| Semana da equipe não fechada (sexta a partir das 16h) | Gerente | Administrador, no sábado às 10h |
| Alerta de segurança (desconto acima de 20%, OS retroativa, pagamento alterado, aparelho ou rede nova, entrada de madrugada, muitas exclusões, usuários) | Administradores, na hora | — |

- Notificação **escalada** aparece com bolinha vermelha e "Escalado" no título.
- Sem gerente cadastrado, quem recebe a escalada é o administrador. Sem ninguém da central, o aviso da central vai para o gerente.
- O sistema confere os gatilhos **a cada 15 minutos, das 7h às 22h**. Em dia em que nenhuma loja abre, os avisos de prazo, pronto e trânsito não são criados.
- Quando o problema é resolvido (o par ficou pronto, o cliente foi avisado, a central recebeu, a conta foi paga, a semana foi fechada), a notificação sai sozinha das não lidas e fica como **resolvida**.
- Ler um alerta de segurança no sino marca o alerta como visto na Auditoria (e vice-versa).

:::passos Receber no celular ou no computador
1. cfg_notif.webp | notif.ativar | Em **Configurações › Notificações** (ou pelo sino, em **Configurar notificações**), clique em **Ativar notificações neste aparelho** e permita quando o navegador perguntar.
2. cfg_notif.webp | notif.teste | Depois de ativar, use **Enviar notificação de teste** para conferir. Cada aparelho precisa ser ativado uma vez.
3. cfg_notif.webp | notif.prefs | Em **O que chega no celular**, desmarque o que não quer receber como notificação. No sino continua aparecendo tudo.
:::

Ao tocar na notificação do celular, o sistema abre direto no sino.

## Prazos dos gatilhos (administrador)

Em **Configurações › Notificações › Prazos dos gatilhos** o administrador muda os dias e horas de cada aviso e de cada escalada. Os novos prazos valem a partir da próxima conferência (em até 15 minutos). Logo abaixo, **O que o sistema faz sozinho** lista tudo o que roda sem ninguém clicar.

## Não chegou no celular

- **iPhone:** só funciona com o sistema instalado na tela de início (Safari › Compartilhar › Adicionar à Tela de Início) e aberto por esse ícone.
- **Bloqueou sem querer:** libere nas configurações do navegador (cadeado ao lado do endereço › Notificações › Permitir) e ative de novo.
- **Modo foco / não perturbe** do celular segura a notificação.
- **Desmarcado em "O que chega no celular":** o aviso fica só no sino.
`
},

/* ═══════════════════ GESTÃO ═══════════════════ */
{
  slug:"relatorios",
  titulo:"Relatórios",
  categoria:"gestao",
  resumo:"Período, indicadores com comparação e os gráficos.",
  tags:["relatório","gráfico","faturamento","ticket","prazo","evolução","comparar","desempenho"],
  telas:["relatorios"],
  papeis:["contador","gerente"],
  corpo:`
:::passos Usar os relatórios
1. relatorios.webp | rel.periodo | Escolha o **período**: hoje, 7, 30 ou 90 dias, mês ou datas.
2. relatorios.webp | rel.kpis | Os **indicadores** comparam com o período anterior de mesmo tamanho. ▲ subiu, ▼ caiu. "Sem base de comparação" aparece quando o período anterior teve movimento pequeno demais para comparar.
3. relatorios.webp | rel.evo | **Evolução mês a mês:** alterne entre Recebido, Pares e Ticket médio. Passe o mouse nas colunas para ver o valor.
:::

## Os indicadores

| Indicador | O que mede |
| --- | --- |
| Entrou no caixa | Todo o dinheiro que entrou no período, pela **data do pagamento**: OS de qualquer data e vendas no balcão, antes das taxas |
| Serviços contratados | Valor das OS que entraram no período, pela **data em que o cliente deixou o tênis**, com desconto. Mostra quanto ainda falta receber delas |
| Jornada do cliente | Média de dias entre o cliente deixar o tênis e buscar, nas OS retiradas no período |
| Ticket médio | Valor médio por OS e por par |
| Entregues no prazo | Dos pares que ficaram prontos no período, quantos ficaram até a data prometida |
| Descontos | Total dado e o peso sobre o valor de tabela |
| Clientes | Clientes diferentes; novos x recorrentes |
| Pagaram na entrada | OS em que o cliente pagou tudo ou deu sinal ao deixar o tênis |

## Por que o caixa e os serviços contratados não batem

O caixa conta pela data do pagamento; os serviços contratados, pela data em que o cliente deixou o tênis. Uma OS aberta no dia 28 e paga no dia 3 entra nos serviços de um mês e no caixa do outro. O quadro **Caixa × serviços contratados** abre os dois números: quanto do caixa veio de OS do período, de OS antigas e do balcão, e quanto das OS do período já foi pago ou falta receber.

## Jornada do cliente

Mostra, nas OS retiradas no período, quantos dias passam entre:

- deixar o tênis e buscar (a média e a metade);
- deixar e ficar pronto, e pronto até o cliente buscar (só nas OS com as etapas marcadas no sistema; as de talão não têm a data de pronto);
- deixar e quitar (último pagamento; quem pagou tudo na entrada quita no dia 0).

Também mostra quantas OS levaram até 3 dias, 4 a 7, 8 a 14 e assim por diante, a média por tipo de serviço e as que mais demoraram (clique para abrir a OS). O botão **Planilha (CSV)** baixa a lista completa.

## Os gráficos

- **Receitas e despesas por mês** e o resultado.
- **Clientes novos e recorrentes**.
- **Tempo em cada etapa:** espera no box, ida, serviço, volta e espera do cliente, por loja, em dias (ou horas, quando é menos de um dia). Mostra onde o par demora. As OS em papel não entram, porque não têm as etapas marcadas.
- **Prontos esperando o cliente:** por tempo de espera, com o valor a receber.
- **Mix de serviços**, **pares e recebido por dia** (com total, média e dia de pico), **dia da semana e horário** (para a escala) e **por atendente**.

> Em todos os gráficos, passe o mouse (ou toque, no celular) sobre a coluna para ver o dia e o valor.

> O seletor de unidade do topo vale para os relatórios. "Tempo em cada etapa" só é confiável se cada etapa for marcada na hora em que acontece.

## Descontos dados (administrador)

No fim dos Relatórios, só o administrador vê o quadro **Descontos dados**. Ele lista todas as OS do período com desconto, do maior percentual para o menor, com o valor de tabela, o desconto, o **percentual**, o **motivo** e quem deu. Descontos de 20% ou mais ficam em vermelho. No alto do quadro há dois resumos, um por motivo e outro por quem deu. Use para conferir todo mês se os descontos seguem a política.
`
},
{
  slug:"clientes",
  titulo:"Clientes e histórico do cliente",
  categoria:"gestao",
  resumo:"A base de clientes, quem voltou, quem sumiu e a ficha com tudo o que ele fez.",
  tags:["clientes","base","histórico","recorrente","reativar","ficha","sumiu"],
  telas:["clientes"],
  admin:true,
  corpo:`
A tela junta o cadastro de clientes com as OS de todas as lojas.

:::passos Clientes
1. clientes.webp | cli.kpis | **Clientes, novos no mês, voltaram** (2 OS ou mais) e **sem voltar há 90 dias**.
2. clientes.webp | cli.busca | Busque pelo nome, celular, CPF ou e-mail.
3. clientes.webp | cli.ordem | Ordene por mais recentes, mais OS, maior valor ou nome. **Sem voltar 90+ dias** é a lista para uma mensagem de reativação.
4. clientes.webp | cli.linha | Clique no cliente para abrir a **ficha**.
:::

## A ficha do cliente

Mostra quantas OS, quanto já gastou, as categorias de serviço que usa e a linha do tempo de cada OS, em qualquer loja. Clique numa OS da linha do tempo para abri-la. Em **Editar dados** você corrige nome, CPF e e-mail.

> Nas OS, o nome do cliente é um link para a ficha (só para o administrador).
`
},
{
  slug:"financeiro",
  titulo:"Financeiro: despesas, resultado e fechamento do mês",
  categoria:"gestao",
  resumo:"Receita, despesas, contas a pagar, investimentos, rateio da central e fechamento do mês.",
  tags:["financeiro","despesa","resultado","lucro","fechar mês","csv","exportar","rateio","contabilidade","conta a pagar","aluguel","parcela","parcelado","investimento","máquina","vencimento","boleto","custo de material"],
  telas:["financeiro"],
  papeis:["contador","gerente"],
  corpo:`
O financeiro é em **regime de caixa**: a receita conta na data em que o dinheiro entrou. As taxas da maquininha são do Ateliê.

:::passos O mês
1. financeiro.webp | fin.mes | Escolha o **mês**. O seletor de unidade do topo filtra por loja.
2. financeiro.webp | fin.kpis | Receita bruta, taxas, receita líquida, despesas e **resultado da operação**. Logo abaixo: investimentos pagos, resultado após investimentos, contas a pagar em 30 dias e custo de material estimado.
3. financeiro.webp | fin.despesa | **Lançar despesa ou investimento:** escolha o tipo, a data, a unidade, a categoria, a descrição e o valor.
4. financeiro.webp | fin.csv | **Exportar CSV** gera a planilha do mês com receitas e despesas, para o contador.
5. financeiro.webp | fin.fechar | **Fechar mês** trava o mês: ninguém registra pagamento nem despesa com data dele.
:::

## Lançar: avulsa, todo mês ou parcelada

- **Avulsa:** uma compra só, como produto de limpeza. Pode entrar já paga ou a pagar.
- **Todo mês, por alguns meses:** gera um lançamento por mês, como o **aluguel**. Lance 12 meses de cada vez. Quando faltarem 45 dias para o último, o Painel avisa para lançar os próximos já com o reajuste.
- **Parcelada:** uma compra dividida, como uma máquina em 20x. Gera uma parcela por mês com o vencimento.

Antes de gerar, a frase embaixo do formulário mostra quantos lançamentos vão ser criados, de quando a quando e o total.

## Contas a pagar

Tudo o que foi lançado e ainda não foi pago aparece em **Contas a pagar**, do vencimento mais antigo para o mais novo. As vencidas ficam em vermelho. Clique em **Pagar**, confira a data, o valor (a conta de energia, por exemplo, pode vir diferente) e a forma, e confirme. A conta passa a contar no resultado do mês em que foi paga.

O Painel avisa o gerente e o administrador sobre contas vencidas e as que vencem nos próximos 7 dias. Para apagar um lançamento errado, ou todas as parcelas que ainda faltam de uma série, abra a conta em **Pagar**: os botões de excluir aparecem para o administrador.

## Despesa ou investimento?

**Investimento** é a compra de algo que vai durar e ser usado por muito tempo: máquina, móveis, reforma, equipamento. Ele fica fora do **resultado da operação** e aparece separado, em **Investimentos pagos** e **Resultado após investimentos**. Assim dá para ver se o dia a dia do ateliê dá lucro e quanto sobra depois de pagar os investimentos.

Produto de limpeza, tinta, aluguel, salário e comissão são **despesa da operação**.

## Custo de material (estimado)

Soma o custo de material cadastrado em cada serviço (Configurações › Serviços) nas OS abertas no mês. Exemplo: R$ 35 de material em cada tingimento. É uma estimativa e **não entra no resultado**. Se a compra do material também for lançada como despesa, ela já está no resultado: não some as duas.

## Pagamentos da equipe

Os pagamentos do sapateiro, da lavadora e de outras pessoas entram aqui sozinhos, como despesa "Pessoal", quando a semana é fechada em [Equipe e produção](equipe).

## Resultado por unidade

As despesas lançadas na **Central de Operações** são rateadas entre os boxes pela participação de cada um na receita líquida do mês. Assim o resultado de cada loja já desconta a parte dela na central.

## Fechar e reabrir

Feche o mês depois de conferir com o extrato. Se precisar corrigir, **Reabrir mês**: a reabertura fica registrada no histórico, com data e quem fez.

> Saídas de dinheiro registradas no Caixa do dia entram aqui sozinhas como despesa paga em dinheiro.
`
},
{
  slug:"equipe",
  titulo:"Equipe e produção: quem fez cada serviço e o fechamento de sexta",
  categoria:"gestao",
  resumo:"Cadastro da equipe (com ou sem login), quem fez cada serviço, comissão do sapateiro, fixo semanal e fechamento.",
  tags:["equipe","sapateiro","lavadora","comissão","comissao","produção","35%","semanal","pagar equipe","quem fez","fechamento","sexta","extrato","gerente"],
  telas:["equipe"],
  papeis:["gerente"],
  corpo:`
A tela **Equipe e produção** é do gerente e do administrador. A semana vai de **sábado a sexta**, e o pagamento é na sexta.

## 1. Cadastrar as pessoas (administrador)

Em **Pessoas e regras**, clique em **Cadastrar pessoa**. Informe o nome, a função, a unidade onde trabalha e como a pessoa recebe:

- **Percentual da produção:** por exemplo, 35% dos serviços de Consertos. Marque as categorias que entram.
- **Valor fixo por semana:** por exemplo, R$ 175 da lavadora.
- **Não recebe por aqui:** quem faz serviços, mas não ganha comissão, como o Gustavo. Cadastre essas pessoas também, para dar para marcar que foram elas que fizeram.

A pessoa **não precisa ter login**. Quem tem pode ser ligada ao usuário dela, mas isso é opcional.

A regra vale a partir da data informada. Mudar o percentual cria uma regra nova a partir dessa data, e as semanas já fechadas não mudam.

## 2. Marcar quem fez cada serviço

Em **Semana e fechamento** aparecem os serviços que contaram na semana. Em cada um, escolha **quem fez**: o campo começa em branco. Marque **Mostrar só os sem quem fez** para ver o que falta.

Só entra na comissão de uma pessoa o serviço marcado com o nome dela, nas categorias da regra dela. Se o Gustavo fez um conserto para ganhar agilidade, marque **Gustavo**: o serviço fica registrado e não gera pagamento.

A recepção não precisa saber disso: quem marca é o gerente ou o administrador, nesta tela.

## 3. Fechar a semana na sexta

O quadro **Fechamento de sexta** mostra a prévia de cada pessoa: a regra, a produção e quanto vai receber. Se houver divergência, desmarque **pagar** e escreva o motivo.

Clique em **Fechar semana e lançar pagamentos** e confirme. A semana fica travada, e cada pagamento vira uma despesa "Pessoal" paga no [Financeiro](financeiro), com a data da sexta. Só o administrador reabre uma semana fechada. Ao reabrir, os pagamentos lançados são apagados.

## Pagamentos anteriores

Mostra, por pessoa, tudo o que foi pago em cada semana, com a produção e a regra da época.

> **Regra de produção a confirmar:** em Pessoas e regras, o administrador define quando o serviço conta na semana (quando fica pronto, quando é entregue ou quando a OS é aberta) e sobre qual valor o percentual é calculado (cobrado com desconto, tabela ou só depois de pago). Enquanto não for confirmada com a operação, aparece um aviso amarelo no topo da tela.
`
},
{
  slug:"notas-fiscais",
  titulo:"Notas fiscais (Emissor Nacional)",
  categoria:"gestao",
  resumo:"A fila de notas pendentes, a ficha de emissão e como registrar a nota emitida.",
  tags:["nota","nfs-e","nfse","fiscal","emitir","emissor nacional","nota fiscal","xml","pdf"],
  telas:["notas"],
  papeis:["contador","gerente"],
  corpo:`
A nota é emitida no **Emissor Nacional da NFS-e** (nfse.gov.br), fora do sistema. O sistema organiza a fila e deixa os dados prontos para copiar.

## Quando uma OS entra na fila

Quando a atendente marca **Cliente quer nota fiscal** na Nova OS (ou depois, na OS, em **Cliente quer nota**).

:::passos Emitir uma nota
1. notas.webp | notas.emitir | Na fila de **Pendentes**, clique em **Emitir**. A fila vem ordenada pelo prazo.
2. nfe.webp | nfe.copiar | A **ficha de emissão** traz cada campo com o botão **Copiar**: CNPJ do prestador, tomador, código do serviço, descrição e valor.
3. nfe.webp | nfe.portal | **Abrir Emissor Nacional** abre o site. Cole campo a campo e emita lá.
4. nfe.webp | nfe.numero | Volte, digite o **número da nota**, anexe o PDF ou XML se quiser e clique em **Marcar como emitida**.
:::

## Várias de uma vez

- **Anexar notas emitidas:** selecione vários PDFs ou XMLs. O sistema lê cada arquivo, acha o número da OS (que vai na descrição), o CPF/CNPJ e o valor, e marca a OS sozinho.
- **Marcar selecionada(s) como emitida(s):** marque as caixas na fila; o número da nota é opcional.

## Prazos e dados fiscais

O prazo para emitir, o código de tributação, a alíquota e o texto da descrição são definidos por loja (cada uma pode ter CNPJ próprio), em Configurações › Unidades. Confirme esses dados com o contador.

> O certificado digital da empresa não fica no sistema. A emissão é feita no portal, com o acesso da empresa.
`
},

/* ═══════════════════ CONFIGURAÇÕES ═══════════════════ */
{
  slug:"unidades",
  titulo:"Unidades: lojas, central, horários e feriados",
  categoria:"config",
  resumo:"Cadastrar loja, sigla, cor da etiqueta, envio padrão e dias fechados.",
  tags:["unidade","loja","box","central","sigla","cor","feriado","horário","calendário","nova loja","cnpj"],
  telas:["config"],
  admin:true,
  corpo:`
Em **Configurações › Unidades e calendário** ficam os boxes e a Central de Operações.

:::passos Editar uma unidade
1. cfg_unid.webp | unid.sigla | **Sigla** (2 a 4 letras): vai no número da OS, no código do par e na etiqueta. Precisa ser única.
2. cfg_unid.webp | unid.cor | **Cor da etiqueta:** cor da faixa na folha A4 e nas telas.
3. cfg_unid.webp | unid.envia | **"Enviar à central" vem…:** se a caixa já vem marcada na Nova OS desta loja.
4. cfg_unid.webp | unid.etq | A **prévia da etiqueta** mostra como ela sai, com a explicação de cada parte.
5. cfg_unid.webp | unid.feriado | **Dias fechados e feriados:** não contam no prazo de entrega. **Copiar dias desta unidade** traz o calendário de outra loja.
:::

## Loja nova

1. **+ Nova unidade**, tipo **Box (atendimento)**.
2. Nome, endereço, WhatsApp da loja (vai na mensagem de pronto), sigla e cor.
3. Horário de cada dia e os feriados.
4. Dados fiscais, se ela tiver CNPJ próprio.
5. Em **Usuários**, ligue a atendente a esta loja.

> O endereço e o WhatsApp da unidade aparecem nas mensagens enviadas ao cliente. Mantenha atualizados.

## Desativar

Em **Situação › Inativa** a unidade some da Nova OS, mas as OS antigas continuam nos relatórios.
`
},
{
  slug:"lacres",
  titulo:"Etiqueta automática ou lacres pré-numerados",
  categoria:"config",
  resumo:"O que é a opção de lacres pré-numerados e quando ligar.",
  tags:["lacre","pré-numerado","numerado","etiqueta","código","malote","dados gerais"],
  telas:["config"],
  admin:true,
  corpo:`
Cada par precisa de um código único para ninguém confundir os tênis entre a loja e a central.

## Desligado (recomendado)

O sistema cria o código sozinho ao salvar a OS: sigla da loja, número da OS e número do par (\`CTU-0012-1\`). Ele sai impresso na etiqueta. Ninguém digita nada, e não há risco de número repetido.

## Ligado

Só serve se as lojas usarem **lacres físicos já numerados de fábrica** (aqueles de plástico, como os de malote) e quiserem usar o número do lacre como código do par. Com a opção ligada:

- a Nova OS ganha o campo **Lacre nº\\*** em cada par, obrigatório;
- o sistema não deixa usar um número que já está em outro par em aberto;
- a busca acha o par pelo número do lacre.

A opção fica em **Configurações › Dados gerais**.

> Se a loja usa etiqueta impressa, deixe desligado: é um campo a menos para a atendente e uma fonte de erro a menos.
`
},
{
  slug:"servicos-precos",
  titulo:"Serviços, preços e prazos",
  categoria:"config",
  resumo:"Mudar preço com data de vigência, prazo em dias úteis e categorias.",
  tags:["serviço","preço","tabela","prazo","sla","categoria","reajuste","valor","novo serviço"],
  telas:["config"],
  admin:true,
  corpo:`
:::passos Reajustar um preço
1. cfg_serv.webp | serv.novo | Na linha do serviço, digite o **novo preço**.
2. cfg_serv.webp | serv.desde | Escolha **a partir de** quando vale.
3. cfg_serv.webp | serv.prazo | Ajuste o **prazo** em dias úteis, se mudou.
4. cfg_serv.webp | serv.salvar | Clique em **Salvar** na linha.
:::

As OS antigas mantêm o preço da época: o preço vigente é escolhido pela data da OS.

## Prazo

Em **dias úteis**, contados pelo calendário de cada loja. Ao abrir a OS, o par recebe o prazo do serviço mais demorado dele.

## Categorias

- Para trocar um serviço de categoria, mude a categoria na linha e salve.
- **Renomear categoria** muda o nome em todos os serviços dela.
- A categoria **Acessórios** é a que aparece na Venda no balcão do caixa.

## Desativar

Desmarque **Ativo**. O serviço some da Nova OS e continua nas OS antigas e nos relatórios.

## Custo de material

Na coluna **Custo material**, informe quanto se gasta de material em cada serviço (ex.: R$ 35 de tinta em cada tingimento). O Financeiro mostra o custo de material estimado do mês. Esse valor é só uma estimativa e não entra no resultado.
`
},
{
  slug:"formas-pagamento",
  titulo:"Formas de pagamento e taxas da maquininha",
  categoria:"config",
  resumo:"As formas que aparecem no caixa e o percentual de cada uma.",
  tags:["pagamento","taxa","maquininha","cartão","pix","crédito","débito","percentual"],
  telas:["config"],
  admin:true,
  corpo:`
Em **Configurações › Formas de pagamento** ficam as formas que a atendente escolhe ao receber, com a taxa de cada uma.

- A taxa é o percentual que a maquininha desconta. O Ateliê absorve: o cliente paga o valor da OS.
- Mudou a taxa? Edite o percentual e clique em **Salvar taxas**. Vale para os pagamentos registrados daqui em diante; os antigos guardam a taxa da época.
- **+ Forma** cria uma nova (por exemplo, um link de pagamento). **Remover** tira da lista sem apagar os pagamentos antigos.

> Confira as taxas com o extrato da maquininha uma vez por mês. A diferença aparece no resultado do financeiro.
`
},
{
  slug:"modelos-whatsapp",
  titulo:"Modelos de mensagem do WhatsApp",
  categoria:"config",
  resumo:"Editar as mensagens de abertura e de pronto e criar novos modelos com variáveis.",
  tags:["whatsapp","modelo","template","mensagem","texto","variável","lembrete","avaliação"],
  telas:["config"],
  admin:true,
  corpo:`
Em **Configurações › Mensagens do WhatsApp** ficam os textos que saem prontos da OS.

:::passos Criar um modelo
1. cfg_msg.webp | msg.novo | Clique em **+ Novo modelo**.
2. cfg_msg.webp | msg.nome | Dê um **nome** e diga **para que serve** (aparece para a atendente na OS).
3. cfg_msg.webp | msg.vars | Escreva o texto. As **variáveis** entram clicando (vão para onde está o cursor) ou arrastando até o ponto do texto.
4. cfg_msg.webp | msg.prev | A **prévia** mostra a mensagem com os dados da última OS. Variável escrita errado fica em vermelho.
5. cfg_msg.webp | msg.salvar | **Salvar modelo**. Ele aparece na OS em "Outras mensagens", com Copiar e WhatsApp.
:::

## As variáveis

| Variável | Vira |
| --- | --- |
| {cliente} | Primeiro nome do cliente |
| {nome} | Nome completo |
| {os} | Número da OS |
| {entrada} / {previsao} | Data de entrada / previsão de entrega |
| {itens} | Pares e serviços |
| {total} / {pago} / {restante} / {saldo} | Valores da OS |
| {unidade} / {endereco} | Loja e endereço com WhatsApp |

## Os dois modelos fixos

**Abertura da OS** e **Pronto para retirada** ligam os botões fixos da OS e do Fluxo. O nome deles não muda e eles não podem ser excluídos. O texto você edita; **Voltar ao texto padrão** desfaz as alterações.

> Desmarque **Ativo** para esconder um modelo da OS sem apagá-lo.
`
},
{
  slug:"usuarios",
  titulo:"Usuários e funções",
  categoria:"config",
  resumo:"Dar acesso a uma pessoa nova, mudar a função e tirar o acesso.",
  tags:["usuário","acesso","funcionário","cadastrar pessoa","função","permissão","permissões","perfil","demitido","novo atendente","menu"],
  telas:["config"],
  admin:true,
  corpo:`
## Pessoa nova

O acesso só é criado pelo sistema, por um administrador. O cadastro pela tela de login está fechado: ninguém cria conta sozinho.

1. Em **Configurações › Usuários**, no quadro **Adicionar pessoa**, preencha o **nome**, o **e-mail**, a **função**, as **lojas** (para atendente ou gerente; pode marcar mais de uma) e a **senha provisória** que você quer dar (pelo menos 8 caracteres, com letras e números).
2. Clique em **Criar acesso**.
3. Passe a senha pessoalmente (não mande em grupo). No primeiro acesso, a pessoa é obrigada a trocar por uma senha dela.

Se a pessoa esquecer a senha, ela usa **Esqueci minha senha** na tela de entrada. Ou o administrador clica em **Nova senha** na linha dela, digita outra senha provisória e salva. No próximo acesso ela troca de novo.

## Tirar o acesso

Escolha **Sem acesso** e salve. A pessoa continua conseguindo entrar com a senha, mas não vê nada. Contas antigas sem função, criadas antes do fechamento do cadastro, também aparecem assim: só dê função a quem você conhece. O que ela registrou continua no nome dela.

> Ninguém consegue mudar a própria função. Mantenha pelo menos dois administradores, para não ficar sem acesso às configurações.

## O que cada função enxerga

Em **Configurações › Permissões por perfil** o administrador marca quais telas aparecem para Atendente, Central e Contador. O administrador sempre vê tudo. **Configurações** e **Avisos do dia** são só dele. **Voltar ao padrão** restaura a configuração original.

1. cfg_perm.webp | perm.marca | Marque ou desmarque a tela na coluna da função. O traço (—) indica tela que aquela função não pode ter.
2. cfg_perm.webp | perm.padrao | **Voltar ao padrão** desfaz as mudanças e volta à configuração original.
3. cfg_perm.webp | perm.salvar | **Salvar permissões**. Quem estiver com o sistema aberto vê o menu novo ao recarregar.

| Função | Telas no padrão |
|---|---|
| Atendente | Painel, Nova OS, Ordens, Fluxo dos pares, Caixa do dia |
| Central | Produção, Prazos, Ordens |
| Contador | Financeiro, Relatórios, Notas fiscais |

> A permissão decide o que aparece no menu. O que cada função pode gravar é protegido no banco: quem não é administrador não cancela OS (só pede), não muda valores nem pagamentos já registrados, e vê Financeiro e Relatórios só para consulta.

## Gerente

O perfil **Gerente** é para quem cuida da operação sem ser administrador. Ele vê todas as lojas, abre OS em qualquer uma, lança e paga despesas, marca quem fez cada serviço e fecha a semana da equipe. Não muda configurações, não cancela OS nem altera valores (só pede, como a atendente) e não vê o relatório de descontos. Não precisa escolher loja ao cadastrar.
`
},
{
  slug:"marcas",
  titulo:"Marcas",
  categoria:"config",
  resumo:"A lista de sugestões do campo Marca e como corrigir nomes digitados errado.",
  tags:["marca","nike","adidas","sugestão","corrigir marca"],
  telas:["config"],
  admin:true,
  corpo:`
As marcas aparecem como sugestão no campo **Marca** da Nova OS. Se a atendente digita uma marca nova, ela entra na lista sozinha ao salvar a OS.

- **✎** corrige o nome (por exemplo, "nike" para "Nike"). Vale para as próximas OS; as antigas ficam com o nome que foi digitado.
- **×** desativa uma marca digitada errado: ela para de aparecer como sugestão.
- **Adicionar** cadastra uma marca antes de alguém digitar.
`
},
{
  slug:"espaco-auditoria",
  titulo:"Auditoria, alertas de segurança e espaço do banco",
  categoria:"config",
  resumo:"Quem alterou o quê, alertas de segurança automáticos, relatório e espaço do banco.",
  tags:["espaço","banco","limite","fotos","apagar fotos","auditoria","log","quem alterou","acessos","login","alerta","segurança","relatório","pdf","invasão","senha"],
  telas:["config","auditoria"],
  admin:true,
  corpo:`
## Espaço usado

O plano gratuito do Supabase tem 500 MB de banco e 1 GB de arquivos. A barra mostra quanto já foi usado. Acima de 70%, aparece um aviso no Painel dos administradores.

**Liberar espaço:** as fotos são o que mais ocupa. Escolha a partir de quantos dias depois da entrega (ou do cancelamento) as fotos podem ser apagadas e clique em **Apagar essas fotos**. Dados da OS e notas fiscais não são apagados.

## Auditoria

Fica no menu **Sistema › Auditoria**, só para administradores. Registra sozinha quem criou, alterou ou apagou cada OS, venda, despesa, configuração, usuário e pessoa da equipe, e cada entrada, saída e troca de senha. Guarda só o que mudou. Ninguém consegue alterar nem apagar esse histórico pelo sistema.

- **Filtros:** o que aconteceu (incluiu, alterou, excluiu, entrou, saiu, trocou a senha), onde (OS, despesas, equipe, usuários, acessos…), período e busca por número da OS, registro ou e-mail.
- **Detalhes** em texto: o que mudou, com valores e datas já formatados. Nos acessos aparecem o IP e o navegador (ex.: Chrome / Windows, Safari / iPhone).
- **Quem: "direto no banco"** quer dizer que a mudança foi feita no Supabase, fora do sistema, por quem tem acesso técnico.
- **Gerar relatório** abre o histórico filtrado em uma página para imprimir ou salvar em PDF.
- Acessos ficam 90 dias, as demais alterações 24 meses e os alertas vistos 12 meses. A limpeza é automática.

## Alertas de segurança

O banco cria os alertas sozinho quando algo foge do normal. Cada alerta vai na hora para o **sino** de todos os administradores (e para o celular de quem ativou). Ao ler no sino, o alerta fica como visto aqui; nesta tela também dá para marcar tudo como visto de uma vez. Veja [Sino de notificações](notificacoes).

| Alerta | Quando aparece |
| --- | --- |
| Aparelho ou navegador novo | A pessoa entrou de um aparelho ou navegador que nunca tinha usado |
| Rede de internet nova | Entrou de uma rede (provedor ou local) nunca usada por ela |
| Fora do horário | Entrada entre 22h e 6h |
| Muitas exclusões | 5 ou mais registros apagados pela mesma pessoa em 10 minutos |
| Usuários | Usuário criado, removido ou com função ou loja alterada |
| Direto no banco | Alteração feita no Supabase, fora do sistema (no máximo um alerta a cada 30 minutos) |
| Desconto alto | Desconto acima de 20% em uma OS |
| Data retroativa | OS lançada com data retroativa, com o motivo |
| Pagamento alterado | Pagamento já registrado em uma OS foi alterado |

> Um alerta não quer dizer que houve problema: a primeira entrada pelo celular novo de uma atendente também gera alerta. Serve para você saber e conferir. Se não reconhecer uma entrada, troque a senha da pessoa em Configurações › Usuários.

> Use o histórico para responder "quem mudou o preço desta OS?" ou "quem entregou este par?".
`
}
];

/* Frases que as pessoas digitam na ajuda, apontando para o artigo que resolve.
   As primeiras de cada função aparecem em "Mais procurados". */
window.AJ_TAREFAS = [
  { quero:"Imprimir a lista de serviço da bancada",     slug:"abrir-os",        papeis:["atendente","gerente","central"] },
  { quero:"Corrigir telefone ou incluir serviço numa OS", slug:"abrir-os",        papeis:["atendente","gerente"] },
  { quero:"Cancelar uma OS (cliente desistiu)",          slug:"abrir-os",        papeis:["atendente","gerente"] },
  { quero:"Mudar a data de entrega de uma OS",             slug:"abrir-os",        papeis:["atendente","gerente"] },
  { quero:"Lançar o aluguel dos próximos 12 meses",       slug:"financeiro",        papeis:["gerente","contador"] },
  { quero:"Lançar uma compra parcelada (máquina em 20x)", slug:"financeiro",        papeis:["gerente","contador"] },
  { quero:"Pagar uma conta lançada",                      slug:"financeiro",        papeis:["gerente","contador"] },
  { quero:"Saber se é despesa ou investimento",           slug:"financeiro",        papeis:["gerente","contador"] },
  { quero:"Marcar quem fez cada serviço",                 slug:"equipe",            papeis:["gerente"] },
  { quero:"Fechar a semana e pagar o sapateiro",          slug:"equipe",            papeis:["gerente"] },
  { quero:"Cadastrar o sapateiro ou a lavadora",          slug:"equipe",            admin:true },
  { quero:"Ver os descontos dados no mês",                slug:"relatorios",        admin:true },
  { quero:"Abrir uma OS",                                 slug:"abrir-os",          papeis:["atendente","gerente"] },
  { quero:"Avisar o cliente que o tênis está pronto",     slug:"avisar-pronto",     papeis:["atendente","gerente"] },
  { quero:"Receber o pagamento e entregar",               slug:"entregar",          papeis:["atendente","gerente"] },
  { quero:"Achar o tênis pronto na prateleira",           slug:"nichos",            papeis:["atendente","gerente"] },
  { quero:"Organizar a prateleira de prontos",            slug:"nichos",            papeis:["atendente","gerente"] },
  { quero:"Enviar os pares para a central",               slug:"enviar-central",    papeis:["atendente","gerente"] },
  { quero:"Receber e concluir os pares na central",       slug:"central-receber",   papeis:["central","gerente"] },
  { quero:"Imprimir ou reimprimir a etiqueta",            slug:"etiqueta",          papeis:["atendente","gerente"] },
  { quero:"Ver o que precisa de atenção hoje",            slug:"painel",            papeis:["atendente","central","gerente"] },
  { quero:"Lançar uma despesa ou fechar o mês",           slug:"financeiro",        papeis:["contador","gerente"] },
  { quero:"Emitir a nota fiscal de uma OS",               slug:"notas-fiscais",     papeis:["contador","gerente"] },
  { quero:"Ver os relatórios do mês",                     slug:"relatorios",        papeis:["contador","gerente"] },
  { quero:"Achar uma OS pelo lacre ou pelo telefone",     slug:"buscar-os",         papeis:["atendente","central","gerente"] },
  { quero:"Mandar a OS para o cliente no WhatsApp",       slug:"whatsapp-os",       papeis:["atendente","gerente"] },
  { quero:"Cliente que já veio: preencher o cadastro",    slug:"cliente-cadastrado",papeis:["atendente","gerente"] },
  { quero:"Registrar sinal ou pagamento na entrada",      slug:"pagamento-entrada", papeis:["atendente","gerente"] },
  { quero:"Dar desconto",                                  slug:"pagamento-entrada", papeis:["atendente","gerente"] },
  { quero:"Vender meia ou palmilha no balcão",            slug:"venda-balcao",      papeis:["atendente","gerente"] },
  { quero:"Conferir o caixa no fim do dia",               slug:"caixa-do-dia",      papeis:["atendente","gerente"] },
  { quero:"Pagar o motoboy com o dinheiro do caixa",      slug:"caixa-saida",       papeis:["atendente","gerente"] },
  { quero:"Desfazer uma etapa marcada errado",            slug:"corrigir-etapa",    papeis:["atendente","central","gerente"] },
  { quero:"Cancelar uma OS",                              slug:"cancelar-os",       papeis:["atendente","gerente"] },
  { quero:"Pedir o cancelamento de uma OS",               slug:"cancelar-os",       papeis:["atendente","central","gerente"] },
  { quero:"Aprovar um pedido de cancelamento",            slug:"cancelar-os",       admin:true },
  { quero:"Lançar uma OS que esqueci de abrir no dia",    slug:"abrir-os",          papeis:["atendente","gerente"] },
  { quero:"Achar uma OS do talão de papel",               slug:"buscar-os",         papeis:["atendente","central","gerente"] },
  { quero:"Ordenar a lista de ordens",                    slug:"buscar-os",         papeis:["atendente","central","gerente"] },
  { quero:"Atualizar o sistema para a versão nova",       slug:"nova-versao" },
  { quero:"Escolher o que cada função vê no menu",        slug:"usuarios",          admin:true },
  { quero:"Trocar minha senha",                           slug:"entrar-e-senha" },
  { quero:"Esqueci minha senha",                          slug:"entrar-e-senha" },
  { quero:"Entender o que significa cada parte da etiqueta", slug:"etiqueta",       papeis:["atendente","gerente"] },
  { quero:"Dar acesso a um funcionário novo",             slug:"usuarios",          admin:true },
  { quero:"Dar nova senha para um funcionário",            slug:"usuarios",          admin:true },
  { quero:"Mudar o preço de um serviço",                  slug:"servicos-precos",   admin:true },
  { quero:"Criar uma mensagem pronta de WhatsApp",        slug:"modelos-whatsapp",  admin:true },
  { quero:"Cadastrar feriado ou dia em que a loja fecha", slug:"unidades",          admin:true },
  { quero:"Abrir uma loja nova no sistema",               slug:"unidades",          admin:true },
  { quero:"Ver os clientes que sumiram",                  slug:"clientes",          admin:true },
  { quero:"Receber o resumo das 7h30 no celular",         slug:"notificacoes",      admin:true },
  { quero:"Ver e limpar as notificações do sino",          slug:"notificacoes",      papeis:["atendente","central","gerente"] },
  { quero:"Mudar os prazos dos avisos e das escaladas",    slug:"notificacoes",      admin:true },
  { quero:"Saber quem alterou uma OS",                    slug:"espaco-auditoria",  admin:true },
  { quero:"Ver os alertas de segurança",                  slug:"espaco-auditoria",  admin:true },
  { quero:"Gerar relatório da auditoria em PDF",          slug:"espaco-auditoria",  admin:true },
  { quero:"Entender a opção de lacres pré-numerados",     slug:"lacres",            admin:true },
  { quero:"Mudar a taxa da maquininha",                   slug:"formas-pagamento",  admin:true },
  { quero:"Instalar o sistema no celular",                slug:"celular" }
];
