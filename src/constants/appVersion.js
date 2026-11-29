export const APP_VERSION = '1.1.5';
export const APP_BUILD_TAG = '2026.11.29-frosted-onboarding-uniform-modals';

/**
 * Histórico de atualizações (mais recente no topo).
 * Para futuras versões (1.1.6, 1.2.0, etc.), basta adicionar uma nova entrada no início do array.
 */
export const APP_CHANGELOG = [
  {
    version: '1.1.5',
    date: '29/11/2026',
    title: 'Onboarding Fosco Suave e Modais Padronizados (Ajuda, Suporte e Sobre)',
    highlights: [
      'Substituído o overlay preto sólido do Onboarding por efeito fosco suave nos cartões não focados (opacidade 0.08 e desfoque na Web), mantendo o cartão ativo 100% nítido e o rodapé fixo em 100dvh.',
      'Convertidas as telas de Ajuda e Guia Rápido, Suporte e Informações e Sobre o Aplicativo para modais de cartão centralizados e roláveis (85dvh na Web / 85% no Android), seguindo o mesmo padrão visual e de rolagem do modal de Privacidade.',
    ],
  },
  {
    version: '1.1.4',
    date: '29/11/2026',
    title: 'Onboarding 100dvh, Apelido Obrigatório no Sync e Confirmação na Galeria',
    highlights: [
      'Aplicado sombreamento intenso (rgba(8, 12, 20, 0.88)) e bloqueio de leitura nos passos inativos do Onboarding, além de rodapé fixo em 100dvh na Web móvel para manter "Próximo" e "Começar a Usar" sempre visíveis.',
      'Tornado obrigatório o preenchimento de "Seu Nome ou Apelido" (mínimo de 2 caracteres, sem preenchimento automático silencioso) antes de gerar ou ler QR Code em Sincronizar App.',
      'Corrigida a sobreposição da confirmação de exclusão na Galeria de Etiquetas: o diálogo agora abre dentro do próprio visualizador em tela cheia (zIndex: 9999 / elevation: 99), funcionando acima da imagem no Android e na Web.',
    ],
  },
  {
    version: '1.1.3',
    date: '29/11/2026',
    title: 'Onboarding Guiado, Privacidade Resumida e Limpeza Imediata da Galeria',
    highlights: [
      'Novo onboarding interativo etapa por etapa (Etapa 1 a 5) com destaque progressivo no cartão atual, esmaecimento dos cartões seguintes, botão "Próximo" / "Começar a Usar" e atalho "Pular apresentação".',
      'Avisos de privacidade de primeiro uso encurtados para leitura rápida com botão "Saiba mais sobre privacidade" abrindo o novo modal "Privacidade e Armazenamento de Dados", também acessível diretamente nas Configurações.',
      'Garantida a remoção imediata das fotos das etiquetas na Galeria e nas listas sincronizadas ao excluir um produto ou uma lista inteira, mantendo o soft delete preservado no Supabase.',
    ],
  },
  {
    version: '1.1.2',
    date: '29/11/2026',
    title: 'Desvinculação Bilateral em Tempo Real, UI Limpa e Apelido Local',
    highlights: [
      'Implementada desvinculação bilateral automática em tempo real: ao desvincular um aparelho, a sala registra os participantes ativos e notifica o outro dispositivo para encerrar o vínculo na hora com aviso claro.',
      'Adicionado campo "Seu Nome ou Apelido" salvo localmente no aparelho (@minha_lista_compras:sync_nickname) com nota de privacidade transparente, exibindo "Conectado com: [Apelido]" quando os aparelhos estão pareados.',
      'Eliminados os cartões e botões redundantes na tela Sincronizar App: o fluxo inicial exibe apenas o apelido local e os dois botões diretos ("Compartilhar QR Code" e "Ler QR Code"), abrindo o QR Code sob demanda com "Aguardando outro aparelho ler o QR Code..." e "Cancelar / Voltar".',
    ],
  },
  {
    version: '1.1.1',
    date: '29/11/2026',
    title: 'Correção da Sincronização QR Code, Diagnóstico Real e Soft Delete Transparente',
    highlights: [
      'Corrigida a criação e conexão de salas em Sincronizar App com upsert idempotente (onConflict: "room_id"), leitura via EXPO_PUBLIC_SUPABASE_URL/ANON_KEY + Constants.expoConfig.extra e serialização segura de payloads JSONB.',
      'Aprimorado o canal Realtime com atualização de status ("Reconectando..."), polling alternativo automático a cada 10 segundos quando o WebSocket estiver bloqueado e exibição transparente dos detalhes técnicos de erro com botão "Tentar Novamente".',
      'Implementada política transparente de Soft Delete para fotos de etiquetas: as imagens removidas somem imediatamente das listas e da Galeria de Etiquetas (tabela public.tag_photos com deleted_at), permanecendo preservadas no bucket "etiquetas".',
      'Adicionado o modal de consentimento e privacidade na primeira captura ("Armazenamento e Privacidade das Etiquetas"), aviso resumido na câmera (Android e Web) e controle unificado em Configurações > Câmera e Fotos das Etiquetas.',
    ],
  },
  {
    version: '1.1.0',
    date: '29/11/2026',
    title: 'Sincronizar App em Tempo Real via QR Code (Sem Login)',
    highlights: [
      'Nova opção "Sincronizar App" no topo das Configurações com indicador em tempo real ("Não vinculado" ou "Sincronizado • Ativo") para espelhar listas, itens e lembretes entre Android e Web sem necessidade de cadastro ou senha.',
      'Fluxo completo em QR Code: "Compartilhar QR Code" (com botão Copiar Código/Link) e "Ler QR Code" via câmera ao vivo no Android, câmera Web + imagem da galeria (jsQR) ou colagem manual.',
      'Mesclagem segura por timestamps no vínculo inicial (nenhum dado local é perdido), espelhamento bidirecional debounced via Supabase Realtime (tabela sync_rooms) e fila de reenvio automático offline.',
    ],
  },
  {
    version: '1.0.13',
    date: '28/11/2026',
    title: 'Fotos das Etiquetas Unificadas no Supabase Storage (Android e Web)',
    highlights: [
      'Armazenamento de fotos das etiquetas migrado e unificado no Supabase Storage (bucket "etiquetas") com compressão leve (800px, JPEG 0.75) e fallback offline automático.',
      'Liberado o ícone de miniatura/visualização da foto nos cards de produtos na versão Web, com o mesmo modal de ampliação e exclusão do app Android.',
      'Removido o bloqueio "Galeria indisponível na versão Web": a Galeria de Etiquetas agora funciona de forma completa no navegador e no Android, listando e gerenciando as imagens com exclusão sincronizada.',
    ],
  },
  {
    version: '1.0.11',
    date: '28/11/2026',
    title: 'Câmera Ao Vivo e Recorte Interativo na Web',
    highlights: [
      'Novo visor de câmera Web integrado com transmissão traseira ao vivo, guia verde de enquadramento, leitura opcional de EAN-13/EAN-8 (BarcodeDetector), botão de Flash e seletor de Galeria sem abrir o fluxo nativo do Android.',
      'Nova tela interativa de recorte pós-captura em HTML5 Canvas com alças de canto e borda arrastáveis por toque ou mouse, opções "Cancelar", "Usar Inteira" e "Recortar e Continuar" com margem superior extra (+12%) e normalização de largura para OCR.',
      'Fluxo original da câmera e do recorte nativos no aplicativo Android preservado 100% intacto.',
    ],
  },
  {
    version: '1.0.10',
    date: '28/11/2026',
    title: 'Navegação Web Sem Cortes e Consolidação dos 3 Temas Oficiais',
    highlights: [
      'Corrigido o corte inferior nos rótulos da barra de abas ("Minhas Compras", "Lembretes" e "Resumo de Gastos") em navegadores móveis usando altura mínima flexível (minHeight: 62), espaçamento superior/inferior dedicado e lineHeight: 15 com overflow visível.',
      'Consolidado o seletor de temas para apenas 3 opções oficiais: Material You (padrão), Material You Escuro (superfícies tonais #111318 / #1D2026 e destaque #A8C7FA) e Matrix Neon.',
      'Implementada migração automática no AsyncStorage para redirecionar qualquer tema legado removido para "Material You" sem quebrar instalações existentes.',
    ],
  },
  {
    version: '1.0.9',
    date: '28/11/2026',
    title: 'Exportação Web Estática e Publicação Automatizada no GitHub Pages',
    highlights: [
      'Adicionado suporte completo à exportação Web estática (output: "single" em app.json e baseUrl dinâmico em app.config.js) mantendo 100% de compatibilidade com o APK Android.',
      'Layout Web responsivo centralizado com largura máxima de 480px em telas largas de desktop e largura total em celulares.',
      'Implementados fallbacks seguros para navegador: avisos amigáveis para câmera/EAN otimizados no app Android, suporte à Web Speech API (pt-BR) no ditado por voz, download direto no navegador para backups/logs (.zip/.json/.txt) e desativação segura da galeria local em disco na Web.',
      'Automatizada a publicação no GitHub Pages com npm run deploy:web (scripts/deploy-gh-pages.js com .nojekyll, 404.html e fontes de ícones) e workflow CI em .github/workflows/deploy-pages.yml.',
    ],
  },
  {
    version: '1.0.8',
    date: '24/11/2026',
    title: 'Modo Simplificado Padrão, Onboarding Unificado, Correção OCR e Fallback de API',
    highlights: [
      'Modo Simplificado definido como padrão no cadastro de itens (exibindo Nome com microfone interno, Quantidade e Preço), com pílula de alternância rápida no topo do formulário e opção dedicada em Configurações > Cadastro de Itens.',
      'Preferências de Câmera e Fotos das Etiquetas unificadas entre Onboarding e Configurações (salvamento das fotos, som da câmera e exclusão automática por período sincronizados em tempo real).',
      'Corrigido filtro de preço equivalente por quilo/litro ("PRECO EQUIVALE A 119.600P/kg") e números de 3 casas decimais para nunca sobrescrever o preço principal da etiqueta.',
      'Adicionado fallback automático gratuito para Open Products Facts quando o Open Food Facts retorna HTTP 404 (itens não-alimentícios como filtros de papel, limpeza e higiene).',
      'Reforçada a rejeição de nomes corrompidos por reflexo em acrílico no OCR, entregando o campo limpo para digitação ou ditado rápido.',
    ],
  },
  {
    version: '1.0.7',
    date: '24/11/2026',
    title: 'Microfone Minimalista Interno e Proteção para Expo Go',
    highlights: [
      'Botão de microfone redesenhado como ícone minimalista translúcido integrado na borda direita interna do campo "Nome do produto", mantendo largura total para digitação.',
      'Blindagem do módulo nativo de reconhecimento de voz em voiceInputService.js para evitar erros no Expo Go e exibir aviso amigável em PT-BR.',
    ],
  },
  {
    version: '1.0.6',
    date: '23/11/2026',
    title: 'Ditado por Voz no Campo Nome do Produto',
    highlights: [
      'Adicionado botão de microfone exclusivo ao lado do campo "Nome do produto" no formulário de itens (adição manual, edição e conferência pós-câmera) com reconhecimento de voz em português (pt-BR).',
      'Feedback visual pulsante ("Ouvindo... fale o nome do produto"), transcrição parcial em tempo real, capitalização automática e sugestão inteligente de categoria após o ditado.',
      'Fallback gracioso em PT-BR quando executado em ambientes sem módulo nativo de voz (como Expo Go) e encerramento automático do microfone ao fechar o modal.',
    ],
  },
  {
    version: '1.0.5',
    date: '23/11/2026',
    title: 'Automação de Build e Download Versionado do APK',
    highlights: [
      'Adicionado o script multiplataforma "npm run build:apk" (scripts/build-apk.js) para gerar o APK preview no EAS e salvá-lo automaticamente com o número da versão em builds/.',
      'Atualização do .gitignore (ignorando builds/ e *.apk) e da documentação técnica do projeto.',
    ],
  },
  {
    version: '1.0.4',
    date: '23/11/2026',
    title: 'Tema Material You e Refinamentos de Interface',
    highlights: [
      'Tema cartográfico minimalista renomeado para "Material You" ("Minimalista, cartográfico e com superfícies flutuantes"), mantendo migração transparente para quem já utilizava o tema salvo.',
      'Sincronização da versão 1.0.4 no aplicativo, documentação e registros de diagnóstico técnico.',
    ],
  },
  {
    version: '1.0.3',
    date: '23/11/2026',
    title: 'Novo Tema Google Maps (Minimalista e Cartográfico)',
    highlights: [
      'Adicionado o tema selecionável "Google Maps" em Configurações > Temas com paleta oficial cartográfica (#F1F3F4, #1A73E8, #1E8E3E, #F9AB00, #D93025).',
      'Geometria em pílula para botões, filtros e campos de busca, combinada com cartões brancos de elevação flutuante suave e divisores sutis (#E8EAED).',
      'Tipografia equilibrada com pesos 600, espaçamento sutil e dígitos tabulares (tabular-nums) nos valores de preços.',
    ],
  },
  {
    version: '1.0.2',
    date: '23/11/2026',
    title: 'Testador de API com Câmera EAN e Diagnóstico Organizado',
    highlights: [
      'Reorganização dos Logs de Diagnóstico em 4 subpartes visuais claras (Ambiente & Versão, Testador de API, Exportação & Manutenção e Histórico de Eventos).',
      'Novo testador de consulta na API Open Food Facts com entrada manual de EAN e leitura direta de código de barras pela câmera.',
      'Exibição detalhada de status HTTP, tempo de resposta, categoria sugerida e prévia estruturada dos dados retornados.',
    ],
  },
  {
    version: '1.0.1',
    date: '23/11/2026',
    title: 'OCR Geométrico, GS1 Brasil e Telemetria de Diagnóstico',
    highlights: [
      'OCR geométrico aprimorado com leitura de centavos sobrescritos em cartazes e etiquetas promocionais (DE / POR).',
      'Regras reforçadas para etiquetas de balança (priorizando TOTAL sobre R$/kg) e proteção contra leitura falsa do símbolo R$.',
      'Validação GS1 Brasil (prefixos 789/790 + Módulo-10) com retry automático e filtro de nomes numéricos da API.',
      'Telemetria anônima (LGPD) comparando preenchimento automático vs. edição manual no diagnóstico técnico.',
      'Exclusão total de dados em Configurações agora também limpa completamente logs de diagnóstico e cache de produtos.',
    ],
  },
  {
    version: '1.0.0',
    date: '15/11/2026',
    title: 'Lançamento Inicial 100% Offline-First',
    highlights: [
      'Gestão completa de listas de compras, orçamento em tempo real, lembretes reutilizáveis e resumo de gastos com gráficos.',
      'Câmera integrada com leitor de código de barras, recorte interativo de etiquetas, galeria compactada e backup completo (.zip e .json).',
      'Sistema multi-temas com geometria adaptativa e privacidade total sem servidores ou cadastro.',
    ],
  },
];
