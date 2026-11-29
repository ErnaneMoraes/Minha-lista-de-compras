# Minha Lista de Compras 🛒

Aplicativo móvel e web moderno, prático e **100% offline-first** para gerenciamento de listas de compras, listas de lembretes reutilizáveis e controle financeiro em tempo real no supermercado.

O aplicativo elimina a surpresa do valor total no caixa e dispensa cadastro, login ou conexão com a internet. Conta com **leitura inteligente de etiquetas de prateleira por câmera (OCR)** com recorte interativo, **categorização automática com aprendizado local**, **resumo visual de gastos** e **backup seletivo em `.json`** com suporte a "Abrir com..." no Android.

---

## 📌 Sumário
- [Problema que Resolve](#-problema-que-resolve)
- [Funcionalidades Implementadas](#-funcionalidades-implementadas)
- [Leitura Inteligente de Etiquetas (OCR)](#-leitura-inteligente-de-etiquetas-ocr)
- [Tecnologias Utilizadas](#-tecnologias-utilizadas)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Como Executar o Projeto](#-como-executar-o-projeto)
- [Publicação Web de Testes (GitHub Pages)](#-publicação-web-de-testes-github-pages)
- [Geração de APK Android (Build & Download Automatizado)](#-geração-de-apk-android-build--download-automatizado)

---

## 💡 Problema que Resolve

Fazer compras com calculadora manual ou anotações em papel é demorado e propenso a erros. Além disso, muitos aplicativos exigem cadastro, dependem de internet ou exibem anúncios invasivos.

O **Minha Lista de Compras** resolve isso ao oferecer:
1. **Controle total de gastos em tempo real:** A cada produto adicionado, o total do carrinho é recalculado instantaneamente com alertas visuais de orçamento.
2. **Agilidade no registro:** Permite fotografar a etiqueta da gôndola, recortar com precisão e preencher preço e produto automaticamente — com escolha rápida caso haja múltiplos valores na etiqueta.
3. **Privacidade total (100% Offline):** Não possui servidores externos nem nuvem. Todos os dados ficam armazenados exclusivamente no aparelho do usuário, com portabilidade via arquivos `.json`.

---

## 🚀 Funcionalidades Implementadas

### 1. Gestão de Listas de Compras (`Minhas Compras`)
- **Criação, edição e exclusão** (individual ou em lote) de múltiplas listas de compras.
- **Orçamento opcional com alertas visuais:** Exibe avisos progressivos ao atingir 80% ou ultrapassar 100% do limite definido.
- **Filtros por status:** Abas rápidas para visualizar **Todas**, **Em aberto** ou **Finalizadas**.
- **Finalização e Reabertura:** Ao finalizar uma compra, ela fica protegida contra alterações acidentais e passa a compor o Resumo de Gastos; caso necessário, pode ser reaberta a qualquer momento com confirmação explícita.
- **Data customizável:** Exibe data no padrão brasileiro (`DD/MM/AAAA`), com opção de ajustar a data de referência.

### 2. Gerenciamento de Produtos na Lista
- **Barra de ação tripla no rodapé:** `[Lembretes]` | `[+ Adicionar Produto]` | `[Câmera]`.
- **Adição Manual, Modo Simplificado Padrão e Ditado por Voz no Nome:** O formulário abre por padrão no **Modo Simplificado** (Nome, Quantidade e Preço, mantendo `category` e `unit` inferidos em segundo plano), com pílula **`Simplificado`** no cabeçalho para alternar na hora para o Modo Completo (incluindo Unidade, Categoria e Descrição) e ajuste de padrão em **Configurações > Cadastro de Itens**. Inclui também máscara monetária BRL (`R$ 0,00`) e ícone de **microfone minimalista translúcido integrado dentro do campo Nome do produto** (`pt-BR`, com transcrição em tempo real, capitalização automática e fallback seguro no Expo Go).
- **Categorização Automática Inteligente:** Dicionário local com mais de 420 palavras-chave (incluindo *Mercearia*, *Hortifruti*, *Frios e Laticínios*, *Açougue*, *Padaria*, *Bebidas*, *Limpeza*, *Higiene Pessoal*, *Farmácia*, *Medicamentos* e *Outros*) e **aprendizado local** que memoriza as categorias escolhidas pelo usuário.
- **Controle rápido de quantidade:** Botões `-` e `+` diretamente no card de cada produto, além de busca em tempo real e edição ao tocar no card.
- **Rodapé Fixo Totalizador:** Exibe permanentemente o valor total da compra, contagem de produtos/itens e status do orçamento.

### 3. Listas de Lembretes Reutilizáveis (`Lembretes`)
- **Listas temáticas:** Crie listas fixas como *"Compra do Mês"*, *"Farmácia"* ou *"Churrasco"* para reutilizar sempre que precisar.
- **Tela de detalhes padronizada:** Mesmo layout limpo das listas de compras, com cabeçalho verde, busca de itens, controle rápido de quantidade (`-` / `+` mínimo 1), edição ao toque e resumo total no rodapé.
- **Importação Inteligente para Compras:** Dentro de qualquer lista de compras, importe itens de qualquer lista de lembretes escolhendo entre **Tirar foto da etiqueta (OCR)** ou **Adicionar manualmente**, com rastreamento de itens já importados.

### 4. Resumo de Gastos (`Relatório`)
- **Filtros de período flexíveis:** **Mês atual**, **Selecionar mês** (seletor dedicado de mês/ano), **Últimos 3 meses**, **Últimos 6 meses**, **Últimos 12 meses** e **Período total**.
- **Gráficos interativos em SVG:** Alternância entre **Gráfico de Barras** (evolução financeira) e **Gráfico de Pizza** (distribuição detalhada por categoria com paleta de cores dedicada).
- **Indicadores financeiros:** Total gasto, média por compra e quantidade de compras finalizadas no período selecionado.

### 5. Fotos das Etiquetas Compactadas (Supabase Storage), Soft Delete Transparente e Consentimento
- **Consentimento Transparente na Primeira Captura (`TagPhotoConsentModal`):** Antes de fotografar a primeira etiqueta, o aplicativo exibe um aviso claro em português (**"Armazenamento e Privacidade das Etiquetas"**) explicando que as imagens são enviadas à nuvem (Supabase) para manter a Galeria sincronizada e aprimorar o OCR, e que permanecem retidas no servidor mesmo após exclusão na lista ou galeria — com escolha livre entre **Concordar e Salvar Etiquetas** ou **Usar Apenas Leitura Local (Sem Nuvem)**, além de aviso permanente na câmera e alternância em **Configurações > Câmera e Fotos das Etiquetas**.
- **Armazenamento Unificado (Android + Web):** Quando autorizado, o recorte é compactado (largura máx. `800px`, JPEG `0.75`) e enviado ao bucket **`etiquetas`** no **Supabase Storage**, registrando metadados de auditoria na tabela **`public.tag_photos`** (`storage_path`, `public_url`, `device_id`, `product_name`, `extracted_price`, `consent_accepted`, `deleted_at`).
- **Política de Soft Delete e Ocultação Imediata:** Ao remover uma foto de um item, excluir um produto ou apagar uma lista inteira, o app executa **Soft Delete** (`deleted_at` em `public.tag_photos` preservando o arquivo no bucket) e remove imediatamente as referências das listas locais, do espelhamento (`sync_rooms`) e da **Galeria de Etiquetas**, que exibe exclusivamente fotos vinculadas a itens ativos do usuário.
- **Visualização Rápida e Galeria Unificada (Android e Web):** Produtos com foto exibem o ícone de miniatura com modal de ampliação e opção de exclusão tanto no celular quanto no navegador, mantendo a **Galeria de Etiquetas** 100% funcional em ambas as plataformas.

### 6. Backup Compactado (`.zip` / `.json`), Exclusão Granular e Integração Android
- **4 Modos de Exportação:**
  - **Backup Completo (`.zip`):** Empacota `backup.json` (listas, histórico e lembretes) + todas as fotos das etiquetas em `etiquetas/*.jpg` usando `jszip`.
  - **Apenas Fotos das Etiquetas (`.zip`):** Exporta todas as fotos salvas junto a um `photos_manifest.json` com metadados dos produtos.
  - **Apenas Listas de Compras (`.json`)** e **Apenas Lembretes (`.json`):** Arquivos leves ideais para compartilhar listas rapidamente.
- **Importação Automática (`.zip` e `.json`) + Android "Abrir com...":** Detecta automaticamente o formato do arquivo (seja pelo seletor nas Configurações ou abrindo diretamente um `.zip` / `.json` no Android), restaura as imagens para `tag_photos/` e revincula os itens após confirmação.
- **Exclusão Granular (`Configurações > Excluir Dados`):** Permite apagar separadamente **Todas as Fotos das Etiquetas**, **Todas as Listas de Compras**, **Todas as Listas de Lembretes** ou **Todos os Dados do Aplicativo** (incluindo cache de produtos e logs de diagnóstico), sempre com `ConfirmModal` e botão de atalho **"Fazer Backup Antes"** nas exclusões em massa.

### 7. Experiência do Usuário, Multi-Temas, Onboarding e Documentação Interna
- **Configurações em Acordeões Recolhíveis:** Seções organizadas em acordeões (**Temas**, **Cadastro de Itens**, **Câmera e Fotos das Etiquetas**, **Backup de Dados**, **Excluir Dados** e **Suporte e Informações**) que iniciam recolhidos para navegação limpa.
- **Sistema de Temas Consolidado (3 Temas Oficiais):** Lista vertical com amostras bicolores e migração automática de temas legados para o padrão:
  - **Material You** *(padrão)* — claro minimalista (`#F1F3F4`), destaque azul (`#1A73E8`), botões/filtros em pílula, cartões brancos flutuantes e preços tabulares
  - **Material You Escuro** — contraparte escura tonal (`#111318` / `#1D2026`), destaque suave (`#A8C7FA`) e texto de alto contraste (`#E2E2E9`)
  - **Matrix Neon** — tema escuro de alto contraste verde fósforo com geometria reta/tech
- **Onboarding Guiado por Etapas e Revisitável:** Tela inicial de boas-vindas com leitura sequencial em 5 etapas (**Etapa 1 de 5** até **Etapa 5 de 5**), destaque progressivo com foco no cartão ativo, botão **`Próximo`** / **`Começar a Usar`**, atalho **`Pular apresentação`** e bloco de **Câmera e Fotos das Etiquetas**, podendo ser revista a qualquer momento em **Configurações > Ajuda**.
- **Central de Privacidade e Avisos Resumidos (`PrivacyPolicyModal`):** Diálogos de primeiro uso curtos (máximo de 2 frases objetivas) acompanhados de **`Saiba mais sobre privacidade`**, abrindo o modal detalhado **"Privacidade e Armazenamento de Dados"** — também fixado em **Configurações**.
- **Telas de Ajuda e Sobre (com Histórico de Atualizações):** Acessíveis em **Configurações** em modais roláveis padronizados (`AjudaModal`, `SuporteModal` e `SobreModal`), oferecendo guia passo a passo (`Ajuda e Guia Rápido`) e informações de versão (`v1.1.9`), **Histórico de Atualizações** em linguagem simples (`src/constants/appVersion.js`), privacidade sem cadastro e link do repositório oficial (`Sobre o Aplicativo`).
- **Indicador Bicolor de Sincronização, Origem das Listas e Cópia Local:** Quando uma sala de sincronização está ativa, um ícone limpo no topo mostra o estado em amarelo (aguardando outro aparelho) ou verde (conectado), abrindo um resumo rápido de alto contraste com o nome do aparelho conectado. Cada lista exibe de forma limpa se é `Minha lista` ou `Lista de [Apelido]` (abaixo da data na tela inicial e em barra própria dentro da lista), com isolamento direto entre anfitrião e convidado, aviso de versões diferentes e a opção **Salvar uma cópia desta lista** para manter uma cópia independente após o encerramento da sincronização.
- **Sincronizar App em Tempo Real via QR Code (sem Login) e Desvinculação Bilateral:** Em **Configurações > Sincronizar App**, informe um **Nome ou Apelido local** (salvo apenas no aparelho e usado só enquanto sincronizado) e escolha entre **Compartilhar QR Code** ou **Ler QR Code** (câmera Android/Web, imagem `jsQR` ou colagem de código). O sistema exibe a presença do outro dispositivo (**Conectado com: ...**), sincroniza com `upsert` idempotente + fallback automático por polling (`10s`), diagnostica erros reais e realiza **desvinculação bilateral automática** quando um dos aparelhos encerra a conexão.
- **Resiliência, Privacidade (LGPD) e Telemetria Local:** Proteção global com `<ErrorBoundary>`, logs técnicos locais anônimos em conformidade com a LGPD (com versão/build, registro de falhas e telemetria comparando preenchimento automático vs. editado manualmente, sem coleta de dados pessoais), otimização com `React.memo` e confirmações seguras via `ConfirmModal`.

---

## 🔍 Leitura Inteligente de Etiquetas (OCR)

O aplicativo utiliza uma pipeline otimizada para etiquetas de prateleira brasileiras:

1. **Câmera Integrada com Travamento de Código de Barras (EAN-13/EAN-8), Som Configurável e Auto-Enquadramento (`CameraCaptureModal.js`):**
   - Utiliza `CameraView` (`expo-camera`) em fluxo de 2 etapas sem pressa: ao apontar para um código de barras comercial (`ean13` ou `ean8`, validado por dígito verificador GS1 Módulo-10 e ignorando códigos de balança iniciados por `2`), o código fica **travado** na sessão (`Código lido: ...`) para o usuário poder afastar o celular e fotografar a etiqueta de preço inteira sem risco de sobrescrita acidental, com botão **`Recomeçar`** para limpar e ler outro código. Inclui ainda opção para silenciar o **Som da câmera ao fotografar** em **Configurações > Fotos das Etiquetas** e detecção automática dos limites da etiqueta no recorte interativo (`PanResponder`).
2. **Pré-processamento Adaptativo e Fallback para Etiquetas Amarelas (`NativeOcrBridge.native.js` / `labelOcr.native.js`):**
   - Normalização adaptativa de contraste com margem branca generosa (`48px`), upscaling mínimo de `1100px` e passada de fallback automática em escala de cinza limpa caso etiquetas amarelas recortadas rentes às bordas retornem pouco texto ou nenhum preço.
3. **Motor OCR Offline:**
   - **Web:** Execução direta via `tesseract.js`.
   - **Mobile (Android/iOS):** Ponte headless via `react-native-webview` com Tesseract.js embarcado.
4. **OCR Geométrico, Cartazes Promocionais e Etiquetas de Balança (`labelParser.js`):**
   - **Margem Superior Extra (`+12%`) e Normalização (`1000–1200px`):** Preserva títulos no topo da etiqueta e nitidez de centavos sobrescritos antes do OCR.
   - **Junção 2D de Centavos Sobrescritos:** Reúne reais em tipografia grande (`height >= 1.35x` mediana) com centavos sobrescritos à direita (`"9"` + `",49"` -> `9,49`; `"12"` + `",98"` -> `12,98`).
   - **Regras Promocionais e de Balança:** Exclui valores riscados ou secundários (`DE:`, `VALOR 100GR`, `VALOR KG`, `P/ NÃO COOPERADO`, `RS/kg`, `IBPT`, `TARA`, `PESO`), prioriza âncoras principais (`POR:`, `À VISTA`, `TOTAL`), protege contra leitura falsa de `R$` como dígito (`9` + `5,49` -> `5,49`) e descarta títulos ilegíveis retornando `""` limpo.
5. **Enriquecimento Híbrido Open Food Facts + Open Products Facts (GS1 Brasil 789/790) + Cache Inteligente (`productLookupService.js`):**
   - **Fluxo 1 + 1b (GS1 Brasil 789/790 ou EAN-8 comercial + Módulo-10):** Aceita exclusivamente `EAN-13` brasileiro (`789`/`790`) ou `EAN-8` comercial lidos pela câmera nativa, com timeout de `6,5s` e 1 retry rápido (`1,5s`) apenas em erros transitórios de rede/5xx. Quando o Open Food Facts retorna `HTTP 404` (itens não-alimentícios como filtros de papel, limpeza ou higiene), consulta automaticamente o **Open Products Facts** (`world.openproductsfacts.org`) antes de cair para o OCR local. Rejeita nomes numéricos/EAN vindos da API preservando categoria/quantidade e revalida automaticamente categorias antigas no cache (`Outros`/`Hortifruti`).
   - **Sem EAN comercial ou etiquetas de balança (prefixo `2`):** Não realiza chamadas externas de busca textual, retornando imediatamente o resultado do OCR local (`origem: 'ocr_local'`) com filtro contra textos ilegíveis de moiré/reflexo (deixando o nome vazio para digitação limpa enquanto preserva o preço).
   - **Indicador Visual Discreto de Origem:** A miniatura da etiqueta no modal do produto exibe um ícone circular discreto no canto inferior esquerdo indicando a origem do preenchimento: **Globo** (Open Food Facts online), **Raio** (Cache Local sem rede) ou **Câmera** (Leitura Local por OCR).
   - **Baixo Consumo de Rede e Armazenamento:** Timeout de `6,5s` (`AbortController`), fallback 100% offline automático, cache local LRU ultracompacto limitado a `300` entradas (`< 25 KB`) e limpeza automática de arquivos temporários de OCR.

---

## 🛠️ Tecnologias Utilizadas

| Tecnologia / Pacote | Versão | Finalidade |
| :--- | :--- | :--- |
| **Expo** | `^58.0.0` | Plataforma, SDK e ferramental de desenvolvimento e build |
| **React Native** | `0.88.1` | Framework base multiplataforma (Android / iOS / Web) |
| **React** | `19.3.0` | Biblioteca de interface reativa |
| **@react-native-async-storage/async-storage** | `2.2.0` | Armazenamento local persistente (100% Offline-First) |
| **@react-navigation/native** / **stack** / **bottom-tabs** | `^7.x` | Navegação por pilha e abas inferiores |
| **expo-image-picker** / **expo-image-manipulator** | `~58.0.x` | Captura de fotos e recorte de etiquetas |
| **expo-file-system** / **expo-sharing** / **expo-document-picker** | `~58.0.x` | Exportação, compartilhamento e importação de backups `.json` |
| **react-native-svg** | `15.16.0` | Gráficos de barras e pizza no Resumo de Gastos |
| **react-native-webview** + **tesseract.js** | `14.0.1` / `^7.0.0` | Motor de Reconhecimento Óptico de Caracteres (OCR) |
| **@expo/vector-icons** (`FontAwesome6`) | `^15.0.2` | Ícones padronizados em toda a interface |

---

## 📁 Estrutura do Projeto

```text
Minha lista de compras/
├── App.js                                    # Raiz, navegação (Stack + Tabs), onboarding e deep link .json
├── app.json                                  # Configuração Expo, permissões, ícone adaptativo e intentFilters
├── package.json                              # Dependências (Expo SDK 58 / React Native 0.88)
├── components/
│   ├── common/
│   │   ├── Buttons/                          # Botões reutilizáveis (SaveButton, CancelButton, DeleteButton)
│   │   ├── ErrorBoundary.js                  # Tratamento global de erros de renderização com recuperação
│   │   ├── NativeOcrBridge.native.js         # Bridge OCR mobile (WebView)
│   │   └── NativeOcrBridge.web.js            # Bridge OCR web
│   ├── modals/
│   │   ├── WebImageCropperModal.js           # Recorte interativo HTML5 Canvas exclusivo para Web
│   │   ├── SyncAppModal.js                   # Modal de pareamento QR Code, diagnóstico e status Realtime
│   │   ├── PrivacyPolicyModal.js             # Central completa "Privacidade e Armazenamento de Dados"
│   │   ├── AjudaModal.js                     # Modal rolável padronizado "Ajuda e Guia Rápido"
│   │   ├── SuporteModal.js                   # Modal rolável padronizado "Suporte e Informações"
│   │   ├── SobreModal.js                     # Modal rolável padronizado "Sobre o Aplicativo"
│   │   ├── TagPhotoConsentModal.js           # Aviso resumido de consentimento na 1ª captura (+ Saiba mais)
│   │   └── ShoppingModals/
│   │       ├── CameraCaptureModal.js         # Câmera e recorte nativos do Android/iOS (intacto)
│   │       ├── WebCameraCaptureModal.js      # Visor de câmera Web ao vivo com galeria e overlay nativo
│   │       ├── ConfirmModal.js               # Modal padrão de confirmação
│   │       ├── ItemFormModal.js              # Formulário de produto/lembrete com máscara BRL
│   │       ├── ListFormModal.js              # Formulário de lista, orçamento e data
│   │       ├── OcrProgressModal.js           # Progresso visual da leitura OCR
│   │       ├── SettingsModal.js              # Configurações em acordeões (Temas, Fotos, Backup, Suporte)
│   │       └── TagPhotoPreviewModal.js       # Visualizador ampliável de fotos das etiquetas
│   └── StyleSheet/                           # Paleta e estilos globais
└── src/
    ├── context/
    │   └── AppSettingsContext.js             # Contexto global de temas, geometria e sincronização de dados
    ├── theme/
    │   └── themes.js                         # 3 temas oficiais (Material You, Material You Escuro, Matrix Neon) e migração legada
    ├── pages/
    │   ├── Listas/
    │   │   ├── ListasScreen.js               # Tela inicial: listas de compras, filtros e seleção em lote
    │   │   └── ListaDetalhesScreen.js        # Detalhes da compra: itens, OCR, lembretes e orçamento
    │   ├── Lembretes/
    │   │   ├── LembretesScreen.js            # Listagem de listas de lembretes reutilizáveis
    │   │   └── LembreteDetalhesScreen.js     # Detalhes padronizados da lista de lembretes
    │   ├── Onboarding/
    │   │   └── OnboardingScreen.js           # Fluxo guiado de boas-vindas no primeiro acesso
    │   ├── Settings/
    │   │   ├── AjudaScreen.js                # Guia passo a passo completo para usuários
    │   │   ├── GaleriaEtiquetasScreen.js     # Galeria de fotos das etiquetas com busca, filtros e exclusão
    │   │   └── SobreScreen.js                # Informações do app, privacidade 100% offline e GitHub
    │   └── RelatorioScreen.js                # Resumo de Gastos com gráficos (Barras/Pizza) e filtros
    ├── services/
    │   ├── backupArchiveService.js           # Exportação e importação de backups compactados (.zip e .json)
    │   ├── labelParser.js                    # Extração de preço(s), nome, unidade e EAN da etiqueta
    │   ├── productLookupService.js           # Enriquecimento híbrido Open Food Facts + Open Products Facts + cache LRU
    │   ├── supabaseClient.js                 # Cliente Supabase condicional para armazenamento e sincronização
    │   ├── syncService.js                    # Espelhamento bidirecional QR Code + Supabase Realtime + fila offline
    │   ├── tagPreprocess.js                  # Pré-processamento de imagem da etiqueta
    │   ├── tagPhotoService.js                # Compressão, upload (`etiquetas`), Soft Delete e auditoria (`tag_photos`)
    │   ├── tagPhotoStorage.js                # Reexportação de compatibilidade para `tagPhotoService.js`
    │   ├── labelOcr.native.js                # OCR para Android/iOS
    │   └── labelOcr.web.js                   # OCR para Web
    ├── storage/
    │   └── shoppingStorage.js                # Persistência AsyncStorage, backup seletivo e formatadores
    └── utils/
        └── categoryDictionary.js             # Dicionário local (+420 termos) e aprendizado de categorias
```

---

## 💻 Como Executar o Projeto

### Pré-requisitos
- [Node.js](https://nodejs.org/) (versão LTS recomendada: 18 ou superior)
- Gerenciador de pacotes `npm`
- Para testar no celular: aplicativo **Expo Go** ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) ou [iOS](https://apps.apple.com/app/expo-go/id982107779))

### 1. Clonar o repositório e instalar as dependências
```bash
# Clone este repositório
git clone https://github.com/ErnaneMoraes/Minha-lista-de-compras.git

# Acesse a pasta do projeto
cd "Minha lista de compras"

# Instale as dependências
npm install
```

### 2. Executar no Smartphone via Expo Go
```bash
npx expo start
```
- Um QR Code será exibido no terminal.
- **Android:** Abra o app **Expo Go** e escaneie o código QR.
- **iOS:** Abra a **Câmera** e toque na notificação para abrir no Expo Go.

### 3. Executar no Navegador Web
```bash
npx expo start --web
# ou
npm run web
```

### 4. Executar em Emuladores
```bash
# Emulador Android
npx expo start --android

# Simulador iOS (requer macOS)
npx expo start --ios
```

---

## 🌐 Publicação Web de Testes (GitHub Pages)

O projeto possui suporte à exportação Web estática (`"output": "single"` no `app.json`) com `baseUrl` dinâmico via `app.config.js` e paridade avançada no navegador (wrapper responsivo de `480px`, visor de câmera Web ao vivo com overlay verde, galeria e recorte interativo em HTML5 Canvas via `WebCameraCaptureModal.js` + `WebImageCropperModal.js` mantendo o fluxo Android 100% intacto, Web Speech API para ditado por voz, download direto de backups `.json`/`.zip` e avisos para recursos otimizados no Android).

Para gerar o bundle Web estático e publicar manualmente na branch `gh-pages`:

```bash
npm run deploy:web
```

O script `scripts/deploy-gh-pages.js`:
1. Detecta automaticamente o slug do repositório a partir de `git remote get-url origin`.
2. Gera a exportação estática em `dist/` com `EXPO_PUBLIC_GITHUB_PAGES=true`.
3. Cria `dist/.nojekyll`, copia `dist/index.html` para `dist/404.html` e prepara as fontes de ícones em `dist/fonts/`.
4. Publica na branch `gh-pages` via `gh-pages` e exibe a URL publicada: `https://ernanemoraes.github.io/Minha-lista-de-compras/`.

> **Ativação no GitHub e Deploy Automático:** Acesse **Settings > Pages** no repositório do GitHub, selecione **Deploy from a branch** e escolha a branch `gh-pages` (`/ (root)`). Em **Settings > Secrets and variables > Actions**, adicione os segredos `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` apontando para o seu projeto Supabase com o bucket **`etiquetas`** configurado para leitura/gravação das fotos das etiquetas. Além disso, o workflow `.github/workflows/deploy-pages.yml` executa o build e a publicação automaticamente a cada `push` na branch `main`.

### Configuração do Bucket `etiquetas` no Supabase e Variáveis Locais (`.env`)
1. No painel do Supabase (**Storage**), crie o bucket público **`etiquetas`** com políticas de `INSERT`, `SELECT` e `DELETE` para a chave anônima (`anon`) dentro de `tags/*`.
2. Copie o arquivo de exemplo para criar seu `.env` local (já listado no `.gitignore` para nunca vazar chaves no Git):
```bash
cp .env.example .env
```
3. Preencha no `.env` os valores do seu projeto Supabase (`EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`). Caso o `.env` não esteja preenchido, o app continua operando normalmente usando o armazenamento local de fallback.

### Configuração da Tabela `sync_rooms` no Supabase (Sincronizar App em Tempo Real)
Para habilitar o espelhamento em tempo real via QR Code em **Configurações > Sincronizar App**, execute o SQL abaixo no **SQL Editor** do Supabase:

```sql
create table if not exists public.sync_rooms (
  room_id uuid primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text not null
);

alter table public.sync_rooms enable row level security;

create policy "Permitir acesso anon sync_rooms"
  on public.sync_rooms
  for all
  to anon, authenticated
  using (true)
  with check (true);

alter publication supabase_realtime add table public.sync_rooms;
```

### Configuração da Tabela `tag_photos` no Supabase (Auditoria e Soft Delete)
Para registrar os metadados e marcações de exclusão lógica (`deleted_at`) das fotos salvas no bucket `etiquetas`, execute o SQL abaixo no **SQL Editor** do Supabase:

```sql
create table if not exists public.tag_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text unique not null,
  public_url text not null,
  device_id text not null,
  product_name text,
  extracted_price numeric,
  consent_accepted boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.tag_photos enable row level security;

create policy "Permitir acesso anon tag_photos"
  on public.tag_photos
  for all
  to anon, authenticated
  using (true)
  with check (true);
```

---

## 📦 Geração de APK Android (Build & Download Automatizado)

O projeto inclui um script multiplataforma (`scripts/build-apk.js`) que lê automaticamente a versão atual em `app.json`, executa o build `preview` no EAS aguardando a conclusão e baixa o APK já renomeado na pasta local `builds/` (ignorada pelo Git):

```bash
# 1. Faça login na sua conta Expo (apenas na primeira vez)
npx eas-cli login

# 2. Gere e baixe automaticamente o APK versionado
npm run build:apk
```

Ao final do processo, o arquivo estará pronto em:

```text
builds/minha-lista-compras-v1.1.9.apk
```

> **Dica:** A pasta `builds/` e arquivos `*.apk` estão listados no `.gitignore` para evitar o versionamento acidental de binários no repositório.

---

## 📄 Licença

Este projeto está sob a licença [0BSD](LICENSE).
