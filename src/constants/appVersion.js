export const APP_VERSION = '1.4.3';
export const APP_BUILD_TAG = '2026.12.02-scanner-fast-timeout-and-local-ean-cache';

/**
 * Histórico de atualizações (mais recente no topo).
 * Para futuras versões (1.4.4, 1.5.0, etc.), basta adicionar uma nova entrada no início do array.
 */
export const APP_CHANGELOG = [
  {
    version: '1.4.3',
    date: '02/12/2026',
    title: 'Leitura de Código de Barras Muito Mais Rápida no Mercado',
    highlights: [
      'Leitura de código de barras muito mais rápida no mercado: a busca do produto e a leitura do preço pela foto agora acontecem ao mesmo tempo.',
      'Eliminados travamentos quando a internet está lenta ou a consulta externa demora para responder.',
      'Memória inteligente no aparelho: produtos já lidos antes são reconhecidos quase instantaneamente, sem precisar consultar a internet novamente.',
    ],
  },
  {
    version: '1.4.2',
    date: '02/12/2026',
    title: 'Sincronização em Nuvem via QR Code Corrigida no Android',
    highlights: [
      'Corrigida a configuração de conexão para sincronização em nuvem via QR Code e galeria de etiquetas na versão instalada no Android.',
      'Mensagens de erro de conexão aprimoradas para linguagem simples e direta ao usuário.',
    ],
  },
  {
    version: '1.4.1',
    date: '02/12/2026',
    title: 'Configurações Corrigidas no Android e Espaçamento da Barra Inferior',
    highlights: [
      'Corrigida a abertura da janela de Configurações no aplicativo Android para exibir todas as opções com rolagem fluida.',
      'Ajustado o espaçamento da barra inferior e dos rodapés no Android para que os botões de navegação do celular nunca cubram as abas ou totais.',
    ],
  },
  {
    version: '1.4.0',
    date: '01/12/2026',
    title: 'Resumo Mensal Limpo, Configurações Unificadas e Fotos no Relatório',
    highlights: [
      'Tela de Resumo de Gastos simplificada e focada na Evolução Mensal, mostrando o comparativo mês a mês de forma limpa e direta.',
      'Configurações reorganizadas sem informações repetidas: ajuda e diagnóstico reunidos em uma única Central de Suporte e Diagnóstico, e versão, privacidade e exclusão reunidos em Sobre o Aplicativo & Privacidade.',
      'Cadastro de itens padronizado no modo simplificado para adicionar produtos com mais rapidez.',
      'Seletor de temas simplificado apenas para Claro e Escuro, com transição automática segura para quem usava o tema Matrix Neon.',
      'Exclusão de dados unificada em uma única ação "Excluir Todos os Dados" e textos de privacidade atualizados sem avisos de retenção na nuvem.',
      'Relatórios de diagnóstico exportados agora incluem automaticamente as fotos das etiquetas capturadas.',
    ],
  },
  {
    version: '1.3.1',
    date: '01/12/2026',
    title: 'Botão Compacto + nos Lembretes e Teclado Estável no Enter',
    highlights: [
      'Botão compacto com ícone + na barra rápida dos lembretes, liberando mais espaço de digitação sem estourar a borda em telas estreitas.',
      'Teclado mantido estável e aberto continuamente ao pressionar Enter ou tocar no botão +, sem fechar e reabrir entre lembretes seguidos.',
    ],
  },
  {
    version: '1.3.0',
    date: '01/12/2026',
    title: 'Botão Voltar na Web, Microfone nos Lembretes e Ícone do Carrinho Azul',
    highlights: [
      'Suporte completo ao botão e gesto de voltar do celular e do navegador na versão Web: fecha janelas abertas primeiro, depois sai da seleção, volta das listas para o início e retorna para Minhas Compras antes de sair do site.',
      'Corrigida falha inesperada ao abrir listas de lembretes.',
      'Botão de microfone restaurado na barra de adição rápida dos lembretes para ditar itens por voz sem perder o ritmo de digitação.',
      'Restaurado o desenho original do carrinho de compras no ícone do app e do navegador, agora com fundo azul.',
    ],
  },
  {
    version: '1.2.9',
    date: '01/12/2026',
    title: 'Teclado Fixo nos Lembretes, Menos Poluição no Teclado e Ícone Azul',
    highlights: [
      'O teclado agora permanece fixo e contínuo (sem fechar e abrir a cada item) ao adicionar vários lembretes em sequência por Enter ou pelo botão "+ Adicionar".',
      'Ocultada a barra de preenchimento automático de senhas e cartões do navegador acima do teclado ao digitar lembretes, buscas ou nomes de produtos.',
      'Ícone do navegador e do aplicativo atualizado do verde antigo para o azul principal atual do app.',
    ],
  },
  {
    version: '1.2.8',
    date: '01/12/2026',
    title: 'Rolagem por Toque Corrigida em Todas as Telas',
    highlights: [
      'Padronizada e corrigida a rolagem por toque em todas as telas e janelas do aplicativo (Minhas Compras, Itens da Compra, Lembretes, Resumo de Gastos e Configurações) ao acessar pelo navegador do celular e no Android.',
    ],
  },
  {
    version: '1.2.7',
    date: '01/12/2026',
    title: 'Lembretes Mais Rápidos, Leitura de Preços Aprimorada e Diagnóstico em .md',
    highlights: [
      'Nova barra de adição rápida nos detalhes do lembrete: digite o item e pressione Enter ou toque em "+ Adicionar" para incluir vários lembretes em sequência sem abrir janelas a cada item.',
      'Corrigida a rolagem vertical em listas grandes de lembretes tanto no aplicativo Android quanto no navegador móvel.',
      'Leitura de preços pela câmera ainda mais precisa, ignorando valores proporcionais por litro, quilo ou unidade e evitando preços duplicados.',
      'Exportação de diagnóstico simplificada em um único arquivo .md pronto para leitura e compartilhamento.',
      'Corrigido erro ao apagar todos os dados locais e na nuvem nas Configurações.',
    ],
  },
  {
    version: '1.2.5',
    date: '29/11/2026',
    title: 'Botão de Câmera Restaurado no Testador de Consulta',
    highlights: [
      'Restaurado o botão "Ler Código (Câmera)" no Testador de Consulta de Produtos nas Configurações, funcionando tanto no app Android quanto na versão Web.',
    ],
  },
  {
    version: '1.2.4',
    date: '29/11/2026',
    title: 'Correção Definitiva do Criador nos Lembretes Compartilhados',
    highlights: [
      'Corrigida definitivamente a identificação do criador de cada lista de lembretes compartilhada entre dispositivos, exibindo corretamente "Meu lembrete" ou "Lembrete de [Apelido]" e preservando a opção de salvar cópia ao encerrar a sincronização.',
    ],
  },
  {
    version: '1.2.3',
    date: '29/11/2026',
    title: 'Botão Criar Nova Lista Padronizado e Paridade nos Lembretes',
    highlights: [
      'Padronizado o arredondamento em pílula do botão "+ Criar Nova Lista" em Minhas Compras para ficar idêntico ao botão "+ Criar Lista de Lembretes" e ao restante do aplicativo.',
      'Unificada a lógica de criação, sincronização e exibição dos selos de origem ("Meu lembrete" ou "Lembrete de [Nome]") nos lembretes compartilhados, seguindo exatamente o mesmo padrão de Minhas Compras.',
    ],
  },
  {
    version: '1.2.2',
    date: '29/11/2026',
    title: 'Lista de Dispositivos Conectados e Correção no Dono dos Lembretes',
    highlights: [
      'O aviso "Conectado com sucesso!" agora aparece apenas uma única vez no momento em que o aparelho é pareado, sem reaparecer ao abrir as Configurações depois.',
      'Novo botão "Exibir dispositivos conectados" dentro de Sincronizar App mostrando todos os aparelhos da sala e quem é o Anfitrião (Host) ou Convidado.',
      'Corrigida a identificação do criador nos lembretes compartilhados para exibir corretamente "Meu lembrete" ou "Lembrete de [Apelido]".',
    ],
  },
  {
    version: '1.2.1',
    date: '29/11/2026',
    title: 'Sincronização Persistente, Confirmação ao Conectar e Base Própria de Produtos',
    highlights: [
      'A sincronização entre aparelhos agora permanece conectada mesmo após fechar o aplicativo, reiniciar o celular ou atualizar para uma nova versão, encerrando o vínculo apenas quando você tocar em "Desvincular Aparelho".',
      'Nova tela de confirmação "Conectado com sucesso à: [Apelido]" ao parear aparelhos, com opção "OK" para voltar às listas e "Conectar mais dispositivos" para quem gerou o QR Code.',
      'Corrigida a exibição do selo "Meu lembrete" / "Lembrete de [Apelido]" em todos os lembretes compartilhados.',
      'Leitura de código de barras ainda mais rápida com base própria de produtos escaneados, alimentada automaticamente pelas suas leituras e confirmações.',
    ],
  },
  {
    version: '1.2.0',
    date: '29/11/2026',
    title: 'Edição Bidirecional Completa, Cópia de Lembretes e Exclusão Total',
    highlights: [
      'Sincronização bidirecional completa dentro das listas compartilhadas: itens adicionados, editados, marcados ou removidos pelo aparelho convidado agora aparecem na hora para quem gerou o QR Code (e vice-versa), mantendo convidados diferentes isolados entre si.',
      'Lembretes sincronizados agora exibem os selos "Meu lembrete" ou "Lembrete de [Apelido]" e contam com a opção "Salvar uma cópia deste lembrete" para manter uma cópia independente após o fim da sincronização.',
      'Tela de boas-vindas focada apenas no uso diário do aplicativo, exibindo os avisos de privacidade na nuvem apenas no momento em que você usa a câmera ou abre a sincronização.',
      'Nova opção em Configurações > Excluir Dados para apagar apenas os dados deste aparelho ou apagar todos os seus dados locais e da nuvem de forma definitiva.',
    ],
  },
  {
    version: '1.1.9',
    date: '29/11/2026',
    title: 'Boas-vindas Mais Suaves, Selo de Origem Limpo e Cópia de Lista Compartilhada',
    highlights: [
      'Esmaecimento mais suave e agradável nos passos seguintes da tela de boas-vindas, mantendo o passo atual bem destacado.',
      'Selo de origem ("Minha lista" ou "Lista de [Nome]") reposicionado para abaixo da data na tela inicial e em uma barra própria abaixo do topo dentro da lista, evitando qualquer corte em títulos longos.',
      'Nova opção "Salvar uma cópia desta lista" em listas recebidas por sincronização: a lista continua atualizando em tempo real enquanto conectada e vira uma cópia independente no seu aparelho assim que a sincronização terminar.',
    ],
  },
  {
    version: '1.1.7',
    date: '29/11/2026',
    title: 'Sincronização Direta Isolada, Ícone Bicolor e Selo ao Lado do Nome',
    highlights: [
      'Sincronização direta apenas com quem gerou o QR Code, sem cruzar listas entre convidados diferentes nem expor salas antigas ao gerar um novo QR Code.',
      'Ícone de sincronização no topo mais limpo (sem bolinha extra), ficando amarelo enquanto aguarda outro aparelho e verde quando conectado.',
      'Correção de contraste nos textos e botões do resumo rápido de sincronização em todos os temas (Claro, Escuro e Matrix Neon).',
      'Selo de origem ("Minha lista" ou "Lista de [Nome]") movido para ao lado do nome da lista na tela inicial e nos detalhes da compra.',
    ],
  },
  {
    version: '1.1.6',
    date: '29/11/2026',
    title: 'Indicador Verde de Sincronização, Origem das Listas e Textos Mais Claros',
    highlights: [
      'Botões do topo padronizados em todas as telas e novo ícone verde indicando quando a sincronização entre aparelhos está ativa, abrindo um resumo rápido com o nome do aparelho conectado.',
      'Aviso automático na sincronização quando dois aparelhos estiverem em versões diferentes do app, além de etiquetas indicando se cada lista é "Minha lista" ou "Lista de [Apelido]".',
      'Cartões fora de foco na apresentação inicial com efeito fosco mais escuro e discreto para destacar ainda mais o passo atual.',
      'Textos do app, avisos de privacidade e histórico de novidades revisados para uma linguagem simples e fácil de entender.',
    ],
  },
  {
    version: '1.1.5',
    date: '29/11/2026',
    title: 'Apresentação Inicial Mais Suave e Telas Padronizadas',
    highlights: [
      'Cartões fora de foco na apresentação inicial com efeito fosco suave, mantendo o cartão atual bem nítido e os botões de navegação sempre visíveis.',
      'Telas de Ajuda e Guia Rápido, Suporte e Informações e Sobre o Aplicativo agora abrem em cartões centralizados e fáceis de rolar, seguindo o mesmo visual da tela de Privacidade.',
    ],
  },
  {
    version: '1.1.4',
    date: '29/11/2026',
    title: 'Apresentação Ajustada, Apelido Obrigatório e Confirmação na Galeria',
    highlights: [
      'Melhoria no destaque do passo atual na apresentação inicial, com rodapé fixo no celular e no navegador para manter os botões "Próximo" e "Começar a Usar" sempre acessíveis.',
      'Preenchimento obrigatório de "Seu Nome ou Apelido" (mínimo de 2 letras) antes de gerar ou ler o QR Code na sincronização entre aparelhos.',
      'Confirmação de exclusão na Galeria de Etiquetas corrigida para aparecer sempre acima da foto ampliada no Android e no navegador.',
    ],
  },
  {
    version: '1.1.3',
    date: '29/11/2026',
    title: 'Apresentação Passo a Passo, Privacidade Resumida e Limpeza da Galeria',
    highlights: [
      'Nova apresentação interativa passo a passo (Etapa 1 a 5) com destaque no cartão atual, botão "Próximo" / "Começar a Usar" e atalho "Pular apresentação".',
      'Avisos de privacidade mais curtos e diretos, com botão "Saiba mais sobre privacidade" abrindo o resumo completo de Privacidade e Armazenamento de Dados.',
      'Remoção imediata das fotos das etiquetas na Galeria e nas listas sincronizadas ao apagar um produto ou uma lista inteira.',
    ],
  },
  {
    version: '1.1.2',
    date: '29/11/2026',
    title: 'Desvinculação nos Dois Aparelhos, Visual Limpo e Apelido Local',
    highlights: [
      'Desvinculação automática nos dois aparelhos: ao encerrar a conexão em um celular ou navegador, o outro aparelho também é avisado e desconectado na hora.',
      'Campo "Seu Nome ou Apelido" salvo apenas no seu aparelho para identificar facilmente com quem você está conectado.',
      'Tela de Sincronizar App simplificada, com acesso direto aos botões "Compartilhar QR Code" e "Ler QR Code".',
    ],
  },
  {
    version: '1.1.1',
    date: '29/11/2026',
    title: 'Melhorias na Sincronização por QR Code e Privacidade das Etiquetas',
    highlights: [
      'Conexão por QR Code mais estável e confiável, com reconexão automática quando a internet oscilar e botão "Tentar Novamente" em caso de falha.',
      'Política transparente para fotos das etiquetas: ao apagar uma foto, produto ou lista, a imagem é removida imediatamente da sua lista e da galeria.',
      'Aviso de consentimento na primeira foto da etiqueta e controle unificado em Configurações > Câmera e Fotos das Etiquetas.',
    ],
  },
  {
    version: '1.1.0',
    date: '29/11/2026',
    title: 'Sincronizar App em Tempo Real via QR Code (Sem Login)',
    highlights: [
      'Nova opção "Sincronizar App" nas Configurações para espelhar listas, itens e lembretes entre celular e computador sem precisar de cadastro ou senha.',
      'Conexão prática por QR Code usando a câmera, imagem da galeria ou código copiado.',
      'Mesclagem segura na primeira conexão para não perder nada que já estava salvo em cada aparelho, com atualização automática quando voltar a ter internet.',
    ],
  },
  {
    version: '1.0.13',
    date: '28/11/2026',
    title: 'Fotos das Etiquetas na Nuvem no Android e na Web',
    highlights: [
      'Fotos das etiquetas agora ficam salvas na nuvem em formato leve, com funcionamento automático mesmo quando estiver sem internet.',
      'Visualização ampliada e exclusão de fotos liberadas também nos cartões de produtos da versão Web.',
      'Galeria de Etiquetas liberada e funcionando por completo tanto no aplicativo Android quanto no navegador.',
    ],
  },
  {
    version: '1.0.11',
    date: '28/11/2026',
    title: 'Câmera Ao Vivo e Recorte Interativo no Navegador',
    highlights: [
      'Novo visor de câmera na versão Web com guia verde de enquadramento, leitura de código de barras, botão de Flash e escolha de foto da galeria.',
      'Nova tela interativa de recorte após fotografar no navegador com alças arrastáveis e opção "Usar Inteira" ou "Recortar e Continuar".',
      'Experiência original da câmera e do recorte no aplicativo Android mantida intacta.',
    ],
  },
  {
    version: '1.0.10',
    date: '28/11/2026',
    title: 'Navegação Sem Cortes no Navegador e 3 Temas Oficiais',
    highlights: [
      'Corrigido o corte nos nomes das abas inferiores ("Minhas Compras", "Lembretes" e "Resumo de Gastos") em navegadores de celular.',
      'Seletor de temas simplificado para 3 opções oficiais: Material You (padrão), Material You Escuro e Matrix Neon.',
      'Migração automática para o tema padrão para quem usava temas antigos removidos.',
    ],
  },
  {
    version: '1.0.9',
    date: '28/11/2026',
    title: 'Versão Web Completa e Layout Responsivo',
    highlights: [
      'Suporte completo à versão Web para usar o aplicativo direto do navegador em computadores e celulares.',
      'Layout ajustado para ficar centralizado em telas grandes e aproveitar toda a largura no celular.',
      'Suporte a ditado por voz em navegadores compatíveis e download direto de backups.',
    ],
  },
  {
    version: '1.0.8',
    date: '24/11/2026',
    title: 'Modo Simplificado Padrão e Leitura de Preços Mais Precisa',
    highlights: [
      'Modo Simplificado definido como padrão ao adicionar produtos (mostrando apenas Nome com microfone, Quantidade e Preço), com botão rápido para alternar para o modo completo.',
      'Preferências de Câmera e Fotos das Etiquetas unificadas entre a apresentação inicial e as Configurações.',
      'Melhoria na leitura de etiquetas para ignorar preços por quilo ou litro e focar sempre no valor principal do produto.',
      'Ampliação da busca automática de produtos para incluir também itens de limpeza, higiene e utilidades.',
    ],
  },
  {
    version: '1.0.7',
    date: '24/11/2026',
    title: 'Microfone Integrado no Campo de Nome',
    highlights: [
      'Botão de microfone reposicionado de forma discreta dentro do campo "Nome do produto", deixando mais espaço para digitar.',
      'Aviso amigável em português caso o dispositivo não tenha suporte ao reconhecimento de voz.',
    ],
  },
  {
    version: '1.0.6',
    date: '23/11/2026',
    title: 'Ditado por Voz no Nome do Produto',
    highlights: [
      'Adicionado botão de microfone no campo "Nome do produto" com reconhecimento de voz em português.',
      'Transcreve em tempo real enquanto você fala e sugere a categoria automaticamente.',
    ],
  },
  {
    version: '1.0.5',
    date: '23/11/2026',
    title: 'Melhorias na Geração de Versões Android',
    highlights: [
      'Automação na geração do instalador Android com numeração automática de versão.',
    ],
  },
  {
    version: '1.0.4',
    date: '23/11/2026',
    title: 'Tema Material You e Refinamentos de Interface',
    highlights: [
      'Tema minimalista atualizado para "Material You", mantendo a transição transparente para quem já o utilizava.',
    ],
  },
  {
    version: '1.0.3',
    date: '23/11/2026',
    title: 'Novo Tema Minimalista e Cartões Flutuantes',
    highlights: [
      'Novo tema claro com cartões de bordas arredondadas, divisores suaves e números alinhados nos valores de preços.',
    ],
  },
  {
    version: '1.0.2',
    date: '23/11/2026',
    title: 'Diagnóstico Organizado nas Configurações',
    highlights: [
      'Área de diagnóstico reorganizada em seções claras com testador de código de barras e exportação de registros.',
    ],
  },
  {
    version: '1.0.1',
    date: '23/11/2026',
    title: 'Leitura Inteligente de Cartazes e Etiquetas de Balança',
    highlights: [
      'Leitura aprimorada de preços grandes com centavos menores em cartazes e etiquetas promocionais (DE / POR).',
      'Regras reforçadas para etiquetas de balança, priorizando o valor TOTAL sobre o preço por quilo.',
      'Limpeza total de dados nas Configurações agora apaga também registros e histórico temporário.',
    ],
  },
  {
    version: '1.0.0',
    date: '15/11/2026',
    title: 'Lançamento Inicial',
    highlights: [
      'Gestão completa de listas de compras, orçamento em tempo real, lembretes reutilizáveis e resumo de gastos com gráficos.',
      'Câmera integrada com leitura de código de barras, recorte de etiquetas, galeria de fotos e backup completo.',
      'Temas personalizáveis e privacidade total sem precisar criar conta.',
    ],
  },
];
